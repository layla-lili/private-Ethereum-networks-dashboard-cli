import { logger } from "../../utils/logger";
import { Scenario0 } from "../../scenarios/scenario-0";
import { Scenario1 } from "../../scenarios/scenario-1";
import { Scenario2 } from "../../scenarios/scenario-2";
import { Scenario3 } from "../../scenarios/scenario-3-erc20";
import { Scenario4 } from "../../scenarios/scenario-4-cancel";
import { ethers } from "ethers";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

const SCENARIO_DESCRIPTIONS = {
  0: "Validator Balance Check",
  1: "Network Initialization & Validator Rewards",
  2: "Continuous Transfers (Alice → Bob every 10s)",
  3: "ERC20 Smart Contract Deployment",
  4: "Transaction Cancellation via Nonce Replacement",
};

const RPC = {
  alice: "http://localhost:8001",
  bob: "http://localhost:8002",
  cassandra: "http://localhost:8003",
  driss: "http://localhost:8004",
  elena: "http://localhost:8005",
};

const DOCKER_IP = {
  alice: "alice",
  bob: "bob",
  cassandra: "cassandra",
  driss: "driss",
  elena: "elena",
};

async function getBlockNumber(rpcUrl: string): Promise<number> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  return provider.getBlockNumber();
}

async function getPeerCount(rpcUrl: string): Promise<number> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const result = await provider.send("net_peerCount", []);
  return parseInt(result, 16);
}

async function getEnode(rpcUrl: string): Promise<string> {
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const nodeInfo = await provider.send("admin_nodeInfo", []);
  return nodeInfo.enode;
}

function toDockerEnode(enode: string, dockerIp: string): string {
  return enode.replace(/@[^:]+:30303/, `@${dockerIp}:30303`);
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

  const aliceEnodeDocker = toDockerEnode(aliceEnodeRaw, DOCKER_IP.alice);
  const bobEnodeDocker = toDockerEnode(bobEnodeRaw, DOCKER_IP.bob);

  await Promise.all([
    addPeer(RPC.alice, bobEnodeDocker),
    addPeer(RPC.bob, aliceEnodeDocker),
  ]);

  await Promise.all([startMining(RPC.alice), startMining(RPC.bob)]);
}

async function restartValidators(): Promise<void> {
  await execAsync("docker restart benchy-alice benchy-bob", {
    cwd: process.cwd(),
    timeout: 120000,
  });

  const start = Date.now();
  while (Date.now() - start < 45000) {
    try {
      await Promise.all([getBlockNumber(RPC.alice), getBlockNumber(RPC.bob)]);
      return;
    } catch {
      await sleep(1500);
    }
  }

  throw new Error("Validator RPC endpoints did not recover after restart");
}

async function ensureScenarioNetworkReady(scenarioNum: number): Promise<void> {
  const aliceRpc = RPC.alice;
  const bobRpc = RPC.bob;

  try {
    logger.info("Network preflight: checking validator health...");

    const [aliceBlock, bobBlock, alicePeers] = await Promise.all([
      getBlockNumber(aliceRpc),
      getBlockNumber(bobRpc),
      getPeerCount(aliceRpc),
    ]);

    logger.info(
      `  Alice: block #${aliceBlock}, Bob: block #${bobBlock}, Peers: ${alicePeers}`,
    );

    // Ensure validators are actively mining
    logger.info("Network preflight: ensuring mining is enabled...");
    await Promise.all([startMining(aliceRpc), startMining(bobRpc)]);

    // Wait and check if network recovers naturally
    logger.info(
      "Network preflight: waiting for network to recover naturally (up to 30 seconds)...",
    );

    let recovered = false;
    const naturalRecoveryStart = Date.now();
    while (Date.now() - naturalRecoveryStart < 30000) {
      await sleep(3000);

      const [aliceAfter, bobAfter, peersAfter] = await Promise.all([
        getBlockNumber(aliceRpc),
        getBlockNumber(bobRpc),
        getPeerCount(aliceRpc),
      ]);

      const chainAdvancing = aliceAfter > aliceBlock || bobAfter > bobBlock;

      if (peersAfter > 0 && chainAdvancing) {
        logger.success(
          `✓ Network recovered naturally: peers=${peersAfter}, Alice #${aliceAfter}, Bob #${bobAfter}`,
        );
        recovered = true;
        break;
      }

      const elapsed = Math.round((Date.now() - naturalRecoveryStart) / 1000);
      logger.info(
        `  Still waiting... (${elapsed}s) - Peers: ${peersAfter}, Alice #${aliceAfter}, Bob #${bobAfter}`,
      );
    }

    if (recovered) {
      return;
    }

    // Natural recovery failed, need restart
    logger.warn(
      "Network preflight: natural recovery did not succeed. Performing restart and bootstrap...",
    );

    logger.info(
      "Network preflight: restarting validator containers (Alice, Bob)...",
    );
    await restartValidators();

    logger.info("Network preflight: bootstrapping clique peer connections...");
    await bootstrapCliqueValidators();

    // Wait for peer connections to establish
    logger.info(
      "Network preflight: waiting for peer mesh to establish (up to 20 seconds)...",
    );
    const peerStart = Date.now();
    while (Date.now() - peerStart < 20000) {
      const peers = await getPeerCount(aliceRpc);
      if (peers > 0) {
        logger.info(`  ✓ Peers connected: ${peers}`);
        break;
      }
      await sleep(1000);
    }

    // Wait for block production to resume
    logger.info(
      "Network preflight: waiting for block production to resume (up to 30 seconds)...",
    );
    const blockProductionStart = Date.now();
    const targetBlock = Math.max(aliceBlock, bobBlock, 1);
    while (Date.now() - blockProductionStart < 30000) {
      const latestBlock = await getBlockNumber(aliceRpc);
      if (latestBlock > targetBlock) {
        logger.success(`✓ Block production resumed: Alice #${latestBlock}`);
        return;
      }
      const elapsed = Math.round((Date.now() - blockProductionStart) / 1000);
      logger.info(
        `  Waiting for new blocks (${elapsed}s)... current: #${latestBlock}`,
      );
      await sleep(2000);
    }

    throw new Error(
      "Bootstrap completed but no blocks were produced within 30 seconds",
    );
  } catch (error) {
    throw new Error(
      `Scenario ${scenarioNum} preflight failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function scenarioCommand(number: string, options: any) {
  try {
    const scenarioNum = parseInt(number);

    if (isNaN(scenarioNum) || scenarioNum < 0 || scenarioNum > 4) {
      logger.error("Scenario must be between 0 and 4");
      process.exit(1);
    }

    logger.header(
      `🧪 Scenario ${scenarioNum}: ${SCENARIO_DESCRIPTIONS[scenarioNum as keyof typeof SCENARIO_DESCRIPTIONS]}`,
    );

    // Run scenario based on number
    let scenario: any;

    switch (scenarioNum) {
      case 0:
        // Scenario 0 does not require network preflight
        scenario = new Scenario0();
        break;
      case 1:
        await ensureScenarioNetworkReady(1);
        scenario = new Scenario1();
        break;
      case 2:
        await ensureScenarioNetworkReady(2);
        scenario = new Scenario2();
        break;
      case 3:
        await ensureScenarioNetworkReady(3);
        scenario = new Scenario3();
        break;
      case 4:
        await ensureScenarioNetworkReady(4);
        scenario = new Scenario4();
        break;
      default:
        logger.error("Invalid scenario number");
        process.exit(1);
    }

    // Run scenario
    const result = await scenario.run();

    // Display result summary
    logger.newline();
    if (result.success) {
      logger.success(`✓ Scenario ${scenarioNum} PASSED`);
    } else {
      logger.error(`✗ Scenario ${scenarioNum} FAILED`);
      if (result.errors && result.errors.length > 0) {
        result.errors.forEach((err: string) => logger.error(`  - ${err}`));
      }

      // Single-run mode should signal failure to shell scripts/CI.
      if (!options.update) {
        process.exit(1);
      }
    }

    logger.info(`Duration: ${result.duration.toFixed(1)} seconds`);

    // If continuous mode requested
    if (options.update) {
      const interval = parseInt(options.update);
      logger.info(`\nRunning every ${interval} seconds (press Ctrl+C to stop)`);
      logger.newline();

      let count = 1;
      setInterval(async (): Promise<void> => {
        logger.info(`[${new Date().toLocaleTimeString()}] Run #${count}`);
        const nextResult = await scenario.run();
        logger.info(
          `  Result: ${nextResult.success ? "✓ PASSED" : "✗ FAILED"} (${nextResult.duration.toFixed(1)}s)`,
        );
        count++;
        logger.newline();
      }, interval * 1000);
    }
  } catch (error) {
    logger.error(`Failed to run scenario: ${error}`);
    process.exit(1);
  }
}
