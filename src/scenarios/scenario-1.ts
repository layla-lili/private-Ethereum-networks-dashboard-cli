/**
 * Scenario 1: Network Initialization & Rewards
 *
 * What it does:
 * - Validates all 5 nodes are responding
 * - Waits for 3 blocks to be produced
 * - Collects validator rewards
 * - Verifies all nodes are synced
 */

import { NETWORK_NODES } from "../network/network-config";
import { ScenarioBase } from "./scenario-base";
import { ScenarioResult } from "./scenario-types";

export class Scenario1 extends ScenarioBase {
  async run(): Promise<ScenarioResult> {
    const startTime = Date.now();
    this.logger.info(
      "🚀 Starting Scenario 1: Network Initialization & Rewards",
    );

    try {
      // STEP 1: Health check - verify all nodes are responding
      this.logger.info("Step 1: Checking network health...");
      await this.healthCheck();

      // STEP 2: Record initial validator balances
      this.logger.info("Step 2: Recording initial validator balances...");
      const validators = NETWORK_NODES.filter((n) => n.isValidator);
      const initialBalances = await this.getBalances(
        validators[0].rpc,
        validators.map((v) => v.address),
      );

      this.logger.debug("Initial balances:");
      validators.forEach((v) => {
        this.logger.debug(`  ${v.name}: ${initialBalances[v.address]} ETH`);
      });

      // STEP 3: Wait for 3 blocks to be produced
      this.logger.info("Step 3: Waiting for 3 blocks to be produced...");
      const blockTimes = await this.waitForBlocks(validators[0].rpc, 3, 2000);

      // STEP 4: Record final validator balances
      this.logger.info(
        "Step 4: Recording final validator balances after rewards...",
      );
      const finalBalances = await this.getBalances(
        validators[0].rpc,
        validators.map((v) => v.address),
      );

      this.logger.debug("Final balances:");
      validators.forEach((v) => {
        this.logger.debug(`  ${v.name}: ${finalBalances[v.address]} ETH`);
      });

      // STEP 5: Calculate rewards
      this.logger.info("Step 5: Calculating validator rewards...");
      const rewards: { [address: string]: string } = {};
      const rewardDetails: Array<{ name: string; reward: string }> = [];

      validators.forEach((v) => {
        const reward =
          parseFloat(finalBalances[v.address]) -
          parseFloat(initialBalances[v.address]);
        rewards[v.address] = reward.toFixed(6);
        rewardDetails.push({
          name: v.name,
          reward: reward.toFixed(6),
        });
      });

      // STEP 6: Verify consensus (all validators at same block)
      this.logger.info("Step 6: Verifying consensus...");
      const blockHeights = await Promise.all(
        validators.map((v) => this.getBlockHeight(v.rpc)),
      );

      const allSynced = blockHeights.every((h) => h === blockHeights[0]);

      // STEP 7: Calculate statistics
      const avgBlockTime =
        blockTimes.reduce((a, b) => a + b, 0) / blockTimes.length;
      const duration = this.formatDuration(startTime);

      // STEP 8: Format output
      this.logger.newline();
      this.logger.success("✓ Scenario 1 Complete!");
      this.logger.info("\n📊 Scenario 1: Network Initialization Results");
      this.logger.info("─".repeat(50));

      rewardDetails.forEach(({ name, reward }) => {
        this.logger.info(`  ${name}: +${reward} ETH`);
      });

      this.logger.info("\n⏱️  Block Production:");
      blockTimes.forEach((time, idx) => {
        this.logger.info(`  Block ${idx + 1}: ${time}s`);
      });

      this.logger.info(`  Average: ${avgBlockTime.toFixed(2)}s`);
      this.logger.info(`  All synced: ${allSynced ? "✓ Yes" : "✗ No"}`);

      this.logger.info("\n⏱️  Duration: " + duration.toFixed(1) + "s");

      // Return structured result
      return {
        success: true,
        scenario: 1,
        name: "Network Initialization",
        description: "Wait for consensus, collect validator rewards",
        duration,
        timestamp: new Date().toISOString(),
        data: {
          blockTimes,
          blocksProduced: 3,
          rewards,
          avgBlockTime,
        },
        errors: [],
      };
    } catch (error) {
      const duration = this.formatDuration(startTime);
      this.logger.error(`Scenario 1 failed: ${error}`);

      return {
        success: false,
        scenario: 1,
        name: "Network Initialization",
        description: "Wait for consensus, collect validator rewards",
        duration,
        timestamp: new Date().toISOString(),
        data: {},
        errors: [String(error)],
      };
    }
  }

  /**
   * Check that all nodes are responding and in good state
   */
  private async healthCheck(): Promise<void> {
    const checks = await Promise.all(
      NETWORK_NODES.map(async (node) => {
        try {
          const blockHeight = await this.getBlockHeight(node.rpc);
          this.logger.debug(`  ${node.name}: Block height ${blockHeight} ✓`);
          return { name: node.name, ok: true };
        } catch (error) {
          this.logger.debug(`  ${node.name}: Failed to connect ✗`);
          return { name: node.name, ok: false };
        }
      }),
    );

    const allHealthy = checks.every((c) => c.ok);
    if (!allHealthy) {
      const failed = checks.filter((c) => !c.ok).map((c) => c.name);
      throw new Error(`Health check failed for nodes: ${failed.join(", ")}`);
    }

    this.logger.debug("  All 5 nodes responding ✓");
  }
}
