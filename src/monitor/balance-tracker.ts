/**
 * Balance Tracker - Monitors ETH balances for each node
 */

import { ethers } from "ethers";
import { rpcCall } from "./web3-provider";
import { BalanceInfo } from "./types";

export class BalanceTracker {
  private previousBalances: Map<string, BalanceInfo> = new Map();

  // Get ETH balance for node's address
  async getBalance(nodeRpc: string, address: string): Promise<BalanceInfo> {
    // RPC Call: eth_getBalance
    const balanceWei = await rpcCall(nodeRpc, "eth_getBalance", [
      address,
      "latest",
    ]);
    const balanceEth = ethers.formatEther(balanceWei);

    // RPC Call: eth_getTransactionCount (nonce)
    const txCount = await rpcCall(nodeRpc, "eth_getTransactionCount", [
      address,
      "latest",
    ]);

    return {
      address,
      balanceWei: balanceWei.toString(),
      balanceEth,
      transactions: parseInt(txCount, 16),
      lastUpdate: Date.now(),
    };
  }

  // Track balance changes
  detectTransfers(
    previousState: BalanceInfo,
    currentState: BalanceInfo,
  ): string {
    const prevWei = BigInt(previousState.balanceWei);
    const currWei = BigInt(currentState.balanceWei);
    const change = currWei - prevWei;

    if (change > 0n) return `+${ethers.formatEther(change)} ETH (received)`;
    if (change < 0n) return `${ethers.formatEther(change)} ETH (spent)`;
    return "No change";
  }

  // Validate network consistency
  checkConsistency(allBalances: BalanceInfo[]): boolean {
    const totalBefore = 250n; // Genesis total (5 nodes * 50 ETH)
    const totalNow = allBalances.reduce(
      (sum, b) => sum + BigInt(b.balanceWei),
      0n,
    );

    // Should decrease only by gas spent
    const gasSpent = totalBefore - totalNow;
    return gasSpent >= 0n && gasSpent < 10n; // Some reasonable threshold
  }
}
