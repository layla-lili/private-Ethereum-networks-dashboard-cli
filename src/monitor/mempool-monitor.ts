/**
 * Mempool Monitor - Tracks pending transactions
 */

import { ethers } from "ethers";
import { rpcCall } from "./web3-provider";
import { MempoolStats, TransactionInfo } from "./types";

export class MempoolMonitor {
  // Get pending transactions
  async getPendingTx(nodeRpc: string): Promise<MempoolStats> {
    try {
      // RPC Call: txpool_content (if available)
      const txpool = await rpcCall(nodeRpc, "txpool_content");

      if (!txpool || !txpool.pending) {
        return {
          pending: 0,
          queued: 0,
          totalGasPending: "0",
          avgGasPrice: "0",
        };
      }

      const pendingTxs = Object.values(txpool.pending || {}).flat() as any[];
      const queuedTxs = Object.values(txpool.queued || {}).flat() as any[];

      const totalGas = this.calculateTotalGas(pendingTxs);
      const avgGasPrice = this.calculateAvgGasPrice(pendingTxs);

      return {
        pending: pendingTxs.length,
        queued: queuedTxs.length,
        totalGasPending: totalGas,
        avgGasPrice,
      };
    } catch (error) {
      // txpool API not available
      return {
        pending: 0,
        queued: 0,
        totalGasPending: "0",
        avgGasPrice: "0",
      };
    }
  }

  // Track transaction lifecycle
  async trackTransaction(
    txHash: string,
    nodeRpc: string,
    currentBlock: number,
  ): Promise<TransactionInfo> {
    const tx = await rpcCall(nodeRpc, "eth_getTransaction", [txHash]);
    const receipt = await rpcCall(nodeRpc, "eth_getTransactionReceipt", [
      txHash,
    ]);

    if (!tx) {
      throw new Error(`Transaction ${txHash} not found`);
    }

    return {
      hash: txHash,
      status: receipt ? "MINED" : "PENDING",
      from: tx.from,
      to: tx.to || "0x",
      value: ethers.formatEther(tx.value),
      gasPrice: ethers.formatUnits(tx.gasPrice, "gwei"),
      block: receipt?.blockNumber ? parseInt(receipt.blockNumber, 16) : null,
      confirmations: receipt
        ? currentBlock - parseInt(receipt.blockNumber, 16)
        : 0,
    };
  }

  // Estimate transaction inclusion time
  estimateInclusionTime(gasPrice: bigint): number {
    const avgBlockTime = 11; // seconds
    const blockCapacity = 30_000_000; // gas limit
    const avgTxSize = 21_000; // gas

    // Simple heuristic: higher gas price = faster inclusion
    if (gasPrice < 20n) return avgBlockTime * 3; // ~30s
    if (gasPrice < 50n) return avgBlockTime * 1.5; // ~15s
    return avgBlockTime; // ~11s
  }

  private calculateTotalGas(txs: any[]): string {
    let total = 0n;
    for (const tx of txs) {
      total += BigInt(tx.gas || 0);
    }
    return total.toString();
  }

  private calculateAvgGasPrice(txs: any[]): string {
    if (txs.length === 0) return "0";
    let total = 0n;
    for (const tx of txs) {
      total += BigInt(tx.gasPrice || 0);
    }
    const avg = total / BigInt(txs.length);
    return ethers.formatUnits(avg, "gwei");
  }
}
