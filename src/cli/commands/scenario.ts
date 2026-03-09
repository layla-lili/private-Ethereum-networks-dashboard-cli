import { logger } from "../../utils/logger";
import { Scenario1 } from "../../scenarios/scenario-1";
import { Scenario2 } from "../../scenarios/scenario-2";

const SCENARIO_DESCRIPTIONS = {
  1: "Network Initialization & Validator Rewards",
  2: "Continuous Transfers (Alice → Bob)",
  3: "ERC20 Smart Contract Deployment",
  4: "Transaction Race Condition",
};

export async function scenarioCommand(number: string, options: any) {
  try {
    const scenarioNum = parseInt(number);

    if (isNaN(scenarioNum) || scenarioNum < 1 || scenarioNum > 4) {
      logger.error("Scenario must be between 1 and 4");
      process.exit(1);
    }

    logger.header(
      `🧪 Scenario ${scenarioNum}: ${SCENARIO_DESCRIPTIONS[scenarioNum as keyof typeof SCENARIO_DESCRIPTIONS]}`,
    );

    // Run scenario based on number
    let scenario: any;

    switch (scenarioNum) {
      case 1:
        scenario = new Scenario1();
        break;
      case 2:
        scenario = new Scenario2();
        break;
      case 3:
        logger.warn("Scenario 3 not yet implemented");
        process.exit(0);
      case 4:
        logger.warn("Scenario 4 not yet implemented");
        process.exit(0);
      default:
        logger.error("Invalid scenario number");
        process.exit(1);
    }

    // Run scenario
    const result = await scenario.run();

    // Display result summary
    logger.newline();
    if (result.success) {
      logger.success(`✓ Scenario ${scenarioNum} PASSED`);
    } else {
      logger.error(`✗ Scenario ${scenarioNum} FAILED`);
      if (result.errors && result.errors.length > 0) {
        result.errors.forEach((err: string) => logger.error(`  - ${err}`));
      }
    }

    logger.info(`Duration: ${result.duration.toFixed(1)} seconds`);

    // If continuous mode requested
    if (options.update) {
      const interval = parseInt(options.update);
      logger.info(`\nRunning every ${interval} seconds (press Ctrl+C to stop)`);
      logger.newline();

      let count = 1;
      setInterval(async (): Promise<void> => {
        logger.info(`[${new Date().toLocaleTimeString()}] Run #${count}`);
        const nextResult = await scenario.run();
        logger.info(
          `  Result: ${nextResult.success ? "✓ PASSED" : "✗ FAILED"} (${nextResult.duration.toFixed(1)}s)`,
        );
        count++;
        logger.newline();
      }, interval * 1000);
    }
  } catch (error) {
    logger.error(`Failed to run scenario: ${error}`);
    process.exit(1);
  }
}
