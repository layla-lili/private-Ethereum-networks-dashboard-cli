/**
 * Scenario 2: Continuous Transfers
 *
 * What it does:
 * - Alice sends 0.1 ETH to Bob 6 times
 * - Each transfer happens every 10 seconds
 * - Tracks transaction inclusion, block numbers, and balance changes
 * - Verifies all transactions are mined and balances are updated
 * - Runs for 60 seconds total
 */

import { ethers } from "ethers";
import { NETWORK_NODES } from "../network/network-config";
import { ScenarioBase } from "./scenario-base";
import { ScenarioResult, TransactionInfo } from "./scenario-types";

export class Scenario2 extends ScenarioBase {
  async run(): Promise<ScenarioResult> {
    const startTime = Date.now();
    this.logger.info("🚀 Starting Scenario 2: Continuous Transfers");

    try {
      // Get Alice and Bob nodes
      const alice = NETWORK_NODES.find((n) => n.name === "Alice");
      const bob = NETWORK_NODES.find((n) => n.name === "Bob");

      if (!alice || !bob) {
        throw new Error("Alice or Bob not found in network nodes");
      }

      // STEP 1: Record initial balances
      this.logger.info("Step 1: Recording initial balances...");
      const aliceInitial = await this.getBalance(alice.rpc, alice.address);
      const bobInitial = await this.getBalance(bob.rpc, bob.address);

      this.logger.debug(`Alice initial: ${aliceInitial} ETH`);
      this.logger.debug(`Bob initial: ${bobInitial} ETH`);

      // STEP 2: Execute 6 transfers in a loop
      this.logger.info("Step 2: Starting 6 transfers (every 10 seconds)...");
      const transfers: TransactionInfo[] = [];
      const balanceChanges: Array<{
        transfer: number;
        aliceBefore: string;
        aliceAfter: string;
        aliceDelta: string;
        bobBefore: string;
        bobAfter: string;
        bobDelta: string;
      }> = [];

      let aliceCurrentBalance = aliceInitial;
      let bobCurrentBalance = bobInitial;

      // FOR-LOOP: 6 transfers with 10 second intervals
      for (let i = 0; i < 6; i++) {
        const transferNumber = i + 1;
        this.logger.info(`\n📤 Transfer ${transferNumber}/6...`);

        // Build transaction: Alice → Bob, 0.1 ETH
        const tx = {
          from: alice.address,
          to: bob.address,
          value: "0.1", // in ETH
          gas: "21000", // standard transfer gas
        };

        // Send transaction
        const txHash = await this.sendTransaction(alice.rpc, tx);
        this.logger.debug(`  TX Hash: ${txHash}`);

        // Wait for receipt (will poll every 1 second, max 2 minutes)
        const receipt = await this.waitForReceipt(alice.rpc, txHash);
        this.logger.debug(`  Mined in block: ${receipt.blockNumber}`);

        // Calculate confirmation time
        const initialBlock =
          i === 0
            ? (await this.getBlockHeight(alice.rpc)) - 1
            : transfers[i - 1].blockNumber || 0;
        const blocksDiff = receipt.blockNumber - initialBlock;
        const confirmationTime = blocksDiff * 2; // ~2 seconds per block (Clique period)

        // Get balances after this transfer
        const aliceAfter = await this.getBalance(alice.rpc, alice.address);
        const bobAfter = await this.getBalance(bob.rpc, bob.address);

        // Calculate deltas
        const aliceDelta = (
          parseFloat(aliceAfter) - parseFloat(aliceCurrentBalance)
        ).toFixed(6);
        const bobDelta = (
          parseFloat(bobAfter) - parseFloat(bobCurrentBalance)
        ).toFixed(6);

        // Record transfer
        const transferInfo: TransactionInfo = {
          hash: txHash,
          from: alice.address,
          to: bob.address,
          value: "0.1",
          gasUsed: Number(receipt.gasUsed ?? 21000n),
          blockNumber: receipt.blockNumber,
          timestamp: receipt.blockNumber,
          confirmedIn: confirmationTime,
        };
        transfers.push(transferInfo);

        // Record balance changes
        balanceChanges.push({
          transfer: transferNumber,
          aliceBefore: aliceCurrentBalance,
          aliceAfter: aliceAfter,
          aliceDelta: aliceDelta,
          bobBefore: bobCurrentBalance,
          bobAfter: bobAfter,
          bobDelta: bobDelta,
        });

        this.logger.info(`  ✓ Transfer ${transferNumber} confirmed`);
        this.logger.info(`    Block: ${receipt.blockNumber}`);
        this.logger.info(
          `    Alice: ${aliceCurrentBalance} → ${aliceAfter} ETH (${aliceDelta})`,
        );
        this.logger.info(
          `    Bob: ${bobCurrentBalance} → ${bobAfter} ETH (${bobDelta})`,
        );

        // Update current balances for next iteration
        aliceCurrentBalance = aliceAfter;
        bobCurrentBalance = bobAfter;

        // Sleep 10 seconds before next transfer (except for last one)
        if (i < 5) {
          this.logger.info("  ⏳ Waiting 10 seconds before next transfer...");
          await this.sleep(10000);
        }
      }

      // STEP 3: Final verification
      this.logger.info("\nStep 3: Final verification...");
      const aliceFinal = await this.getBalance(alice.rpc, alice.address);
      const bobFinal = await this.getBalance(bob.rpc, bob.address);

      const aliceTotalDelta = (
        parseFloat(aliceFinal) - parseFloat(aliceInitial)
      ).toFixed(6);
      const bobTotalDelta = (
        parseFloat(bobFinal) - parseFloat(bobInitial)
      ).toFixed(6);

      // Expected: Alice loses 0.6 ETH (6 × 0.1) + gas (~0.006 ETH)
      // Expected: Bob gains exactly 0.6 ETH (6 × 0.1)

      const aliceExpectedMin = (-0.606).toString(); // 0.6 ETH + ~0.006 gas
      const bobExpectedMin = (0.5).toString(); // At least 0.5 ETH

      const aliceCorrect =
        parseFloat(aliceTotalDelta) < -0.599 &&
        parseFloat(aliceTotalDelta) > -0.65;
      const bobCorrect =
        parseFloat(bobTotalDelta) >= 0.599 &&
        parseFloat(bobTotalDelta) <= 0.601;

      this.logger.debug(
        `Alice total delta: ${aliceTotalDelta} ETH (expected: < -0.599)`,
      );
      this.logger.debug(
        `Bob total delta: ${bobTotalDelta} ETH (expected: ≈ 0.6)`,
      );
      this.logger.debug(
        `Verification: ${aliceCorrect && bobCorrect ? "✓ PASS" : "✗ FAIL"}`,
      );

      // Format output
      const duration = this.formatDuration(startTime);
      this.logger.newline();
      this.logger.success("✓ Scenario 2 Complete!");
      this.logger.info("\n📊 Scenario 2: Continuous Transfers Results");
      this.logger.info("─".repeat(60));

      this.logger.info("\n💸 Transfer Summary:");
      this.logger.info(`  Total transfers: 6`);
      this.logger.info(`  Transfer amount: 0.1 ETH each`);
      this.logger.info(`  Total transferred: 0.6 ETH`);

      this.logger.info("\n💰 Balance Changes:");
      this.logger.info(
        `  Alice: ${aliceInitial} → ${aliceFinal} (${aliceTotalDelta} ETH)`,
      );
      this.logger.info(
        `  Bob: ${bobInitial} → ${bobFinal} (${bobTotalDelta} ETH)`,
      );

      this.logger.info("\n📋 Transaction Details:");
      transfers.forEach((tx, idx) => {
        this.logger.info(
          `  ${idx + 1}. ${tx.hash.substring(0, 10)}... | Block ${tx.blockNumber} | ${
            tx.confirmedIn
          }s confirmation`,
        );
      });

      this.logger.info(`\n⏱️  Total Duration: ${duration.toFixed(1)}s`);

      // Return result
      return {
        success: aliceCorrect && bobCorrect,
        scenario: 2,
        name: "Continuous Transfers",
        description: "Alice sends 0.1 ETH to Bob 6 times, every 10 seconds",
        duration,
        timestamp: new Date().toISOString(),
        data: {
          totalTransfers: 6,
          transfers: transfers.map((tx) => ({
            ...tx,
            value: "0.1",
          })),
          balanceChanges: balanceChanges as any,
          initialBalances: {
            alice: aliceInitial,
            bob: bobInitial,
          },
          finalBalances: {
            alice: aliceFinal,
            bob: bobFinal,
          },
          totalTransferred: "0.6",
          aliceTotalDelta,
          bobTotalDelta,
          verification: {
            aliceCorrect,
            bobCorrect,
          },
        },
        errors: [],
      };
    } catch (error) {
      const duration = this.formatDuration(startTime);
      this.logger.error(`Scenario 2 failed: ${error}`);

      return {
        success: false,
        scenario: 2,
        name: "Continuous Transfers",
        description: "Alice sends 0.1 ETH to Bob 6 times, every 10 seconds",
        duration,
        timestamp: new Date().toISOString(),
        data: {},
        errors: [String(error)],
      };
    }
  }
}
