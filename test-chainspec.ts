/**
 * Test script for Chainspec Generator
 * Validates that Nethermind chainspec.json is generated correctly
 */

import {
  generateChainspec,
  getChainspecJSON,
  logChainspecInfo,
} from "./src/network/chainspec-generator";
import { logger } from "./src/utils/logger";
import fs from "fs";
import path from "path";

// Ensure config directory exists
const configDir = path.join(process.cwd(), "config");
if (!fs.existsSync(configDir)) {
  fs.mkdirSync(configDir, { recursive: true });
}

logger.header("⚙️  Testing Chainspec Generator");

try {
  // Test 1: Validate chainspec object is generated
  logger.section("Test 1: Generate Chainspec");
  const chainspec = generateChainspec();

  if (!chainspec.engine.clique) {
    throw new Error("Clique engine not found in chainspec");
  }
  logger.success("✓ Chainspec generated successfully");

  // Test 2: Validate structure
  logger.section("Test 2: Validate Chainspec Structure");
  if (chainspec.params.chainId !== 31337) {
    throw new Error(`Expected chainId 31337, got ${chainspec.params.chainId}`);
  }
  logger.success(`✓ Chain ID correct (${chainspec.params.chainId})`);

  if (chainspec.params.networkId !== 31337) {
    throw new Error(
      `Expected networkId 31337, got ${chainspec.params.networkId}`,
    );
  }
  logger.success(`✓ Network ID correct (${chainspec.params.networkId})`);

  if (chainspec.engine.clique.period !== 2) {
    throw new Error(`Expected period 2, got ${chainspec.engine.clique.period}`);
  }
  logger.success(
    `✓ Clique period correct (${chainspec.engine.clique.period} seconds)`,
  );

  if (chainspec.engine.clique.epoch !== 30000) {
    throw new Error(
      `Expected epoch 30000, got ${chainspec.engine.clique.epoch}`,
    );
  }
  logger.success(`✓ Clique epoch correct (${chainspec.engine.clique.epoch})`);

  // Test 3: Validate validators
  logger.section("Test 3: Validate Validators");
  const validatorCount = chainspec.engine.clique.validators?.list.length || 0;
  if (validatorCount !== 3) {
    throw new Error(`Expected 3 validators, got ${validatorCount}`);
  }
  logger.success(`✓ Validator count correct (3 signers)`);

  // Test 4: Validate accounts
  logger.section("Test 4: Validate Accounts");
  const accountCount = Object.keys(chainspec.accounts).length;
  if (accountCount !== 5) {
    throw new Error(`Expected 5 accounts, got ${accountCount}`);
  }
  logger.success(`✓ Account count correct (5 accounts)`);

  // Verify all accounts have 50 ETH (50000000000000000000 wei)
  const expectedBalance = "0x2b5e3af0f2f28c6894c0000"; // 50 ETH in hex
  let allBalancesCorrect = true;
  for (const [address, account] of Object.entries(chainspec.accounts)) {
    if (account.balance.toLowerCase() !== expectedBalance.toLowerCase()) {
      logger.error(
        `Address ${address} has unexpected balance: ${account.balance}`,
      );
      allBalancesCorrect = false;
    }
  }
  if (allBalancesCorrect) {
    logger.success(`✓ All accounts have 50 ETH balance`);
  } else {
    throw new Error("Not all accounts have correct balance");
  }

  // Test 5: JSON serialization
  logger.section("Test 5: JSON Serialization");
  const jsonString = getChainspecJSON();
  const parsed = JSON.parse(jsonString);
  logger.success("✓ Chainspec serializes to valid JSON");

  // Test 6: Save to disk
  logger.section("Test 6: Save to Disk");
  const chainspecPath = path.join(configDir, "chainspec.json");
  fs.writeFileSync(chainspecPath, jsonString, "utf-8");

  if (!fs.existsSync(chainspecPath)) {
    throw new Error(`Failed to write chainspec file to ${chainspecPath}`);
  }
  logger.success(`✓ Chainspec file written to ${chainspecPath}`);

  // Test 7: Verify file contents
  logger.section("Test 7: Verify File Contents");
  const savedContent = fs.readFileSync(chainspecPath, "utf-8");
  const savedParsed = JSON.parse(savedContent);

  if (savedParsed.params.chainId !== 31337) {
    throw new Error("Saved chainspec has invalid chainId");
  }
  logger.success("✓ Saved file has correct chainId");

  // Test 8: Display summary
  logger.section("Chainspec Configuration Summary");
  logChainspecInfo();

  // Final success message
  logger.header("✅ All chainspec tests passed!");
  logger.info(`Output file: ${chainspecPath}`);
} catch (error) {
  logger.error(
    `❌ Test failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}
