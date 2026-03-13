/**
 * Docker Orchestrator for Benchy
 * Manages Docker Compose lifecycle for the private Ethereum network
 *
 * Handles:
 * - Starting/stopping Docker Compose
 * - Health checks on nodes
 * - RPC endpoint verification
 * - Container status monitoring
 */

import { exec } from "child_process";
import { promisify } from "util";
import { logger } from "../utils/logger";
import fs from "fs";
import path from "path";

const execAsync = promisify(exec);

/**
 * Node status information
 */
export interface NodeStatus {
  name: string;
  rpcUrl: string;
  isRunning: boolean;
  isHealthy: boolean;
  blockNumber?: number;
  peerCount?: number;
  error?: string;
}

/**
 * Network status information
 */
export interface NetworkStatus {
  isRunning: boolean;
  nodeCount: number;
  healthyNodes: number;
  allSynced: boolean;
  minBlockNumber: number;
  maxBlockNumber: number;
  blockSpread: number;
  nodes: NodeStatus[];
  timestamp: Date;
}

interface ConvergenceOptions {
  maxBlockSpread: number;
  minBlockNumber: number;
  minPeersByNode: Record<string, number>;
}

/**
 * Node configuration for status checks
 */
interface NodeConfig {
  name: string;
  rpcPort: number;
  externalPort: number;
}

// Node configurations with their RPC ports
const NODES: NodeConfig[] = [
  { name: "alice", rpcPort: 8001, externalPort: 8001 },
  { name: "bob", rpcPort: 8002, externalPort: 8002 },
  { name: "cassandra", rpcPort: 8003, externalPort: 8003 },
  { name: "driss", rpcPort: 8004, externalPort: 8004 },
  { name: "elena", rpcPort: 8005, externalPort: 8005 },
];

/**
 * Check if Docker is installed
 */
export async function isDockerInstalled(): Promise<boolean> {
  try {
    await execAsync("docker --version");
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if Docker Compose is installed
 */
export async function isDockerComposeInstalled(): Promise<boolean> {
  try {
    await execAsync("docker-compose --version");
    return true;
  } catch {
    return false;
  }
}

/**
 * Start the Docker Compose network
 */
/**
 * Helper function to wait for containers to be ready
 */
async function waitForContainers(
  projectDir: string,
  maxRetries: number = 10,
): Promise<boolean> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Wait before checking (containers need time to initialize)
      await new Promise((resolve) => setTimeout(resolve, 3000 * attempt)); // 3, 6, 9, 12... seconds

      const checkResult = await execAsync(
        "docker-compose ps --status running --quiet",
        {
          cwd: projectDir,
          timeout: 5000,
        },
      );

      const containerIds = checkResult.stdout
        .trim()
        .split("\n")
        .filter((id) => id.length > 0);

      if (containerIds.length >= 5) {
        logger.success(`All 5 containers started successfully`);
        return true;
      }

      logger.info(
        `Attempt ${attempt}: ${containerIds.length}/5 containers running, waiting...`,
      );
    } catch (error) {
      logger.info(
        `Attempt ${attempt}: Still waiting for containers to initialize...`,
      );
    }
  }

  return false;
}

/**
 * Start the Docker Compose network
 */
export async function startNetwork(projectDir: string): Promise<void> {
  logger.info("Starting Docker Compose...");

  // Check prerequisites
  const dockerInstalled = await isDockerInstalled();
  if (!dockerInstalled) {
    throw new Error("Docker is not installed. Please install Docker first.");
  }

  const composeInstalled = await isDockerComposeInstalled();
  if (!composeInstalled) {
    throw new Error(
      "Docker Compose is not installed. Please install Docker Compose first.",
    );
  }

  // Check docker-compose.yml exists
  const composePath = path.join(projectDir, "docker-compose.yml");
  if (!fs.existsSync(composePath)) {
    throw new Error(
      `docker-compose.yml not found at ${composePath}. Run 'npm run build' first.`,
    );
  }

  // Check genesis.json exists
  const genesisPath = path.join(projectDir, "config", "genesis.json");
  if (!fs.existsSync(genesisPath)) {
    throw new Error(
      `genesis.json not found at ${genesisPath}. Genesis must be generated first.`,
    );
  }

  // Check chainspec.json exists
  const chainspecPath = path.join(projectDir, "config", "chainspec.json");
  if (!fs.existsSync(chainspecPath)) {
    throw new Error(
      `chainspec.json not found at ${chainspecPath}. Chainspec must be generated first.`,
    );
  }

  try {
    // Start Docker Compose
    // Note: First run downloads images and can take 3-10 minutes depending on internet
    const { stdout, stderr } = await execAsync("docker-compose up -d", {
      cwd: projectDir,
      timeout: 600000, // 10 minutes timeout for docker-compose up (includes image download)
    });

    if (stderr && !stderr.includes("obsolete")) {
      // Log stderr but don't fail on it - docker-compose outputs progress to stderr
      // (ignore "version is obsolete" warning)
      logger.info(`Docker output: ${stderr.substring(0, 200)}`);
    }

    // Wait for containers to initialize (with retries)
    const allStarted = await waitForContainers(projectDir);

    if (!allStarted) {
      // Check what's actually running
      const psResult = await execAsync("docker-compose ps --services", {
        cwd: projectDir,
        timeout: 5000,
      });

      const allServices = psResult.stdout
        .trim()
        .split("\n")
        .filter((s) => s.length > 0);
      const statusResult = await execAsync("docker-compose ps", {
        cwd: projectDir,
        timeout: 5000,
      });

      logger.error("Container status:");
      logger.error(statusResult.stdout);

      throw new Error(
        `Only some containers started. Expected 5, got output above. ` +
          `Try: docker-compose logs`,
      );
    }

    logger.success("Docker Compose started successfully");
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);

    // Provide helpful error messages
    if (errorMsg.includes("cannot find docker")) {
      throw new Error(
        "Docker is not running. Please start Docker Desktop and try again.",
      );
    }

    if (errorMsg.includes("Timeout")) {
      throw new Error(
        "Docker Compose startup timed out (10 minutes). This usually means image download failed. " +
          "Check your internet connection and try: docker-compose pull",
      );
    }

    throw new Error(`Failed to start Docker Compose: ${errorMsg}`);
  }
}

/**
 * Stop the Docker Compose network
 */
export async function stopNetwork(projectDir: string): Promise<void> {
  logger.info("Stopping Docker Compose...");

  try {
    await execAsync("docker-compose down", {
      cwd: projectDir,
      timeout: 30000,
    });

    logger.success("Docker Compose stopped");
  } catch (error) {
    logger.error(
      `Failed to stop Docker Compose: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Remove all network volumes (destructive - removes blockchain data)
 */
export async function cleanNetwork(projectDir: string): Promise<void> {
  logger.info("Cleaning Docker Compose volumes...");

  try {
    await execAsync("docker-compose down -v", {
      cwd: projectDir,
      timeout: 30000,
    });

    logger.success("Docker Compose volumes removed");
  } catch (error) {
    logger.error(
      `Failed to clean network: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Check if a single node is running
 */
export async function isNodeRunning(container: string): Promise<boolean> {
  try {
    const { stdout } = await execAsync(
      `docker ps --filter "name=${container}" --filter "status=running" --quiet`,
      { timeout: 5000 },
    );

    return stdout.trim().length > 0;
  } catch {
    return false;
  }
}

/**
 * Query a node's RPC endpoint
 */
async function queryRpc(
  rpcUrl: string,
  method: string,
  params: unknown[] = [],
): Promise<unknown> {
  try {
    const response = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method,
        params,
        id: Math.floor(Math.random() * 10000),
      }),
      signal: AbortSignal.timeout(5000), // 5 second timeout
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      result?: unknown;
      error?: { message: string };
    };

    if (data.error) {
      throw new Error(data.error.message);
    }

    return data.result;
  } catch (error) {
    throw new Error(
      `RPC call failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Check the health of a single node
 */
export async function checkNodeHealth(
  nodeConfig: NodeConfig,
): Promise<NodeStatus> {
  const rpcUrl = `http://localhost:${nodeConfig.externalPort}`;
  const status: NodeStatus = {
    name: nodeConfig.name,
    rpcUrl,
    isRunning: false,
    isHealthy: false,
  };

  try {
    // Check if container is running
    status.isRunning = await isNodeRunning(`benchy-${nodeConfig.name}`);

    if (!status.isRunning) {
      status.error = "Container not running";
      return status;
    }

    // Query current block number
    const blockHex = (await queryRpc(rpcUrl, "eth_blockNumber")) as string;
    status.blockNumber = parseInt(blockHex, 16);

    // Query peer count
    const peerCountHex = (await queryRpc(rpcUrl, "net_peerCount")) as string;
    status.peerCount = parseInt(peerCountHex, 16);

    // Node is healthy if it responds to RPC calls
    status.isHealthy = true;
  } catch (error) {
    status.error = error instanceof Error ? error.message : "Unknown error";
  }

  return status;
}

/**
 * Check health of all nodes
 */
export async function checkNetworkHealth(): Promise<NetworkStatus> {
  const nodes = await Promise.all(NODES.map((node) => checkNodeHealth(node)));

  const healthyNodes = nodes.filter((n) => n.isHealthy).length;
  const blockNumbers = nodes
    .filter((n) => n.blockNumber !== undefined)
    .map((n) => n.blockNumber as number);

  const minBlockNumber =
    blockNumbers.length > 0 ? Math.min(...blockNumbers) : 0;
  const maxBlockNumber =
    blockNumbers.length > 0 ? Math.max(...blockNumbers) : 0;
  const blockSpread = maxBlockNumber - minBlockNumber;

  // All nodes synced if they have the same block number
  const allSynced =
    blockNumbers.length > 0 && blockNumbers.every((b) => b === blockNumbers[0]);

  return {
    isRunning: nodes.some((n) => n.isRunning),
    nodeCount: nodes.length,
    healthyNodes,
    allSynced,
    minBlockNumber,
    maxBlockNumber,
    blockSpread,
    nodes,
    timestamp: new Date(),
  };
}

function hasRequiredPeerConnectivity(
  status: NetworkStatus,
  minPeersByNode: Record<string, number>,
): boolean {
  return status.nodes.every((node) => {
    const required = minPeersByNode[node.name] ?? 0;
    const peers = node.peerCount ?? 0;
    return peers >= required;
  });
}

/**
 * Wait for strict network convergence: all nodes healthy, peers connected,
 * and block heights within an acceptable spread.
 */
export async function waitForNetworkConvergence(
  maxWaitTime: number = 180000,
  options?: Partial<ConvergenceOptions>,
): Promise<boolean> {
  const startTime = Date.now();
  const checkInterval = 5000;
  const defaults: ConvergenceOptions = {
    maxBlockSpread: 2,
    minBlockNumber: 1,
    minPeersByNode: {
      alice: 2,
      bob: 2,
      cassandra: 2,
      driss: 1,
      elena: 1,
    },
  };
  const cfg = { ...defaults, ...options };

  while (Date.now() - startTime < maxWaitTime) {
    const status = await checkNetworkHealth();
    const peersOk = hasRequiredPeerConnectivity(status, cfg.minPeersByNode);
    const blocksOk =
      status.maxBlockNumber >= cfg.minBlockNumber &&
      status.blockSpread <= cfg.maxBlockSpread;

    if (status.healthyNodes === 5 && peersOk && blocksOk) {
      logger.success(
        "Network converged: peers connected and block heights aligned",
      );
      return true;
    }

    logger.info(
      `Convergence check... healthy ${status.healthyNodes}/5, height ${status.minBlockNumber}-${status.maxBlockNumber} (spread ${status.blockSpread})`,
    );
    const peerSummary = status.nodes
      .map((n) => `${n.name}:${n.peerCount ?? 0}`)
      .join(", ");
    logger.info(`Peer counts: ${peerSummary}`);

    await new Promise((resolve) => setTimeout(resolve, checkInterval));
  }

  logger.error(
    `Network convergence timed out after ${maxWaitTime / 1000} seconds`,
  );
  return false;
}

/**
 * Wait for network to be healthy with timeout
 * Returns true if network becomes healthy, false if timeout
 */
export async function waitForNetworkHealth(
  maxWaitTime: number = 120000, // 2 minutes default
): Promise<boolean> {
  const startTime = Date.now();
  const checkInterval = 5000; // Check every 5 seconds

  while (Date.now() - startTime < maxWaitTime) {
    const status = await checkNetworkHealth();

    if (status.healthyNodes === 5 && status.allSynced) {
      logger.success("All nodes healthy and synced");
      return true;
    }

    logger.info(
      `Waiting for network... ${status.healthyNodes}/5 nodes healthy`,
    );

    await new Promise((resolve) => setTimeout(resolve, checkInterval));
  }

  logger.error(
    `Network health check timed out after ${maxWaitTime / 1000} seconds`,
  );
  return false;
}

/**
 * Display formatted network status
 */
export async function displayNetworkStatus(): Promise<void> {
  const status = await checkNetworkHealth();

  logger.section("Network Status");
  logger.info(`Status: ${status.isRunning ? "Running" : "Stopped"}`);
  logger.info(`Healthy: ${status.healthyNodes}/${status.nodeCount} nodes`);
  logger.info(`Synced: ${status.allSynced ? "Yes" : "No"}`);

  logger.section("Node Details");
  status.nodes.forEach((node) => {
    const indicator = node.isHealthy ? "✓" : "✗";
    const blockStr = node.blockNumber ? `Block ${node.blockNumber}` : "N/A";
    const peerStr =
      node.peerCount !== undefined ? `Peers: ${node.peerCount}` : "N/A";

    logger.info(
      `${indicator} ${node.name.padEnd(10)} | ${blockStr.padEnd(12)} | ${peerStr}`,
    );

    if (node.error) {
      logger.info(`  Error: ${node.error}`);
    }
  });
}
