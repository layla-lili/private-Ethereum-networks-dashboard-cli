/**
 * Scenario 0: Validator Balance Check
 *
 * What it does:
 * - Checks if Alice, Bob, and Cassandra (validator nodes) have positive ETH balances
 * - Verifies network initial conditions
 * - Confirms nodes are accessible via RPC
 */

import { ethers } from "ethers";
import { NETWORK_NODES } from "../network/network-config";
import { ScenarioBase } from "./scenario-base";
import { ScenarioResult } from "./scenario-types";

export class Scenario0 extends ScenarioBase {
  async run(): Promise<ScenarioResult> {
    const startTime = Date.now();
    this.logger.info("🚀 Starting Scenario 0: Validator Balance Check");

    try {
      // Get validator nodes
      const alice = NETWORK_NODES.find((n) => n.name === "Alice");
      const bob = NETWORK_NODES.find((n) => n.name === "Bob");
      const cassandra = NETWORK_NODES.find((n) => n.name === "Cassandra");

      if (!alice || !bob || !cassandra) {
        throw new Error("Required validator nodes not found");
      }

      this.logger.info(
        "\nStep 1: Checking validator node connectivity and balances...\n",
      );

      // Check Alice
      this.logger.info("Checking Alice (Geth Validator)...");
      const aliceProvider = new ethers.JsonRpcProvider(alice.rpc);
      const aliceBalance = await aliceProvider.getBalance(alice.address);
      const aliceBalanceEth = ethers.formatEther(aliceBalance);
      const aliceBlockNumber = await aliceProvider.getBlockNumber();

      if (parseFloat(aliceBalanceEth) > 0) {
        this.logger.success(
          `  ✓ Alice: ${aliceBalanceEth} ETH (Block #${aliceBlockNumber})`,
        );
      } else {
        throw new Error(
          `Alice balance is not positive: ${aliceBalanceEth} ETH`,
        );
      }

      // Check Bob
      this.logger.info("Checking Bob (Geth Validator)...");
      const bobProvider = new ethers.JsonRpcProvider(bob.rpc);
      const bobBalance = await bobProvider.getBalance(bob.address);
      const bobBalanceEth = ethers.formatEther(bobBalance);
      const bobBlockNumber = await bobProvider.getBlockNumber();

      if (parseFloat(bobBalanceEth) > 0) {
        this.logger.success(
          `  ✓ Bob: ${bobBalanceEth} ETH (Block #${bobBlockNumber})`,
        );
      } else {
        throw new Error(`Bob balance is not positive: ${bobBalanceEth} ETH`);
      }

      // Check Cassandra
      this.logger.info("Checking Cassandra (Nethermind Validator)...");
      const cassandraProvider = new ethers.JsonRpcProvider(cassandra.rpc);
      const cassandraBalance = await cassandraProvider.getBalance(
        cassandra.address,
      );
      const cassandraBalanceEth = ethers.formatEther(cassandraBalance);
      const cassandraBlockNumber = await cassandraProvider.getBlockNumber();

      if (parseFloat(cassandraBalanceEth) > 0) {
        this.logger.success(
          `  ✓ Cassandra: ${cassandraBalanceEth} ETH (Block #${cassandraBlockNumber})`,
        );
      } else {
        throw new Error(
          `Cassandra balance is not positive: ${cassandraBalanceEth} ETH`,
        );
      }

      // Summary
      this.logger.newline();
      this.logger.success("\n✓ Scenario 0 Complete!");
      this.logger.info("\n📊 Validator Balance Check Results");
      this.logger.info("─".repeat(60));

      this.logger.info("\n✅ All Validators Have Positive Balances:");
      this.logger.info(`  Alice:     ${aliceBalanceEth} ETH`);
      this.logger.info(`  Bob:       ${bobBalanceEth} ETH`);
      this.logger.info(`  Cassandra: ${cassandraBalanceEth} ETH`);

      this.logger.info("\n📍 Network Status:");
      this.logger.info(`  Alice Block:     #${aliceBlockNumber}`);
      this.logger.info(`  Bob Block:       #${bobBlockNumber}`);
      this.logger.info(`  Cassandra Block: #${cassandraBlockNumber}`);

      const allAtSameHeight =
        aliceBlockNumber === bobBlockNumber &&
        bobBlockNumber === cassandraBlockNumber;
      if (allAtSameHeight) {
        this.logger.success(`  ✓ All validators at same block height`);
      } else {
        this.logger.warn(`  ⚠️ Validators at different block heights`);
      }

      const duration = this.formatDuration(startTime);
      this.logger.info(`\n⏱️  Duration: ${duration.toFixed(1)}s`);

      return {
        success: true,
        scenario: 0,
        name: "Scenario 0",
        description: "Validator Balance Check",
        timestamp: new Date().toISOString(),
        duration: Math.round(duration * 1000),
        data: {
          validators: {
            alice: {
              address: alice.address,
              balance: aliceBalanceEth,
              block: aliceBlockNumber,
              synced: true,
            },
            bob: {
              address: bob.address,
              balance: bobBalanceEth,
              block: bobBlockNumber,
              synced: true,
            },
            cassandra: {
              address: cassandra.address,
              balance: cassandraBalanceEth,
              block: cassandraBlockNumber,
              synced: true,
            },
          },
          allHavePositiveBalance: true,
          allSynced: allAtSameHeight,
        },
        errors: [],
      };
    } catch (error) {
      const duration = this.formatDuration(startTime);
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      this.logger.error(`\n❌ Scenario 0 failed: ${errorMessage}`);

      return {
        success: false,
        scenario: 0,
        name: "Scenario 0",
        description: "Validator Balance Check",
        timestamp: new Date().toISOString(),
        duration: Math.round(duration * 1000),
        data: {},
        errors: [errorMessage],
      };
    }
  }
}
