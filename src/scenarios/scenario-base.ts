/**
 * ScenarioBase - Abstract Base Class for all scenarios
 * Provides common utilities and methods that all scenarios can use
 */

import { ethers } from "ethers";
import { logger } from "../utils/logger";
import { NETWORK_NODES } from "../network/network-config";
import {
  ScenarioResult,
  TransactionRequest,
  BalanceChange,
} from "./scenario-types";

export abstract class ScenarioBase {
  protected logger = logger;
  protected network = NETWORK_NODES;
  protected startTime = 0;

  /**
   * Get balance of an address on a specific node
   * Uses ethers.js to call eth_getBalance
   */
  protected async getBalance(rpcUrl: string, address: string): Promise<string> {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl);
      const balanceWei = await provider.getBalance(address);
      // Convert from wei (smallest unit) to ETH
      return ethers.formatEther(balanceWei);
    } catch (error) {
      this.logger.error(`Failed to get balance for ${address}: ${error}`);
      throw error;
    }
  }

  /**
   * Get balances for multiple addresses at once
   */
  protected async getBalances(
    rpcUrl: string,
    addresses: string[],
  ): Promise<{ [address: string]: string }> {
    const balances: { [address: string]: string } = {};

    const promises = addresses.map(async (addr) => {
      try {
        const balance = await this.getBalance(rpcUrl, addr);
        balances[addr] = balance;
      } catch (error) {
        balances[addr] = "0";
      }
    });

    await Promise.all(promises);
    return balances;
  }

  /**
   * Send a transaction and return the tx hash
   * Creates a wallet from private key and signs the transaction locally
   */
  protected async sendTransaction(
    rpcUrl: string,
    tx: TransactionRequest,
  ): Promise<string> {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl);

      // Find the node config to get the private key for the sender
      const senderNode = this.network.find((n) => n.address === tx.from);

      if (!senderNode) {
        throw new Error(`Cannot find node for address ${tx.from}`);
      }

      // Create wallet from private key
      const wallet = new ethers.Wallet(senderNode.privateKey, provider);

      // Convert ETH to wei
      const weiValue = tx.value ? ethers.parseEther(tx.value) : BigInt(0);

      // Get gas price from network
      const feeData = await provider.getFeeData();
      const gasPrice = tx.gasPrice
        ? BigInt(tx.gasPrice)
        : feeData.gasPrice || BigInt(1000000000);

      // Build transaction object
      const txObj = {
        to: tx.to,
        value: weiValue,
        gasLimit: tx.gas ? BigInt(tx.gas) : BigInt("21000"),
        gasPrice: gasPrice,
        data: tx.data || "0x",
      };

      // Sign and send transaction
      const txResponse = await wallet.sendTransaction(txObj);
      const txHash = txResponse.hash;
      this.logger.debug(`Transaction sent: ${txHash}`);
      return txHash;
    } catch (error) {
      this.logger.error(`Failed to send transaction: ${error}`);
      throw error;
    }
  }

  /**
   * Wait for a transaction to be mined
   * Polls eth_getTransactionReceipt until it's found
   */
  protected async waitForReceipt(
    rpcUrl: string,
    txHash: string,
    maxWait: number = 120000, // 2 minutes default
  ): Promise<any> {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const startTime = Date.now();
    let lastStatusCheck = 0;

    while (Date.now() - startTime < maxWait) {
      try {
        const receipt = await provider.getTransactionReceipt(txHash);
        if (receipt) {
          this.logger.debug(
            `Transaction ${txHash} mined in block ${receipt.blockNumber}`,
          );
          return receipt;
        }
      } catch (error) {
        // Continue polling
      }

      // Every 30 seconds, log current status
      const now = Date.now();
      if (now - lastStatusCheck > 30000) {
        const elapsed = Math.round((now - startTime) / 1000);
        const status = await this.checkTransactionStatus(rpcUrl, txHash);
        this.logger.info(
          `  ⏳ Still waiting (${elapsed}s/${Math.round(maxWait / 1000)}s)... TX Status: ${status.status} - ${status.details}`,
        );
        lastStatusCheck = now;
      }

      await this.sleep(1000); // Check every 1 second
    }

    throw new Error(`Transaction ${txHash} not mined within ${maxWait}ms`);
  }

  /**
   * Get current block height (block number) on a node
   */
  protected async getBlockHeight(rpcUrl: string): Promise<number> {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl);
      const blockNumber = await provider.getBlockNumber();
      return blockNumber;
    } catch (error) {
      this.logger.error(`Failed to get block height: ${error}`);
      throw error;
    }
  }

  /**
   * Get full block details
   */
  protected async getBlock(rpcUrl: string, blockNumber: number): Promise<any> {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl);
      const block = await provider.getBlock(blockNumber);
      return block;
    } catch (error) {
      this.logger.error(`Failed to get block ${blockNumber}: ${error}`);
      throw error;
    }
  }

  /**
   * Wait for N new blocks to be produced
   * Returns array of block times (seconds between blocks)
   */
  protected async waitForBlocks(
    rpcUrl: string,
    count: number,
    interval: number = 2000,
  ): Promise<number[]> {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const blockTimes: number[] = [];
    let previousBlock = await provider.getBlockNumber();
    let previousTimestamp =
      (await provider.getBlock(previousBlock))?.timestamp || 0;

    this.logger.info(`Waiting for ${count} new blocks to be produced...`);

    let blocksReceived = 0;
    const poll = setInterval(async () => {
      try {
        const currentBlock = await provider.getBlockNumber();
        if (currentBlock > previousBlock) {
          const block = await provider.getBlock(currentBlock);
          if (block) {
            const blockTime = block.timestamp - previousTimestamp;
            blockTimes.push(blockTime);
            this.logger.debug(
              `Block ${currentBlock} produced in ${blockTime}s (${blocksReceived + 1}/${count})`,
            );
            blocksReceived++;
            previousBlock = currentBlock;
            previousTimestamp = block.timestamp;
          }
        }
      } catch (error) {
        this.logger.error(`Error polling blocks: ${error}`);
      }
    }, interval);

    // Wait until we have enough blocks
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        clearInterval(poll);
        reject(new Error(`Timeout waiting for ${count} blocks`));
      }, 180000); // 3 minute timeout

      const checkInterval = setInterval(() => {
        if (blocksReceived >= count) {
          clearInterval(poll);
          clearInterval(checkInterval);
          clearTimeout(timeout);
          resolve(blockTimes);
        }
      }, 500);
    });
  }

  /**
   * Calculate balance change between two states
   */
  protected calculateBalanceChange(
    address: string,
    beforeEth: string,
    afterEth: string,
  ): BalanceChange {
    const before = parseFloat(beforeEth);
    const after = parseFloat(afterEth);
    const delta = after - before;

    return {
      address,
      before: beforeEth,
      after: afterEth,
      delta: delta.toFixed(6),
    };
  }

  /**
   * Sleep for N milliseconds
   */
  protected async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Check transaction status in the mempool or blockchain
   */
  protected async checkTransactionStatus(
    rpcUrl: string,
    txHash: string,
  ): Promise<{ status: string; details: string }> {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl);

      // Check if transaction has been mined
      const receipt = await provider.getTransactionReceipt(txHash);
      if (receipt) {
        return {
          status: "mined",
          details: `Block ${receipt.blockNumber}, Gas Used: ${receipt.gasUsed}`,
        };
      }

      // Check if transaction is still pending
      const tx = await provider.getTransaction(txHash);
      if (tx) {
        return {
          status: "pending",
          details: `In mempool, Gas Price: ${ethers.formatUnits(tx.gasPrice, "gwei")} Gwei`,
        };
      }

      return {
        status: "unknown",
        details: "Not found in mempool or blockchain",
      };
    } catch (error) {
      return {
        status: "error",
        details: `Failed to check status: ${error}`,
      };
    }
  }

  /**
   * Format duration from milliseconds to readable string
   */
  protected formatDuration(startTime: number): number {
    return (Date.now() - startTime) / 1000;
  }

  /**
   * Each scenario implements this method
   * Returns the result of running the scenario
   */
  abstract run(): Promise<ScenarioResult>;
}
