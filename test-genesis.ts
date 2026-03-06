#!/usr/bin/env ts-node

/**
 * Test script to verify genesis generator
 * Run with: npm run start:cli test-genesis
 */

import {
  generateGenesisConfig,
  getGenesisJSON,
  logGenesisInfo,
  validateGenesisConfig,
} from "./src/network/genesis-generator";
import {
  getAllNodes,
  getValidators,
  NETWORK_CONFIG,
} from "./src/network/network-config";
import { writeGenesisFile, getConfigPath } from "./src/utils/file-utils";
import { logger } from "./src/utils/logger";

function main() {
  logger.header("🧪 Testing Genesis Generator");

  // 1. Validate configuration
  logger.section("1. Validating Configuration");
  const validation = validateGenesisConfig();
  if (!validation.valid) {
    logger.error("Configuration validation failed:");
    validation.errors.forEach((e) => logger.error(`  - ${e}`));
    process.exit(1);
  }
  logger.success("Configuration is valid ✓");

  // 2. Log configuration
  logger.section("2. Network Configuration");
  logGenesisInfo();

  // 3. Generate genesis
  logger.section("3. Generating genesis.json");
  const genesis = generateGenesisConfig();
  logger.success(
    `Genesis generated with ${Object.keys(genesis.alloc).length} accounts`,
  );

  // 4. Show genesis structure
  logger.section("4. Genesis Structure");
  logger.info(`Chain ID: ${genesis.config.chainId}`);
  logger.info(`Network ID: ${NETWORK_CONFIG.networkId}`);
  logger.info(`Clique Period: ${genesis.config.clique.period} seconds`);
  logger.info(`Clique Epoch: ${genesis.config.clique.epoch} blocks`);
  logger.info(`Gas Limit: ${genesis.gasLimit}`);
  logger.info(`Timestamp: ${genesis.timestamp}`);
  logger.info(`Extradata length: ${genesis.extradata.length} characters`);

  // 5. Show accounts
  logger.section("5. Allocated Accounts");
  getAllNodes().forEach((node) => {
    const balance = genesis.alloc[node.address]?.balance || "0";
    const balanceEth = parseInt(balance, 16) / Math.pow(10, 18);
    const type = node.isValidator ? "✓ Validator" : "  Non-Validator";
    logger.info(
      `  ${type}: ${node.name.padEnd(10)} (0x${node.address}) = ${balanceEth} ETH`,
    );
  });

  // 6. Save genesis.json
  logger.section("6. Writing Files");
  const genesisPath = getConfigPath("genesis.json");
  const genesisJson = getGenesisJSON();
  writeGenesisFile(genesisJson, genesisPath);

  // 7. Show sample
  logger.section("7. Genesis Sample (first 500 chars)");
  console.log(genesisJson.substring(0, 500) + "...");

  // 8. Summary
  logger.section("✓ Test Summary");
  logger.success(`Genesis file written to: ${genesisPath}`);
  logger.success(`Total nodes configured: ${getAllNodes().length}`);
  logger.success(`Validators: ${getValidators().length}`);
  logger.success(
    `Non-validators: ${getAllNodes().length - getValidators().length}`,
  );
  logger.success("\n✨ Genesis generator is working correctly!");
}

main();
