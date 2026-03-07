import chalk from "chalk";

type LogLevel = "info" | "success" | "warn" | "error" | "debug";

export const logger = {
  info: (message: string) => {
    console.log(chalk.blue("ℹ"), message);
  },
  success: (message: string) => {
    console.log(chalk.green("✓"), message);
  },
  warn: (message: string) => {
    console.log(chalk.yellow("⚠"), message);
  },
  error: (message: string) => {
    console.log(chalk.red("✗"), message);
  },
  debug: (message: string) => {
    if (process.env.DEBUG) {
      console.log(chalk.gray("🔍"), message);
    }
  },
  header: (message: string) => {
    console.log(chalk.bold.cyan("\n" + message));
  },
  section: (message: string) => {
    console.log(chalk.bold("\n" + message + ":"));
  },
  table: (data: any) => {
    console.table(data);
  },
  newline: () => {
    console.log();
  },
};
