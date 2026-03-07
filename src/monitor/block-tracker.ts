/**
 * Block Tracker - Monitors block height and sync status
 */

import { rpcCall } from "./web3-provider";
import { BlockInfo, SyncStatus } from "./types";

export class BlockTracker {
  private previousBlocks: Map<string, BlockInfo> = new Map();

  // Polls each node for latest block
  async getBlockHeight(nodeRpc: string): Promise<BlockInfo> {
    // RPC Call: eth_blockNumber
    const blockNum = await rpcCall(nodeRpc, "eth_blockNumber");
    const blockNumInt = parseInt(blockNum, 16);

    // RPC Call: eth_getBlockByNumber to get details
    const block = await rpcCall(nodeRpc, "eth_getBlockByNumber", [
      blockNum,
      false,
    ]);

    if (!block) {
      throw new Error(`Block ${blockNumInt} not found`);
    }

    return {
      height: blockNumInt,
      hash: block.hash || "0x",
      timestamp: parseInt(block.timestamp, 16),
      miner: block.miner || "0x0",
      gasUsed: block.gasUsed || "0x0",
      txCount: (block.transactions || []).length,
    };
  }

  // Track block time variance
  calculateBlockTime(
    previousBlock: BlockInfo,
    currentBlock: BlockInfo,
  ): number {
    return currentBlock.timestamp - previousBlock.timestamp;
  }

  // Detect if node is syncing or ahead
  compareNodes(allNodes: BlockInfo[]): SyncStatus {
    if (allNodes.length === 0) return "SYNCING";

    const maxHeight = Math.max(...allNodes.map((n) => n.height));
    const minHeight = Math.min(...allNodes.map((n) => n.height));

    if (maxHeight === minHeight) return "SYNCED";
    if (maxHeight - minHeight >= 2) return "OUT_OF_SYNC";
    return "SYNCING";
  }
}
