/**
 * Scenario 4: Transaction Cancellation via Nonce Replacement
 *
 * What it does:
 * - Cassandra tries to send 1 ETH to Driss
 * - Cassandra immediately sends 1 ETH to Elena with same nonce but higher gas
 * - The higher-gas transaction replaces the lower-gas one
 * - Only the Elena transfer is mined to the blockchain
 * - Verifies that Driss does not receive funds, but Elena does
 */

import { ethers } from "ethers";
import { NETWORK_NODES } from "../network/network-config";
import { ScenarioBase } from "./scenario-base";
import { ScenarioResult } from "./scenario-types";

export class Scenario4 extends ScenarioBase {
  async run(): Promise<ScenarioResult> {
    const startTime = Date.now();
    this.logger.info(
      "🚀 Starting Scenario 4: Transaction Cancellation via Nonce Replacement",
    );

    try {
      // Get nodes
      const cassandra = NETWORK_NODES.find((n) => n.name === "Cassandra");
      const driss = NETWORK_NODES.find((n) => n.name === "Driss");
      const elena = NETWORK_NODES.find((n) => n.name === "Elena");
      const alice = NETWORK_NODES.find((n) => n.name === "Alice");

      if (!cassandra || !driss || !elena || !alice) {
        throw new Error("Required nodes not found");
      }

      // Use Alice's RPC for all operations (synced validator)
      const aliceRpc = alice.rpc;
      const aliceProvider = new ethers.JsonRpcProvider(aliceRpc);
      const wallet = new ethers.Wallet(cassandra.privateKey, aliceProvider);

      // STEP 1: Record initial balances
      this.logger.info("Step 1: Recording initial balances...");
      const cassandraInitial = await this.getBalance(
        aliceRpc,
        cassandra.address,
      );
      const drissInitial = await this.getBalance(aliceRpc, driss.address);
      const elenaInitial = await this.getBalance(aliceRpc, elena.address);

      this.logger.debug(`Cassandra: ${cassandraInitial} ETH`);
      this.logger.debug(`Driss: ${drissInitial} ETH`);
      this.logger.debug(`Elena: ${elenaInitial} ETH`);

      // STEP 2: Get current nonce
      this.logger.info("Step 2: Getting current transaction nonce...");
      const nonce = await aliceProvider.getTransactionCount(cassandra.address);
      this.logger.debug(`Current nonce: ${nonce}`);

      const feeData = await aliceProvider.getFeeData();
      const gasPrice = feeData.gasPrice || BigInt(1000000000);
      const lowGasPrice = gasPrice; // 1 Gwei
      const highGasPrice = gasPrice * BigInt(2); // 2 Gwei (higher to replace)

      this.logger.debug(
        `Low gas price: ${ethers.formatUnits(lowGasPrice, "gwei")} Gwei`,
      );
      this.logger.debug(
        `High gas price: ${ethers.formatUnits(highGasPrice, "gwei")} Gwei`,
      );

      // STEP 3: Create two transactions with same nonce
      this.logger.info("Step 3: Creating two transactions with same nonce...");

      // TX1: Send 1 ETH to Driss (same nonce, lower gas - will be replaced)
      const tx1 = {
        to: driss.address,
        value: ethers.parseEther("1"),
        gasLimit: BigInt("21000"),
        gasPrice: lowGasPrice,
        nonce: nonce,
      };

      // TX2: Send 1 ETH to Elena (same nonce, higher gas - will replace TX1)
      const tx2 = {
        to: elena.address,
        value: ethers.parseEther("1"),
        gasLimit: BigInt("21000"),
        gasPrice: highGasPrice,
        nonce: nonce,
      };

      // STEP 4: Send both transactions rapidly
      this.logger.info("Step 4: Sending both transactions rapidly...");

      // Send TX1 first (lower gas)
      const tx1Response = await wallet.sendTransaction(tx1);
      const tx1Hash = tx1Response.hash;
      this.logger.info(`  TX1 (Driss, 1 Gwei):  ${tx1Hash}`);
      this.logger.info("    → Will be replaced by TX2");

      // Small delay
      await this.sleep(500);

      // Send TX2 (higher gas) - this will replace TX1 in the mempool
      const tx2Response = await wallet.sendTransaction(tx2);
      const tx2Hash = tx2Response.hash;
      this.logger.info(`  TX2 (Elena, 2 Gwei):  ${tx2Hash}`);
      this.logger.info("    → This TX replaces TX1 (higher gas price)");

      // STEP 5: Wait for the replacement transaction to be mined
      this.logger.info(
        "Step 5: Waiting for replacement transaction to be mined...",
      );
      this.logger.info("  ⏳ Checking from Alice validator node...");

      let minedTxHash: string;
      let minedTxReceipt: any;

      try {
        // Wait for TX2 (the replacement)
        minedTxReceipt = await this.waitForReceipt(aliceRpc, tx2Hash, 120000);
        minedTxHash = tx2Hash;
        this.logger.success(
          `✓ Replacement TX mined in block ${minedTxReceipt.blockNumber}`,
        );
      } catch {
        // If TX2 didn't mine, check if TX1 somehow mined
        try {
          minedTxReceipt = await this.waitForReceipt(aliceRpc, tx1Hash, 10000);
          minedTxHash = tx1Hash;
          this.logger.warn(
            `⚠ TX1 mined instead of replacement (nonce replacement failed)`,
          );
        } catch {
          throw new Error("Neither transaction was mined within timeout");
        }
      }

      // STEP 6: Verify transaction replacement
      this.logger.info("Step 6: Verifying transaction replacement...");

      const cassandraFinal = await this.getBalance(aliceRpc, cassandra.address);
      const drissFinal = await this.getBalance(aliceRpc, driss.address);
      const elenaFinal = await this.getBalance(aliceRpc, elena.address);

      const drissDelta = (
        parseFloat(drissFinal) - parseFloat(drissInitial)
      ).toFixed(6);
      const elenaDelta = (
        parseFloat(elenaFinal) - parseFloat(elenaInitial)
      ).toFixed(6);

      this.logger.debug(`Driss delta: ${drissDelta} ETH (expected: 0)`);
      this.logger.debug(`Elena delta: ${elenaDelta} ETH (expected: ~1.0)`);

      const replacementSuccess =
        parseFloat(drissDelta) < 0.01 && // Driss got no funds
        parseFloat(elenaDelta) >= 0.99; // Elena got ~1.0 ETH

      if (replacementSuccess) {
        this.logger.success("✓ Transaction cancellation successful!");
        this.logger.success("  → Driss did not receive funds");
        this.logger.success("  → Elena received 1 ETH");
      } else {
        this.logger.warn("⚠ Transaction replacement may have failed:");
        if (parseFloat(drissDelta) >= 0.99) {
          this.logger.warn("  → Driss unexpectedly received 1 ETH");
        }
        if (parseFloat(elenaDelta) < 0.99) {
          this.logger.warn("  → Elena did not receive expected 1 ETH");
        }
      }

      // Format output
      const duration = this.formatDuration(startTime);
      this.logger.newline();
      this.logger.success("✓ Scenario 4 Complete!");
      this.logger.info("\n📊 Scenario 4: Transaction Cancellation Results");
      this.logger.info("─".repeat(60));

      this.logger.info("\n📤 Transactions:");
      this.logger.info(
        `  TX1 (Driss, 1 Gwei, nonce ${nonce}): ${tx1Hash.substring(0, 12)}...`,
      );
      this.logger.info(`    Status: Replaced (not mined)`);
      this.logger.info(
        `  TX2 (Elena, 2 Gwei, nonce ${nonce}): ${tx2Hash.substring(0, 12)}... (MINED)`,
      );
      this.logger.info(`    Block: ${minedTxReceipt.blockNumber}`);

      this.logger.info("\n💰 Final Balances:");
      this.logger.info(
        `  Cassandra: ${cassandraInitial} → ${cassandraFinal} ETH`,
      );
      this.logger.info(
        `  Driss: ${drissInitial} → ${drissFinal} ETH (${drissDelta})`,
      );
      this.logger.info(
        `  Elena: ${elenaInitial} → ${elenaFinal} ETH (${elenaDelta})`,
      );

      this.logger.info("\n✅ Verification:");
      this.logger.info(
        `  ${parseFloat(drissDelta) < 0.01 ? "✓" : "✗"} Driss did not receive funds`,
      );
      this.logger.info(
        `  ${parseFloat(elenaDelta) >= 0.99 ? "✓" : "✗"} Elena received 1 ETH`,
      );

      this.logger.info(`\n⏱️  Duration: ${duration.toFixed(1)}s`);

      return {
        success: replacementSuccess,
        scenario: 4,
        name: "Scenario 4",
        description: "Transaction Cancellation via Nonce Replacement",
        timestamp: new Date().toISOString(),
        duration: Math.round(duration * 1000),
        data: {
          txOrder: [minedTxHash],
          analysis: {
            gasModel: "nonce-based replacement",
            priorityCorrect: replacementSuccess,
          },
          tokenBalances: {
            driss: drissDelta,
            elena: elenaDelta,
          },
        },
        errors: replacementSuccess
          ? []
          : ["Transaction replacement did not work as expected"],
      };
    } catch (error) {
      const duration = this.formatDuration(startTime);
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      this.logger.error(`\n❌ Scenario 4 failed: ${errorMessage}`);

      return {
        success: false,
        scenario: 4,
        name: "Scenario 4",
        description: "Transaction Cancellation via Nonce Replacement",
        timestamp: new Date().toISOString(),
        duration: Math.round(duration * 1000),
        data: {},
        errors: [errorMessage],
      };
    }
  }
}
