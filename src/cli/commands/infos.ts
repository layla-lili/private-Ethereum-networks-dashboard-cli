/**
 * Infos Command - Display network status
 */

import { BlockTracker } from "../../monitor/block-tracker";
import { PeerMonitor } from "../../monitor/peer-monitor";
import { BalanceTracker } from "../../monitor/balance-tracker";
import { MempoolMonitor } from "../../monitor/mempool-monitor";
import { MetricsCollector } from "../../monitor/metrics-collector";
import { NETWORK_NODES } from "../../network/network-config";
import { logger } from "../../utils/logger";
import { NetworkData, NodeData } from "../../monitor/types";

function displayFormattedOutput(data: NetworkData): void {
  logger.header("📊 ETHEREUM NETWORK STATUS");

  for (const node of data.nodes) {
    logger.section(`NODE: ${node.name}`);

    // Block info
    logger.info(`Block Height:        ${node.blocks.height}`);
    logger.info(`Block Hash:          ${node.blocks.hash.slice(0, 10)}...`);
    logger.info(`Transactions:        ${node.blocks.txCount} in this block`);

    // Peer info
    logger.info(`Peers Connected:     ${node.peers.length}`);
    if (node.peers.length > 0) {
      const peerNames = node.peers.map((p) => p.name).join(", ");
      logger.info(`Peer List:           [${peerNames}]`);
    }

    // Balance info
    logger.info(`ETH Balance:         ${node.balance.balanceEth} ETH`);
    logger.info(`Address:             ${node.balance.address.slice(0, 10)}...`);

    // Mempool info
    logger.info(`Mempool (pending):   ${node.mempool.pending} transactions`);
    logger.info(`Queued:              ${node.mempool.queued} transactions`);

    // Resource info
    logger.info(`CPU Usage:           ${node.resources.cpuUsage.toFixed(1)}%`);
    logger.info(
      `Memory Usage:        ${node.resources.memoryUsage.toFixed(0)} MB / ${node.resources.memoryLimit.toFixed(0)} MB`,
    );

    logger.newline();
  }

  // Network summary
  const syncStatuses = data.nodes.map((n) => {
    const blockHeights = new Set(data.nodes.map((node) => node.blocks.height));
    if (blockHeights.size === 1) return "✓ SYNCED";
    if (blockHeights.size === 2) return "↔ SYNCING";
    return "✗ OUT_OF_SYNC";
  });

  logger.section("NETWORK STATS");
  logger.info(`Total Nodes:         ${data.nodes.length}/5`);
  logger.info(
    `Average Block Height: ${Math.round(data.nodes.reduce((sum, n) => sum + n.blocks.height, 0) / data.nodes.length)}`,
  );
  logger.info(`Network Health:      ${syncStatuses[0]}`);
  logger.newline();
}

export async function infosCommand(options: {
  update?: number;
}): Promise<void> {
  try {
    const trackers = {
      blocks: new BlockTracker(),
      peers: new PeerMonitor(),
      balances: new BalanceTracker(),
      mempool: new MempoolMonitor(),
      metrics: new MetricsCollector(),
    };

    // Collect all data
    async function gatherData(): Promise<void> {
      const allData: NetworkData = {
        nodes: await Promise.all(
          NETWORK_NODES.map(async (node) => {
            const blocks = await trackers.blocks.getBlockHeight(node.rpc);
            const peers = await trackers.peers.getPeers(node.rpc);
            const balance = await trackers.balances.getBalance(
              node.rpc,
              node.address,
            );
            const mempool = await trackers.mempool.getPendingTx(node.rpc);
            const resources = await trackers.metrics.getContainerMetrics(
              node.containerId,
            );

            return {
              name: node.name,
              blocks,
              peers,
              balance,
              mempool,
              resources,
            } as NodeData;
          }),
        ),
        timestamp: Date.now(),
      };

      // Display formatted output
      displayFormattedOutput(allData);
    }

    // Single run or continuous
    if (options.update) {
      logger.info(
        `Updating every ${options.update} seconds (press Ctrl+C to stop)`,
      );
      logger.newline();

      // Initial run
      await gatherData();

      // Then repeat
      setInterval(gatherData, options.update * 1000);
    } else {
      await gatherData();
    }
  } catch (error) {
    logger.error(`Failed to get network info: ${error}`);
    process.exit(1);
  }
}
