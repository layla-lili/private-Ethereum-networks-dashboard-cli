/**
 * Genesis.json Generator
 * Creates genesis configuration for private Ethereum network with clique consensus
 */

import { logger } from "../utils/logger";
import { NETWORK_CONFIG, NETWORK_NODES, getValidators } from "./network-config";

interface AllocationEntry {
  balance: string;
}

interface CliqueConfig {
  period: number;
  epoch: number;
}

interface GenesisConfig {
  config: {
    chainId: number;
    homesteadBlock: number;
    eip150Block: number;
    eip155Block: number;
    eip158Block: number;
    byzantiumBlock: number;
    constantinopleBlock: number;
    petersburgBlock: number;
    istanbulBlock: number;
    berlinBlock: number;
    londonBlock: number;
    clique: CliqueConfig;
    terminalTotalDifficulty?: number; // Optional - not needed for pure PoA
  };
  difficulty: string;
  gasLimit: string;
  timestamp: string;
  alloc: Record<string, AllocationEntry>;
  extradata: string;
  nonce: string;
  mixhash: string;
}

/**
 * Generate genesis.json configuration for clique consensus
 *
 * @returns Genesis configuration object
 */
export function generateGenesisConfig(): GenesisConfig {
  // Get validator addresses for clique signer list
  const validators = getValidators();
  const signers = validators.map((v) => v.address.replace(/^0x/, "")); // Remove 0x prefix

  // Create allocation entries for all nodes
  const alloc: Record<string, AllocationEntry> = {};
  for (const node of NETWORK_NODES) {
    alloc[node.address] = {
      balance: NETWORK_CONFIG.initialBalance,
    };
  }

  // Create extradata for clique
  // Format: 0x + 32 bytes of zeros + validator addresses + 65 bytes of signature
  // For genesis block, signature is 65 zero bytes (not signed yet)
  const validatorString = signers.join(""); // Concatenate without 0x
  const extradata = `0x${"0".repeat(64)}${validatorString}${"0".repeat(130)}`; // 32 bytes + validators + 65 bytes signature

  const genesis: GenesisConfig = {
    config: {
      chainId: NETWORK_CONFIG.chainId,
      homesteadBlock: 0,
      eip150Block: 0,
      eip155Block: 0,
      eip158Block: 0,
      byzantiumBlock: 0,
      constantinopleBlock: 0,
      petersburgBlock: 0,
      istanbulBlock: 0,
      berlinBlock: 0,
      londonBlock: 0,
      clique: {
        period: NETWORK_CONFIG.clique.period,
        epoch: NETWORK_CONFIG.clique.epoch,
      },
      // Don't include terminalTotalDifficulty for pure PoA networks
      // Setting any value causes Geth to transition to PoS/Beacon mode
    },
    difficulty: NETWORK_CONFIG.difficulty,
    gasLimit: NETWORK_CONFIG.gasLimit,
    timestamp: `0x${NETWORK_CONFIG.timestamp.toString(16)}`,
    alloc,
    extradata,
    nonce: "0x0",
    mixhash: "0x" + "0".repeat(64),
  };

  return genesis;
}

/**
 * Log genesis configuration for debugging
 */
export function logGenesisInfo(): void {
  logger.section("Genesis Configuration");
  logger.info(`Chain ID: ${NETWORK_CONFIG.chainId}`);
  logger.info(`Network ID: ${NETWORK_CONFIG.networkId}`);
  logger.info(`Consensus: Clique`);
  logger.info(`Block period: ${NETWORK_CONFIG.clique.period} seconds`);
  logger.info(`Epoch length: ${NETWORK_CONFIG.clique.epoch} blocks`);
  logger.info(
    `Gas limit: ${NETWORK_CONFIG.gasLimit} (${parseInt(NETWORK_CONFIG.gasLimit, 16) / 1000000} million)`,
  );
  logger.info(`Initial balance per account: ${NETWORK_CONFIG.initialBalance}`);

  logger.section("Validator Nodes");
  const validators = getValidators();
  validators.forEach((validator) => {
    logger.info(`  • ${validator.name} (${validator.client})`);
  });

  logger.section("All Nodes");
  NETWORK_NODES.forEach((node) => {
    const type = node.isValidator ? "Validator" : "Non-validator";
    logger.info(`  • ${node.name.padEnd(10)} (${type}, RPC: ${node.rpcPort})`);
  });
}

/**
 * Validate genesis configuration
 * Checks for common misconfiguration issues
 */
export function validateGenesisConfig(): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Check we have at least 1 validator
  const validators = getValidators();
  if (validators.length === 0) {
    errors.push("No validator nodes configured");
  }

  // Check all addresses are unique
  const addresses = new Set();
  NETWORK_NODES.forEach((node) => {
    if (addresses.has(node.address)) {
      errors.push(`Duplicate address: ${node.address}`);
    }
    addresses.add(node.address);
  });

  // Check all RPC ports are unique
  const ports = new Set();
  NETWORK_NODES.forEach((node) => {
    if (ports.has(node.rpcPort)) {
      errors.push(`Duplicate RPC port: ${node.rpcPort}`);
    }
    ports.add(node.rpcPort);
  });

  // Check all P2P ports are unique
  const p2pPorts = new Set();
  NETWORK_NODES.forEach((node) => {
    if (p2pPorts.has(node.p2pPort)) {
      errors.push(`Duplicate P2P port: ${node.p2pPort}`);
    }
    p2pPorts.add(node.p2pPort);
  });

  // Check clique config
  if (NETWORK_CONFIG.clique.period <= 0) {
    errors.push("Clique block period must be > 0");
  }
  if (NETWORK_CONFIG.clique.epoch <= 0) {
    errors.push("Clique epoch must be > 0");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Get genesis configuration as JSON string
 */
export function getGenesisJSON(): string {
  const genesis = generateGenesisConfig();
  return JSON.stringify(genesis, null, 2);
}
