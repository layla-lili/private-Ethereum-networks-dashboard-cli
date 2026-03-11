import { logger } from "../../utils/logger";
import { generateGenesisConfig } from "../../network/genesis-generator";
import { generateChainspec } from "../../network/chainspec-generator";
import { getConfigPath, writeGenesisFile } from "../../utils/file-utils";
import {
  startNetwork,
  waitForNetworkHealth,
  displayNetworkStatus,
} from "../../network/docker-orchestrator";
import { ethers } from "ethers";
import path from "path";
import fs from "fs";

const RPC = {
  alice: "http://localhost:8001",
  bob: "http://localhost:8002",
};

const DOCKER_HOST = {
  alice: "alice",
  bob: "bob",
};

async function getEnode(rpcUrl: string): Promise<string> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const nodeInfo = await provider.send("admin_nodeInfo", []);
  return nodeInfo.enode;
}

function toDockerEnode(enode: string, dockerHost: string): string {
  return enode.replace(/@[^:]+:30303/, `@${dockerHost}:30303`);
}

async function addPeer(rpcUrl: string, enode: string): Promise<void> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  await provider.send("admin_addPeer", [enode]);
}

async function startMining(rpcUrl: string): Promise<void> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  await provider.send("miner_start", []);
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function bootstrapCliqueValidators(): Promise<void> {
  const [aliceEnodeRaw, bobEnodeRaw] = await Promise.all([
    getEnode(RPC.alice),
    getEnode(RPC.bob),
  ]);

  const aliceEnodeDocker = toDockerEnode(aliceEnodeRaw, DOCKER_HOST.alice);
  const bobEnodeDocker = toDockerEnode(bobEnodeRaw, DOCKER_HOST.bob);

  await Promise.all([
    addPeer(RPC.alice, bobEnodeDocker),
    addPeer(RPC.bob, aliceEnodeDocker),
  ]);

  await Promise.all([startMining(RPC.alice), startMining(RPC.bob)]);
  await sleep(5000);
}

/**
 * Launch the private Ethereum network
 * Steps:
 * 1. Generate genesis.json (shared configuration for all nodes)
 * 2. Generate chainspec.json (Nethermind-specific format)
 * 3. Start Docker Compose containers
 * 4. Wait for network to become healthy
 * 5. Display network status and node information
 */
export async function launchNetworkCommand(options: any) {
  try {
    logger.header("🚀 Launching Private Ethereum Network");

    // Get project root (where docker-compose.yml is located)
    const projectRoot = process.cwd();
    const configDir = path.join(projectRoot, "config");

    // Ensure config directory exists
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }

    // Step 1: Generate genesis.json
    logger.section("Step 1: Generating genesis.json");
    const genesisConfig = generateGenesisConfig();
    const genesisJson = JSON.stringify(genesisConfig, null, 2);
    const genesisPath = path.join(configDir, "genesis.json");
    writeGenesisFile(genesisJson, genesisPath);
    logger.success(`✓ Genesis configuration created`);
    logger.info(`  • Chain ID: ${genesisConfig.config.chainId}`);
    logger.info(
      `  • Consensus: Clique (Period: ${genesisConfig.config.clique.period}s)`,
    );
    logger.info(`  • Accounts: 5 with 50 ETH each`);
    logger.info(`  • Validators: 3 (Alice, Bob, Cassandra)`);

    // Step 2: Generate chainspec.json
    logger.section("Step 2: Generating chainspec.json");
    const chainspec = generateChainspec();
    const chainspecJson = JSON.stringify(chainspec, null, 2);
    const chainspecPath = path.join(configDir, "chainspec.json");
    writeGenesisFile(chainspecJson, chainspecPath);
    logger.success(`✓ Chainspec configuration created (Nethermind format)`);

    // Step 3: Start Docker Compose
    logger.section("Step 3: Starting Docker Compose");
    logger.info("First run will download Docker images (~700MB total).");
    logger.info(
      "This may take 3-10 minutes depending on your internet connection...\n",
    );
    await startNetwork(projectRoot);

    // Step 4: Wait for network health
    logger.section("Step 4: Waiting for network to be healthy");
    logger.info("Waiting for peer discovery and block synchronization...");
    logger.info("This may take 30-120 seconds...\n");

    const maxWaitTime = options.timeout ? options.timeout * 1000 : 120000;
    const isHealthy = await waitForNetworkHealth(maxWaitTime);

    if (!isHealthy) {
      logger.warn("Network did not become fully healthy within timeout period");
      logger.info(
        "Some nodes may still be syncing. Displaying current status...\n",
      );
    }

    // Step 5: Display network status
    logger.section("Step 5: Network Status");
    await displayNetworkStatus();

    // Step 6: Automatically bootstrap peer connections
    logger.section("Step 6: Bootstrapping Peer Connections");
    logger.info("Establishing peer mesh for consensus...\n");
    try {
      await bootstrapCliqueValidators();
      logger.success("✓ Peer connections established");
    } catch (error) {
      logger.warn(
        `Peer bootstrap encountered an issue (non-fatal): ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // Final success message
    logger.header("✨ Network Launch Complete!");
    logger.info("Network is ready for testing and benchmarking");
    logger.info("");
    logger.info("RPC Endpoints:");
    logger.info("  • Alice (Validator):     http://localhost:8001");
    logger.info("  • Bob (Validator):       http://localhost:8002");
    logger.info("  • Cassandra (Validator): http://localhost:8003");
    logger.info("  • Driss (Non-validator): http://localhost:8004");
    logger.info("  • Elena (Non-validator): http://localhost:8005");
    logger.info("");
    logger.info("Commands:");
    logger.info("  • benchy stop          - Stop the network");
    logger.info("  • benchy infos         - Get network information");
    logger.info("  • benchy logs <node>   - View node logs");
  } catch (error) {
    logger.error(
      `Failed to launch network: ${error instanceof Error ? error.message : String(error)}`,
    );
    if (error instanceof Error && error.stack) {
      logger.info(`Stack: ${error.stack}`);
    }
    process.exit(1);
  }
}
