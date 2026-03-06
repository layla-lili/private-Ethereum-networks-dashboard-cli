import { logger } from "../../utils/logger";
import { stopNetwork, cleanNetwork } from "../../network/docker-orchestrator";

/**
 * Stop the private Ethereum network
 * Options:
 * - --clean: Also remove volumes (destructive - removes blockchain data)
 */
export async function stopCommand(options: any) {
  try {
    logger.header("🛑 Stopping Network");

    const projectRoot = process.cwd();

    // Stop the network
    logger.section("Stopping containers");
    await stopNetwork(projectRoot);

    // Optionally clean volumes
    if (options.clean || options.removeVolumes) {
      logger.section("Cleaning volumes");
      logger.warn("This will delete all blockchain data!");
      await cleanNetwork(projectRoot);
      logger.success("✓ Volumes removed");
    }

    logger.header("✨ Network Stopped");
    logger.info("All containers have been stopped and removed");

    if (options.clean || options.removeVolumes) {
      logger.warn("Blockchain data has been deleted");
      logger.info("Run 'benchy launch-network' to start a fresh network");
    } else {
      logger.info("Run 'benchy launch-network' to restart the network");
      logger.info(
        "Or run 'benchy stop --clean' to also remove blockchain data",
      );
    }
  } catch (error) {
    logger.error(
      `Failed to stop network: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  }
}
