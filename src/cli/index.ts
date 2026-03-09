#!/usr/bin/env node

import { Command } from "commander";
import { launchNetworkCommand } from "./commands/launch";
import { infosCommand } from "./commands/infos";
import { scenarioCommand } from "./commands/scenario";
import { temporaryFailureCommand } from "./commands/temporary-failure";
import { stopCommand } from "./commands/stop";
import { logsCommand } from "./commands/logs";
import { logger } from "../utils/logger";

const program = new Command();

program
  .name("benchy")
  .description("Ethereum network dashboard and benchmarking tool")
  .version("0.1.0", "-v, --version");

// Subcommands
program
  .command("launch-network")
  .description("Launch a 5-node Ethereum network with clique consensus")
  .option(
    "-c, --clients <types>",
    "client types: geth,nethermind (default: geth,geth,nethermind,geth,geth)",
  )
  .option(
    "-t, --timeout <seconds>",
    "Max wait time for network health (default: 120)",
  )
  .action(launchNetworkCommand);

program
  .command("infos")
  .description("Display information about all running nodes")
  .option("-u, --update <seconds>", "Update interval in seconds (0 = once)")
  .action(infosCommand);

program
  .command("scenario <number>")
  .description("Run a test scenario (1-4)")
  .option("-u, --update <seconds>", "Run continuously every N seconds")
  .action(scenarioCommand);

program
  .command("temporary-failure <nodeName>")
  .description("Stop a node for 40 seconds and restart it")
  .option("--quiet", "Skip status monitoring")
  .action(temporaryFailureCommand);

program
  .command("stop")
  .description("Shutdown the entire network")
  .option("--clean", "Remove volumes (delete blockchain data)")
  .action(stopCommand);

program
  .command("logs <nodeName>")
  .description("Display logs for a specific node")
  .option("-f, --follow", "Follow log output")
  .option("-n, --lines <number>", "Show last N lines (default: 50)")
  .action(logsCommand);

// Help message
program.on("--help", () => {
  console.log("\nExamples:");
  console.log("  $ benchy launch-network");
  console.log("  $ benchy infos -u 10");
  console.log("  $ benchy scenario 1");
  console.log("  $ benchy temporary-failure Alice");
  console.log("  $ benchy stop");
});

// Error handling
process.on("unhandledRejection", (reason, promise) => {
  logger.error(`Unhandled Rejection at:${promise}, reason:${reason}`);
  process.exit(1);
});

// Parse command line arguments
program.parse(process.argv);

// Show help if no command provided
if (process.argv.length < 3) {
  program.outputHelp();
}
