/**
 * Temporary-Failure Command
 * Stops a node for 40 seconds, then restarts it
 * Used for testing network resilience and recovery
 */

import { logger } from "../../utils/logger";
import { NETWORK_NODES } from "../../network/network-config";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface NodeStatus {
  name: string;
  healthy: boolean;
  block?: number;
  peers?: number;
  error?: string;
}

async function getNodeStatus(node: any): Promise<NodeStatus> {
  try {
    const { ethers } = await import("ethers");
    const provider = new ethers.JsonRpcProvider(node.rpc);
    const block = await provider.getBlockNumber();
    const peerResult = await provider.send("net_peerCount", []);
    const peers = parseInt(peerResult, 16);

    return {
      name: node.name,
      healthy: true,
      block,
      peers,
    };
  } catch (error) {
    return {
      name: node.name,
      healthy: false,
      error: `Connection failed`,
    };
  }
}

export async function temporaryFailureCommand(nodeName: string, options: any) {
  try {
    logger.header("⚠️  Temporary Node Failure Test");

    // Validate node name
    const node = NETWORK_NODES.find((n) => n.name === nodeName);
    if (!node) {
      logger.error(
        `Node '${nodeName}' not found. Available: ${NETWORK_NODES.map((n) => n.name).join(", ")}`,
      );
      process.exit(1);
    }

    const containerId = node.containerId;

    // STEP 1: Check initial status
    logger.info(`\nStep 1: Checking ${nodeName} status before failure...`);
    const beforeStatus = await getNodeStatus(node);

    if (beforeStatus.healthy) {
      logger.success(`✓ ${nodeName} is healthy`);
      logger.info(`  Block: #${beforeStatus.block}`);
      logger.info(`  Peers: ${beforeStatus.peers}`);
    } else {
      logger.warn(`⚠ ${nodeName} is already unhealthy: ${beforeStatus.error}`);
    }

    // STEP 2: Stop container
    logger.info(`\nStep 2: Stopping container '${containerId}'...`);

    try {
      await execAsync(`docker stop ${containerId}`);
      logger.success(`✓ Container stopped`);
    } catch (error) {
      logger.error(`Failed to stop container: ${error}`);
      process.exit(1);
    }

    // STEP 3: Verify node is down
    logger.info(`\nStep 3: Verifying ${nodeName} is offline...`);
    await sleep(2000); // Give time for RPC to become unreachable

    const downStatus = await getNodeStatus(node);
    if (!downStatus.healthy) {
      logger.success(`✓ ${nodeName} is offline`);
    } else {
      logger.warn(`⚠ ${nodeName} still responding (may take a moment)...`);
    }

    // STEP 4: Wait for 40 seconds
    logger.info(`\nStep 4: Node will be offline for 40 seconds...`);

    for (let i = 0; i < 40; i++) {
      const remaining = 40 - i;
      process.stdout.write(`\r  ⏳ Waiting... ${remaining}s remaining`);
      await sleep(1000);
    }
    logger.newline();
    logger.success("✓ 40 second timeout complete");

    // STEP 5: Restart container
    logger.info(`\nStep 5: Restarting container '${containerId}'...`);

    try {
      await execAsync(`docker start ${containerId}`);
      logger.success(`✓ Container restarted`);
    } catch (error) {
      logger.error(`Failed to restart container: ${error}`);
      process.exit(1);
    }

    // STEP 6: Wait for node to come back online
    logger.info(`\nStep 6: Waiting for ${nodeName} to come back online...`);

    let nodeOnline = false;
    const maxWaitTime = 60000; // 60 seconds
    const startWait = Date.now();
    let attempts = 0;

    while (!nodeOnline && Date.now() - startWait < maxWaitTime) {
      attempts++;
      const status = await getNodeStatus(node);

      if (status.healthy) {
        nodeOnline = true;
        logger.success(`✓ ${nodeName} is back online`);
        logger.info(`  Block: #${status.block}`);
        logger.info(`  Peers: ${status.peers}`);
      } else {
        const elapsed = Math.round((Date.now() - startWait) / 1000);
        process.stdout.write(`\r  ⏳ Waiting for RPC... (${elapsed}s)`);
        await sleep(2000);
      }
    }

    if (!nodeOnline) {
      logger.warn(`⚠ ${nodeName} did not come back online within 60 seconds`);
      logger.info(
        "  This may be normal - check 'benchy infos' to monitor recovery",
      );
    }

    logger.newline();

    // STEP 7: Monitor recovery
    logger.info(
      `\nStep 7: Monitoring ${nodeName} recovery (next 2 minutes)...`,
    );
    logger.info("Run 'benchy infos' to see detailed network status");

    // Optional: Show status updates
    if (!options.quiet) {
      logger.info("\nStatus snapshots:");

      for (let i = 0; i < 12; i++) {
        // Check every 10 seconds for 2 minutes
        await sleep(10000);
        const status = await getNodeStatus(node);

        if (status.healthy) {
          logger.info(
            `  +${(i + 1) * 10}s: Block #${status.block}, Peers: ${status.peers}`,
          );
        } else {
          logger.warn(`  +${(i + 1) * 10}s: Still offline`);
        }
      }
    }

    // Final status
    logger.newline();
    logger.success("✓ Temporary failure test complete!");

    const finalStatus = await getNodeStatus(node);
    logger.info("\n📊 Final Status:");
    logger.info(`  Node: ${nodeName}`);
    logger.info(`  Status: ${finalStatus.healthy ? "✓ Online" : "✗ Offline"}`);

    if (finalStatus.healthy) {
      logger.info(`  Block: #${finalStatus.block}`);
      logger.info(`  Peers: ${finalStatus.peers}`);
      logger.success(`✓ ${nodeName} successfully recovered from failure`);
    } else {
      logger.warn(`⚠ ${nodeName} has not yet recovered`);
      logger.info(
        "  It may take more time to resync - run 'benchy infos' to check",
      );
    }
  } catch (error) {
    logger.error(`Temporary failure test failed: ${error}`);
    process.exit(1);
  }
}
