import { logger } from "../../utils/logger";

export async function infosCommand(options: any) {
  try {
    logger.header("📊 Network Information");
    logger.info("This command will be implemented in Phase 2");
    logger.info("It will display:");
    logger.info("  • Block height per node");
    logger.info("  • Connected peers");
    logger.info("  • Mempool transactions");
    logger.info("  • CPU/Memory usage");
    logger.info("  • ETH balances");

    if (options.update) {
      logger.info(`Will update every ${options.update} seconds`);
    }

    logger.warn("Status: Stub implementation");
  } catch (error) {
    logger.error(`Failed to get network info: ${error}`);
    process.exit(1);
  }
}
