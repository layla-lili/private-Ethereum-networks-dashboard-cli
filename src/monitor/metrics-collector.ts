/**
 * Metrics Collector - Gathers Docker container resource usage
 */

import Docker from "dockerode";
import { ResourceMetrics, MetricsTimeseries } from "./types";

interface DockerStats {
  cpu_stats: {
    cpu_usage: {
      total_usage: number;
    };
    system_cpu_usage: number;
    online_cpus: number;
  };
  precpu_stats: {
    cpu_usage: {
      total_usage: number;
    };
    system_cpu_usage: number;
  };
  memory_stats: {
    usage: number;
    limit: number;
  };
  networks: {
    eth0: {
      rx_bytes: number;
      tx_bytes: number;
    };
  };
}

export class MetricsCollector {
  private docker: Docker;

  constructor() {
    this.docker = new Docker();
  }

  // Use Docker API to get container stats
  async getContainerMetrics(containerId: string): Promise<ResourceMetrics> {
    try {
      const container = this.docker.getContainer(containerId);
      const statsStream = await container.stats({ stream: false });
      const stats = statsStream as unknown as DockerStats;

      const cpuUsage = this.calculateCpuPercentage(stats);
      const memoryUsage = stats.memory_stats.usage / (1024 * 1024); // MB
      const memoryLimit = stats.memory_stats.limit / (1024 * 1024); // MB

      return {
        cpuUsage,
        memoryUsage,
        memoryLimit,
        diskUsage: 0, // Would need du command execution
        networkIn: stats.networks?.eth0?.rx_bytes || 0,
        networkOut: stats.networks?.eth0?.tx_bytes || 0,
      };
    } catch (error) {
      // Container not found or stats unavailable
      return {
        cpuUsage: 0,
        memoryUsage: 0,
        memoryLimit: 512,
        diskUsage: 0,
        networkIn: 0,
        networkOut: 0,
      };
    }
  }

  // Calculate CPU usage percentage
  private calculateCpuPercentage(stats: DockerStats): number {
    const cpuDelta =
      stats.cpu_stats.cpu_usage.total_usage -
      stats.precpu_stats.cpu_usage.total_usage;
    const systemDelta =
      stats.cpu_stats.system_cpu_usage - stats.precpu_stats.system_cpu_usage;
    const cpuCoreCount = stats.cpu_stats.online_cpus || 1;

    if (systemDelta === 0) return 0;

    const cpuPercent = (cpuDelta / systemDelta) * cpuCoreCount * 100.0;
    return Math.round(cpuPercent * 100) / 100; // Round to 2 decimals
  }

  // Monitor over time (not used in basic infos, but available)
  async collectMetricsOverTime(
    containerIds: string[],
    interval: number = 5000,
  ): Promise<MetricsTimeseries> {
    const timeseries: MetricsTimeseries = {};

    // Initialize empty arrays
    for (const id of containerIds) {
      timeseries[id] = [];
    }

    // Collect periodically
    setInterval(async () => {
      for (const id of containerIds) {
        const metrics = await this.getContainerMetrics(id);
        if (!timeseries[id]) {
          timeseries[id] = [];
        }
        timeseries[id].push({
          timestamp: Date.now(),
          ...metrics,
        });

        // Keep only last 60 data points
        if (timeseries[id].length > 60) {
          timeseries[id].shift();
        }
      }
    }, interval);

    return timeseries;
  }
}
