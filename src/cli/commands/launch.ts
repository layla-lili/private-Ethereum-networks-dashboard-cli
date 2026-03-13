import { logger } from "../../utils/logger";
import { generateGenesisConfig } from "../../network/genesis-generator";
import { generateChainspec } from "../../network/chainspec-generator";
import { getConfigPath, writeGenesisFile } from "../../utils/file-utils";
import {
  startNetwork,
  waitForNetworkHealth,
  waitForNetworkConvergence,
  displayNetworkStatus,
} from "../../network/docker-orchestrator";
import { ethers } from "ethers";
import path from "path";
import fs from "fs";

const RPCS: Record<string, string> = {
  alice: "http://localhost:8001",
  bob: "http://localhost:8002",
  cassandra: "http://localhost:8003",
  driss: "http://localhost:8004",
  elena: "http://localhost:8005",
};

const DOCKER_HOST: Record<string, string> = {
  alice: "alice",
  bob: "bob",
  cassandra: "cassandra",
  driss: "driss",
  elena: "elena",
};

const VALIDATORS = ["alice", "bob", "cassandra"];
const GETH_VALIDATORS = ["alice", "bob"];
const NON_VALIDATORS = ["driss", "elena"];
const GETH_NODES = ["alice", "bob", "driss", "elena"];

async function getEnode(nodeName: string, rpcUrl: string): Promise<string> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);

  // Nethermind commonly exposes net_localEnode while Admin namespace may be disabled.
  if (nodeName === "cassandra") {
    const enode = await provider.send("net_localEnode", []);
    if (!enode || typeof enode !== "string") {
      throw new Error(`Could not resolve enode for ${rpcUrl}`);
    }
    return enode;
  }

  try {
    const nodeInfo = await provider.send("admin_nodeInfo", []);
    if (nodeInfo?.enode) {
      return nodeInfo.enode;
    }
  } catch {
    // Fall through to net_localEnode for clients that don't expose admin_nodeInfo.
  }

  const enode = await provider.send("net_localEnode", []);
  if (!enode || typeof enode !== "string") {
    throw new Error(`Could not resolve enode for ${rpcUrl}`);
  }

  return enode;
}

function toDockerEnode(enode: string, dockerHost: string): string {
  return enode.replace(/@[^:]+:30303/, `@${dockerHost}:30303`);
}

async function addPeer(
  nodeName: string,
  rpcUrl: string,
  enode: string,
): Promise<void> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);

  // Both Geth (admin_addPeer) and Nethermind (admin_addPeer with Admin module enabled)
  // use admin_addPeer.
  if (nodeName === "cassandra") {
    await provider.send("admin_addPeer", [enode]);
    return;
  }

  await provider.send("admin_addPeer", [enode]);
}

async function startMining(rpcUrl: string): Promise<void> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  await provider.send("miner_start", []);
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function bootstrapPeerMesh(): Promise<void> {
  const enodes: Record<string, string> = {};

  for (const [name, rpc] of Object.entries(RPCS)) {
    try {
      const rawEnode = await getEnode(name, rpc);
      enodes[name] = toDockerEnode(rawEnode, DOCKER_HOST[name]);
    } catch (error) {
      logger.warn(
        `Could not fetch enode for ${name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Connect validators in a full triangle and connect non-validators to all validators.
  // Prefer driving peer additions from Geth nodes for compatibility.
  for (const sourceName of GETH_NODES) {
    const sourceRpc = RPCS[sourceName];
    const targets = VALIDATORS.includes(sourceName)
      ? [...VALIDATORS, ...NON_VALIDATORS].filter((n) => n !== sourceName)
      : VALIDATORS;

    for (const target of targets) {
      const targetEnode = enodes[target];
      if (!targetEnode) {
        continue;
      }

      try {
        await addPeer(sourceName, sourceRpc, targetEnode);
      } catch (error) {
        logger.warn(
          `Peer add failed ${sourceName} -> ${target}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }

  // Have Cassandra (Nethermind) reach out to all Geth validators.
  // Now that Admin module is enabled, admin_addPeer works from Cassandra too.
  for (const target of GETH_VALIDATORS) {
    const targetEnode = enodes[target];
    if (!targetEnode) continue;
    try {
      await addPeer("cassandra", RPCS["cassandra"], targetEnode);
    } catch (error) {
      logger.warn(
        `Cassandra peer add -> ${target}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Start mining explicitly on Geth validators only.
  for (const validator of GETH_VALIDATORS) {
    try {
      await startMining(RPCS[validator]);
    } catch (error) {
      logger.warn(
        `Mining start failed on ${validator}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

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
    const chainspec = generateChainspec(genesisConfig);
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
    logger.section("Step 4: Waiting for node RPC health");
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

    // Step 5: Automatically bootstrap peer connections
    logger.section("Step 5: Bootstrapping Full Peer Mesh");
    logger.info("Establishing validator and non-validator peer topology...\n");
    try {
      await bootstrapPeerMesh();
      logger.success("✓ Peer connections established");
    } catch (error) {
      logger.warn(
        `Peer bootstrap encountered an issue (non-fatal): ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // Step 6: Wait for strict convergence
    logger.section("Step 6: Waiting for network convergence");
    logger.info(
      "Requiring peer connectivity and aligned block heights before launch completes...\n",
    );

    const converged = await waitForNetworkConvergence(
      options.timeout ? options.timeout * 1000 : 180000,
    );

    if (!converged) {
      logger.warn(
        "Network did not fully converge within timeout. Displaying latest status for diagnosis...\n",
      );
    }

    // Step 7: Display network status
    logger.section("Step 7: Network Status");
    await displayNetworkStatus();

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
