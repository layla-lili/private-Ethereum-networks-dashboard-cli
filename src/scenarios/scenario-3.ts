/**
 * Scenario 3: Multiple ETH Transfers
 *
 * What it does:
 * - Cassandra sends 1 ETH to Driss
 * - Cassandra sends 1 ETH to Elena
 * - Verifies final balances match expected amounts
 */

import { ethers } from "ethers";
import { NETWORK_NODES } from "../network/network-config";
import { ScenarioBase } from "./scenario-base";
import { ScenarioResult } from "./scenario-types";

export class Scenario3 extends ScenarioBase {
  async run(): Promise<ScenarioResult> {
    const startTime = Date.now();
    this.logger.info("🚀 Starting Scenario 3: Multiple ETH Transfers");

    try {
      // Get node references
      const cassandra = NETWORK_NODES.find((n) => n.name === "Cassandra");
      const driss = NETWORK_NODES.find((n) => n.name === "Driss");
      const elena = NETWORK_NODES.find((n) => n.name === "Elena");

      if (!cassandra || !driss || !elena) {
        throw new Error(
          "Cassandra, Driss, or Elena not found in network nodes",
        );
      }

      // STEP 1: Record initial balances
      this.logger.info("Step 1: Recording initial balances...");
      // Query from Alice's RPC (synced validator) instead of Cassandra's (not synced)
      const aliceRpc = this.network[0].rpc;

      const cassandraInitial = await this.getBalance(
        aliceRpc,
        cassandra.address,
      );
      const drissInitial = await this.getBalance(aliceRpc, driss.address);
      const elenaInitial = await this.getBalance(aliceRpc, elena.address);

      this.logger.debug(`Cassandra initial: ${cassandraInitial} ETH`);
      this.logger.debug(`Driss initial: ${drissInitial} ETH`);
      this.logger.debug(`Elena initial: ${elenaInitial} ETH`);

      // STEP 2: Send 1 ETH to Driss
      this.logger.info("Step 2: Sending 1 ETH to Driss...");
      // Send through Alice's RPC (validator with network connectivity)
      // But sign with Cassandra's private key
      const aliceProvider = new ethers.JsonRpcProvider(aliceRpc);
      const wallet = new ethers.Wallet(cassandra.privateKey, aliceProvider);

      const feeData = await aliceProvider.getFeeData();
      const gasPrice = feeData.gasPrice || BigInt(1000000000);
      this.logger.debug(
        `Using gas price: ${ethers.formatUnits(gasPrice, "gwei")} Gwei`,
      );

      const tx1 = await wallet.sendTransaction({
        to: driss.address,
        value: ethers.parseEther("1"),
        gasLimit: BigInt("21000"),
        gasPrice: gasPrice,
      });

      this.logger.info(`  Sent TX: ${tx1.hash}`);
      this.logger.info(
        "  ⏳ Waiting for transaction to be mined (sending through Alice validator)...",
      );
      const receipt1 = await this.waitForReceipt(
        this.network[0].rpc,
        tx1.hash,
        180000,
      ); // 3 minutes
      this.logger.success(
        `✓ Transfer to Driss confirmed in block ${receipt1.blockNumber}`,
      );

      // STEP 3: Send 1 ETH to Elena
      this.logger.info("Step 3: Sending 1 ETH to Elena...");
      const tx2 = await wallet.sendTransaction({
        to: elena.address,
        value: ethers.parseEther("1"),
        gasLimit: BigInt("21000"),
        gasPrice: gasPrice,
      });

      this.logger.info(`  Sent TX: ${tx2.hash}`);
      this.logger.info(
        "  ⏳ Waiting for transaction to be mined (sending through Alice validator)...",
      );
      const receipt2 = await this.waitForReceipt(
        this.network[0].rpc,
        tx2.hash,
        180000,
      ); // 3 minutes
      this.logger.success(
        `✓ Transfer to Elena confirmed in block ${receipt2.blockNumber}`,
      );

      // STEP 4: Query final balances
      this.logger.info("Step 4: Querying final balances...");
      // Query from Alice's RPC (synced validator) to see all mined transactions

      const cassandraFinal = await this.getBalance(aliceRpc, cassandra.address);
      const drrissFinal = await this.getBalance(aliceRpc, driss.address);
      const elenaFinal = await this.getBalance(aliceRpc, elena.address);

      // STEP 5: Verify transfers
      this.logger.info("Step 5: Verifying transfers...");

      const cassandraDelta = (
        parseFloat(cassandraFinal) - parseFloat(cassandraInitial)
      ).toFixed(6);
      const drrissDelta = (
        parseFloat(drrissFinal) - parseFloat(drissInitial)
      ).toFixed(6);
      const elenaDelta = (
        parseFloat(elenaFinal) - parseFloat(elenaInitial)
      ).toFixed(6);

      // Check if deltas are approximately correct (accounting for gas)
      // Cassandra should have lost ~1 ETH (plus gas)
      // Driss and Elena should have gained ~1 ETH each
      const cassandraLost = parseFloat(cassandraDelta) < -1.95;
      const drissGained =
        parseFloat(drrissDelta) >= 0.9 && parseFloat(drrissDelta) <= 1.01;
      const elenaGained =
        parseFloat(elenaDelta) >= 0.9 && parseFloat(elenaDelta) <= 1.01;

      // STEP 6: Format output
      this.logger.newline();
      this.logger.info("📊 Scenario 3: ETH Transfer Results");
      this.logger.info("─".repeat(50));

      this.logger.info(`\n📤 Transactions:`);
      this.logger.info(`  TX1 (to Driss): ${tx1.hash}`);
      this.logger.info(`    Block: ${receipt1.blockNumber}`);
      this.logger.info(`  TX2 (to Elena): ${tx2.hash}`);
      this.logger.info(`    Block: ${receipt2.blockNumber}`);

      this.logger.info(`\n💰 Balance Changes:`);
      this.logger.info(
        `  Cassandra: ${cassandraInitial} → ${cassandraFinal} (${cassandraDelta} ETH) ${cassandraLost ? "✓" : "✗"}`,
      );
      this.logger.info(
        `  Driss:     ${drissInitial} → ${drrissFinal} (${drrissDelta} ETH) ${drissGained ? "✓" : "✗"}`,
      );
      this.logger.info(
        `  Elena:     ${elenaInitial} → ${elenaFinal} (${elenaDelta} ETH) ${elenaGained ? "✓" : "✗"}`,
      );

      this.logger.info(
        `\n⏱️  Duration: ${this.formatDuration(startTime).toFixed(2)}s`,
      );

      const success = cassandraLost && drissGained && elenaGained;
      if (success) {
        this.logger.success("\n✓ All transfers verified successfully!");
      } else {
        this.logger.error("\n✗ Some transfers did not match expectations!");
      }

      const duration = Math.round((Date.now() - startTime) / 1000);
      return {
        success,
        scenario: 3,
        name: "Scenario 3: Multiple ETH Transfers",
        description: "Send ETH to two recipients and verify balances",
        duration,
        timestamp: new Date().toISOString(),
        data: {
          transfers: [
            {
              hash: tx1.hash,
              from: cassandra.address,
              to: driss.address,
              value: "1",
            },
            {
              hash: tx2.hash,
              from: cassandra.address,
              to: elena.address,
              value: "1",
            },
          ],
          finalBalances: {
            [cassandra.address]: cassandraFinal,
            [driss.address]: drrissFinal,
            [elena.address]: elenaFinal,
          },
        },
        errors: [],
      };
    } catch (error) {
      const duration = Math.round((Date.now() - startTime) / 1000);
      this.logger.error(`❌ Scenario 3 failed: ${error}`);
      return {
        success: false,
        scenario: 3,
        name: "Scenario 3: Multiple ETH Transfers",
        description: "Send ETH to two recipients and verify balances",
        duration,
        timestamp: new Date().toISOString(),
        data: {},
        errors: [String(error)],
      };
    }
  }
}
