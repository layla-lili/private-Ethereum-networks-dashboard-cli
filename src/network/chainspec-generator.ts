/**
 * Chainspec Generator for Nethermind
 * Converts our genesis.json format to Nethermind's chainspec.json format
 *
 * Nethermind prefers chainspec.json over genesis.json
 * This ensures consistent configuration across both Geth and Nethermind
 */

import { generateGenesisConfig } from "./genesis-generator";
import { NETWORK_NODES } from "./network-config";
import { writeGenesisFile, getConfigPath } from "../utils/file-utils";
import { logger } from "../utils/logger";

/**
 * Chainspec configuration interface (simplified)
 */
interface ChainspecConfig {
  name: string;
  dataDir: string;
  engine: {
    Clique?: {
      params: {
        period: number;
        epoch: number;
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
    maximumExtraDataSize: string;
    // Nethermind uses "Transition" suffix with hex block numbers, not "Block" suffix
    homesteadTransition: string;
    eip150Transition: string;
    eip155Transition: string;
    eip158Transition: string;
    byzantiumTransition: string;
    constantinopleTransition: string;
    petersburgTransition: string;
    istanbulTransition: string;
    berlinTransition: string;
    eip1559Transition: string;
    daoHardforkTransition: string;
  };
  accounts: Record<string, { balance: string; nonce: string }>;
}

/**
 * Generate Nethermind chainspec from our genesis configuration
 */
export function generateChainspec(genesisInput?: any): ChainspecConfig {
  const genesis = genesisInput ?? generateGenesisConfig();

  /**
   * Chainspec structure for Nethermind + Clique
   * Nethermind requires PascalCase engine key "Clique" and params nested under "params".
   * Validators are encoded in genesis extraData — no separate list needed here.
   */
  const chainspec: ChainspecConfig = {
    name: "benchy",
    dataDir: "benchy", // Nethermind node directory name

    // Engine configuration for Clique consensus (Nethermind PascalCase format)
    engine: {
      Clique: {
        params: {
          period: 2, // Seconds between blocks
          epoch: 30000, // How often to recalculate signers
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
      // Clique blocks include 32-byte vanity + 65-byte signature = 97 bytes (0x61).
      maximumExtraDataSize: "0x61",

      // Nethermind requires "Transition" suffix with hex block numbers (not Geth's "Block" suffix)
      // This ensures hardfork activation (especially London/EIP-1559) matches Geth's genesis
      homesteadTransition: "0x0",
      eip150Transition: "0x0",
      eip155Transition: "0x0",
      eip158Transition: "0x0",
      byzantiumTransition: "0x0",
      constantinopleTransition: "0x0",
      petersburgTransition: "0x0",
      istanbulTransition: "0x0",
      berlinTransition: "0x0",
      eip1559Transition: "0x0", // Critical: activates EIP-1559 baseFeePerGas in genesis header
      // Disable DAO hardfork logic for this private Clique network.
      // Without this, Nethermind may reject Clique block extraData (>32 bytes).
      daoHardforkTransition: "0x7fffffffffffffff",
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
  logger.info(`Period: ${chainspec.engine.Clique?.params.period} seconds`);
  logger.info(`Epoch: ${chainspec.engine.Clique?.params.epoch} blocks`);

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
