/**
 * Chainspec Generator for Nethermind
 * Converts our genesis.json format to Nethermind's chainspec.json format
 *
 * Nethermind prefers chainspec.json over genesis.json
 * This ensures consistent configuration across both Geth and Nethermind
 */

import { generateGenesisConfig } from "./genesis-generator";
import { NETWORK_NODES, getValidators } from "./network-config";
import { writeGenesisFile, getConfigPath } from "../utils/file-utils";
import { logger } from "../utils/logger";

/**
 * Chainspec configuration interface (simplified)
 */
interface ChainspecConfig {
  name: string;
  dataDir: string;
  engine: {
    clique?: {
      epoch: number;
      period: number;
      validators?: {
        safeContract?: null;
        list: string[];
      };
    };
  };
  genesis: {
    nonce: string;
    timestamp: string;
    difficulty: string;
    gasLimit: string;
    extraData: string;
    mixHash: string;
    coinbase: string;
  };
  params: {
    accountStartNonce: string;
    chainId: number;
    networkId: number;
    eip150Block: number;
    eip155Block: number;
    eip158Block: number;
    homesteadBlock: number;
    byzantiumBlock: number;
    constantinopleBlock: number;
    petersburgBlock: number;
    istanbulBlock: number;
    berlinBlock: number;
    londonBlock: number;
  };
  accounts: Record<string, { balance: string; nonce: string }>;
}

/**
 * Generate Nethermind chainspec from our genesis configuration
 */
export function generateChainspec(): ChainspecConfig {
  const genesis = generateGenesisConfig();
  const validators = getValidators();

  // Convert validator addresses from hex string to "0x" prefixed format
  const validatorList = validators.map((v) => `0x${v.address}`);

  /**
   * Chainspec structure for Nethermind + Clique
   */
  const chainspec: ChainspecConfig = {
    name: "benchy",
    dataDir: "benchy", // Nethermind node directory name

    // Engine configuration for clique consensus
    engine: {
      clique: {
        epoch: 30000, // How often to recalculate signers
        period: 2, // Seconds between blocks
        validators: {
          safeContract: null, // No contract-based validators
          list: validatorList, // Initial signer list
        },
      },
    },

    // Genesis block configuration
    genesis: {
      nonce: genesis.nonce, // "0x0"
      timestamp: genesis.timestamp, // Hex timestamp
      difficulty: genesis.difficulty, // "0x1" (ignored in PoA)
      gasLimit: genesis.gasLimit, // "0x1c9c380" (30M)
      extraData: genesis.extradata, // Clique extradata with signers
      mixHash: genesis.mixhash, // "0x000...000"
      coinbase: "0x0000000000000000000000000000000000000000", // Ignored in clique
    },

    // Network and protocol parameters
    params: {
      accountStartNonce: "0x0",
      chainId: 31337, // Must match genesis
      networkId: 31337, // Must match genesis

      // EIP activation blocks (all at 0 = active from start)
      eip150Block: 0, // Gas cost changes
      eip155Block: 0, // Replay protection
      eip158Block: 0, // State clearing
      homesteadBlock: 0, // Homestead rules
      byzantiumBlock: 0,
      constantinopleBlock: 0,
      petersburgBlock: 0,
      istanbulBlock: 0,
      berlinBlock: 0,
      londonBlock: 0,
    },

    // Account allocations (same as genesis)
    accounts: convertAccounts(genesis.alloc),
  };

  return chainspec;
}

/**
 * Convert genesis alloc format to chainspec format
 * Genesis: { "address": { "balance": "0x..." } }
 * Chainspec: { "0xaddress": { "balance": "0x...", "nonce": "0x0" } }
 */
function convertAccounts(
  genesisAlloc: Record<string, { balance: string }>,
): Record<string, { balance: string; nonce: string }> {
  const accounts: Record<string, { balance: string; nonce: string }> = {};

  for (const [address, data] of Object.entries(genesisAlloc)) {
    // Add 0x prefix if not present
    const addressWithPrefix = address.startsWith("0x")
      ? address
      : `0x${address}`;
    accounts[addressWithPrefix] = {
      balance: data.balance,
      nonce: "0x0", // All accounts start with nonce 0
    };
  }

  return accounts;
}

/**
 * Get chainspec as JSON string
 */
export function getChainspecJSON(): string {
  const chainspec = generateChainspec();
  return JSON.stringify(chainspec, null, 2);
}

/**
 * Save chainspec.json to disk
 */
export function saveChainspec(): void {
  const chainspecPath = getConfigPath("chainspec.json");
  const chainspecJson = getChainspecJSON();
  writeGenesisFile(chainspecJson, chainspecPath);
  logger.success(`Chainspec written to ${chainspecPath}`);
}

/**
 * Log chainspec information
 */
export function logChainspecInfo(): void {
  logger.section("Chainspec Configuration (Nethermind)");
  const chainspec = generateChainspec();

  logger.info(`Name: ${chainspec.name}`);
  logger.info(`Chain ID: ${chainspec.params.chainId}`);
  logger.info(`Network ID: ${chainspec.params.networkId}`);

  logger.section("Clique Consensus");
  logger.info(`Period: ${chainspec.engine.clique?.period} seconds`);
  logger.info(`Epoch: ${chainspec.engine.clique?.epoch} blocks`);
  logger.info(
    `Validators: ${chainspec.engine.clique?.validators?.list.length}`,
  );
  chainspec.engine.clique?.validators?.list.forEach((addr) => {
    logger.info(`  • ${addr}`);
  });

  logger.section("Genesis Block");
  logger.info(`Timestamp: ${chainspec.genesis.timestamp}`);
  logger.info(`Gas Limit: ${chainspec.genesis.gasLimit}`);
  logger.info(`Difficulty: ${chainspec.genesis.difficulty}`);
  logger.info(
    `Extradata length: ${chainspec.genesis.extraData.length} characters`,
  );

  logger.section("Accounts");
  const accountCount = Object.keys(chainspec.accounts).length;
  const totalBalance = Object.values(chainspec.accounts).reduce((sum, acc) => {
    return sum + BigInt(acc.balance);
  }, BigInt(0));

  logger.info(`Total accounts: ${accountCount}`);
  logger.info(`Total balance: ${totalBalance.toString()} wei`);
  logger.info(
    `Per account: ${chainspec.accounts[Object.keys(chainspec.accounts)[0]]?.balance}`,
  );
}
