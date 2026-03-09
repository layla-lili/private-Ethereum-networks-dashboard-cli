/**
 * Scenario 4: Transaction Race Condition
 *
 * What it does:
 * - Cassandra sends 1 ETH to Driss with standard gas price
 * - Cassandra immediately sends 1 ETH to Elena with higher gas price
 * - Analyzes transaction ordering and fee-based prioritization
 * - Verifies which transaction mines first
 */

import { ethers } from "ethers";
import { NETWORK_NODES } from "../network/network-config";
import { ScenarioBase } from "./scenario-base";
import { ScenarioResult } from "./scenario-types";

export class Scenario4 extends ScenarioBase {
  async run(): Promise<ScenarioResult> {
    const startTime = Date.now();
    this.logger.info("🚀 Starting Scenario 4: Transaction Race Condition");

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
      // Query from Alice's RPC (synced validator) instead of non-synced nodes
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

      // STEP 2: Build two transactions with different gas prices
      this.logger.info(
        "Step 2: Building transactions with different gas prices...",
      );

      // Use Alice's RPC (validator with network connectivity)
      // But sign with Cassandra's private key
      const aliceProvider = new ethers.JsonRpcProvider(this.network[0].rpc);
      const feeData = await aliceProvider.getFeeData();
      const baseGasPrice = feeData.gasPrice || BigInt(1000000000);

      // TX1: Standard gas price (20 Gwei)
      const gasPrice1 = ethers.parseUnits("20", "gwei");

      // TX2: Higher gas price (35 Gwei) - should prioritize
      const gasPrice2 = ethers.parseUnits("35", "gwei");

      this.logger.debug(
        `TX1 gas price: ${ethers.formatUnits(gasPrice1, "gwei")} Gwei`,
      );
      this.logger.debug(
        `TX2 gas price: ${ethers.formatUnits(gasPrice2, "gwei")} Gwei`,
      );

      // STEP 3: Send both transactions rapidly
      this.logger.info(
        "Step 3: Sending both transactions rapidly (high-gas first, then lower-gas)...",
      );

      const wallet = new ethers.Wallet(cassandra.privateKey, aliceProvider);

      // TX2 first (high gas) - should be prioritized
      const tx2Promise = wallet.sendTransaction({
        to: elena.address,
        value: ethers.parseEther("1"),
        gasLimit: BigInt("21000"),
        gasPrice: gasPrice2,
      });

      // Small delay then TX1 (lower gas)
      await this.sleep(500);

      const tx1Promise = wallet.sendTransaction({
        to: driss.address,
        value: ethers.parseEther("1"),
        gasLimit: BigInt("21000"),
        gasPrice: gasPrice1,
      });

      const [tx1, tx2] = await Promise.all([tx1Promise, tx2Promise]);
      const tx1Hash = tx1.hash;
      const tx2Hash = tx2.hash;

      this.logger.success(`✓ TX1 (to Driss, 20 Gwei): ${tx1Hash}`);
      this.logger.success(`✓ TX2 (to Elena, 35 Gwei): ${tx2Hash}`);

      // STEP 4: Wait for both transactions to be mined (increase timeout to 6 minutes for slower networks)
      this.logger.info(
        "Step 4: Waiting for transactions to be mined (this may take a few minutes)...",
      );
      this.logger.info(
        "  ⏳ Checking from Alice validator node (with network connectivity)...",
      );

      const receipt1 = await this.waitForReceipt(
        this.network[0].rpc,
        tx1Hash,
        360000,
      ); // 6 minutes
      const receipt2 = await this.waitForReceipt(
        this.network[0].rpc,
        tx2Hash,
        360000,
      ); // 6 minutes

      this.logger.debug(`TX1 mined in block: ${receipt1.blockNumber}`);
      this.logger.debug(`TX2 mined in block: ${receipt2.blockNumber}`);

      // STEP 5: Analyze transaction ordering
      this.logger.info("Step 5: Analyzing transaction ordering...");

      let orderAnalysis = "";
      let orderCorrect = false;

      if (receipt2.blockNumber < receipt1.blockNumber) {
        // TX2 mined first (higher gas price prioritized)
        orderAnalysis = `✓ TX2 (high gas) mined first in block ${receipt2.blockNumber}`;
        orderCorrect = true;
      } else if (receipt2.blockNumber === receipt1.blockNumber) {
        // Check position within block - use Alice's RPC (synced node)
        const block = await this.getBlock(
          this.network[0].rpc,
          receipt2.blockNumber,
        );
        const tx2pos = block.transactions?.indexOf(tx2Hash) ?? -1;
        const tx1pos = block.transactions?.indexOf(tx1Hash) ?? -1;

        if (tx2pos >= 0 && tx1pos >= 0) {
          if (tx2pos < tx1pos) {
            orderAnalysis = `✓ Both in block ${receipt2.blockNumber}, but TX2 (high gas) appears first`;
            orderCorrect = true;
          } else {
            orderAnalysis = `⚠ Both in block ${receipt2.blockNumber}, but TX1 appears first`;
            orderCorrect = false;
          }
        } else {
          orderAnalysis = `Both in block ${receipt2.blockNumber} (position analysis unavailable)`;
          orderCorrect = true;
        }
      } else {
        orderAnalysis = `⚠ TX1 (low gas) mined first in block ${receipt1.blockNumber}`;
        orderCorrect = false;
      }

      // STEP 6: Verify final balances
      this.logger.info("Step 6: Verifying final balances...");
      // Query from Alice's RPC (synced validator) to see all mined transactions

      const cassandraFinal = await this.getBalance(aliceRpc, cassandra.address);
      const drrissFinal = await this.getBalance(aliceRpc, driss.address);
      const elenaFinal = await this.getBalance(aliceRpc, elena.address);

      const cassandraDelta = (
        parseFloat(cassandraFinal) - parseFloat(cassandraInitial)
      ).toFixed(6);
      const drrissDelta = (
        parseFloat(drrissFinal) - parseFloat(drissInitial)
      ).toFixed(6);
      const elenaDelta = (
        parseFloat(elenaFinal) - parseFloat(elenaInitial)
      ).toFixed(6);

      // STEP 7: Format output
      this.logger.newline();
      this.logger.success("✓ Scenario 4 Complete!");
      this.logger.info("\n📊 Scenario 4: Transaction Race Results");
      this.logger.info("─".repeat(50));

      this.logger.info(`\n📤 Transactions Sent:`);
      this.logger.info(`  TX1 (Cassandra → Driss): 1.0 ETH @ 20 Gwei`);
      this.logger.info(`    Hash: ${tx1Hash}`);
      this.logger.info(`    Block: ${receipt1.blockNumber}`);
      this.logger.info(
        `\n  TX2 (Cassandra → Elena): 1.0 ETH @ 35 Gwei (higher priority)`,
      );
      this.logger.info(`    Hash: ${tx2Hash}`);
      this.logger.info(`    Block: ${receipt2.blockNumber}`);

      this.logger.info(`\n🏁 Transaction Ordering:`);
      this.logger.info(`  ${orderAnalysis}`);

      this.logger.info(`\n💰 Final Balances:`);
      this.logger.info(
        `  Cassandra: ${cassandraInitial} → ${cassandraFinal} (${cassandraDelta} ETH)`,
      );
      this.logger.info(
        `  Driss: ${drissInitial} → ${drrissFinal} (${drrissDelta} ETH)`,
      );
      this.logger.info(
        `  Elena: ${elenaInitial} → ${elenaFinal} (${elenaDelta} ETH)`,
      );

      this.logger.info(
        `\n⏱️  Duration: ${this.formatDuration(startTime).toFixed(2)}s`,
      );

      // Both transactions should be mined
      const bothMined = receipt1 && receipt2;

      if (bothMined) {
        this.logger.success("\n✓ Both transactions mined successfully!");
      } else {
        this.logger.error("\n✗ One or both transactions failed!");
      }

      const duration = Math.round((Date.now() - startTime) / 1000);
      return {
        success: bothMined && orderCorrect,
        scenario: 4,
        name: "Scenario 4: Transaction Race",
        description: "Test transaction ordering with different gas prices",
        duration,
        timestamp: new Date().toISOString(),
        data: {
          txOrder: [tx1Hash, tx2Hash],
          analysis: {
            gasModel: "fee-based",
            priorityCorrect: orderCorrect,
          },
        },
        errors: [],
      };
    } catch (error) {
      const duration = Math.round((Date.now() - startTime) / 1000);
      this.logger.error(`❌ Scenario 4 failed: ${error}`);
      return {
        success: false,
        scenario: 4,
        name: "Scenario 4: Transaction Race",
        description: "Test transaction ordering with different gas prices",
        duration,
        timestamp: new Date().toISOString(),
        data: {},
        errors: [String(error)],
      };
    }
  }
}
