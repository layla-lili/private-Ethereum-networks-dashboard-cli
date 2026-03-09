#!/usr/bin/env node

/**
 * Fixed Clique Peer Connection Script
 *
 * The key to preventing forks in Clique:
 * 1. Start ONLY ONE validator initially (Alice)
 * 2. Let Alice mine 5-10 blocks alone
 * 3. THEN connect Bob and start his mining
 * 4. Bob will sync to Alice's chain (no fork!)
 */

const ethers = require("ethers");

const NODES = {
  alice: {
    rpc: "http://localhost:8001",
    address: "0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A",
  },
  bob: {
    rpc: "http://localhost:8002",
    address: "0x1563915e194D8CfBA1943570603F7606A3115508",
  },
  cassandra: {
    rpc: "http://localhost:8003",
    address: "0x5CbDd86a2FA8Dc4bDdd8a8f69dBa48572EeC07FB",
  },
  driss: {
    rpc: "http://localhost:8004",
  },
  elena: {
    rpc: "http://localhost:8005",
  },
};

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getBlockNumber(rpc) {
  try {
    const provider = new ethers.JsonRpcProvider(rpc);
    return await provider.getBlockNumber();
  } catch (e) {
    return 0;
  }
}

async function getEnode(rpcUrl) {
  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const nodeInfo = await provider.send("admin_nodeInfo", []);
    return nodeInfo.enode;
  } catch (e) {
    console.error(`Failed to get enode from ${rpcUrl}:`, e.message);
    return null;
  }
}

async function addPeer(rpcUrl, enode) {
  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    await provider.send("admin_addPeer", [enode]);
    console.log(`  ✓ Added peer connection`);
    return true;
  } catch (e) {
    console.error(`  ✗ Failed to add peer:`, e.message);
    return false;
  }
}

async function getPeerCount(rpc) {
  try {
    const provider = new ethers.JsonRpcProvider(rpc);
    const peerCount = await provider.send("net_peerCount", []);
    return parseInt(peerCount, 16);
  } catch (e) {
    return 0;
  }
}

async function startMining(rpc, nodeName) {
  try {
    const provider = new ethers.JsonRpcProvider(rpc);
    await provider.send("miner_start", []);
    console.log(`✓ Started mining on ${nodeName}`);
    return true;
  } catch (e) {
    console.log(`  (Mining auto-started or error: ${e.message})`);
    return false;
  }
}

async function stopMining(rpc, nodeName) {
  try {
    const provider = new ethers.JsonRpcProvider(rpc);
    await provider.send("miner_stop", []);
    console.log(`✓ Stopped mining on ${nodeName}`);
    return true;
  } catch (e) {
    return false;
  }
}

async function main() {
  console.log("🔗 Clique Network Setup (Fork Prevention)\n");
  console.log("=".repeat(60));

  // CRITICAL STEP 0: Stop ALL mining first
  console.log("\n📛 Step 0: Stopping all mining to prevent early forks...");
  await stopMining(NODES.alice.rpc, "Alice");
  await stopMining(NODES.bob.rpc, "Bob");
  await stopMining(NODES.cassandra.rpc, "Cassandra");
  console.log("   All validators paused ✅\n");

  await sleep(2000);

  // STEP 1: Get all enodes
  console.log("📡 Step 1: Getting node enodes...");
  const enodes = {};

  for (const [name, node] of Object.entries(NODES)) {
    const enode = await getEnode(node.rpc);
    if (enode) {
      enodes[name] = enode;
      console.log(`  ✓ ${name.padEnd(10)}: ${enode.substring(0, 50)}...`);
    } else {
      console.log(`  ✗ ${name.padEnd(10)}: Failed to get enode`);
    }
  }

  console.log();

  // STEP 2: Connect all nodes to Alice (the bootstrap node)
  console.log("🔗 Step 2: Connecting all nodes to Alice...");

  if (enodes.alice) {
    // Bob connects to Alice
    if (enodes.bob) {
      console.log("  • Connecting Bob → Alice");
      await addPeer(NODES.bob.rpc, enodes.alice);
    }

    // Cassandra connects to Alice
    if (enodes.cassandra) {
      console.log("  • Connecting Cassandra → Alice");
      await addPeer(NODES.cassandra.rpc, enodes.alice);
    }

    // Driss connects to Alice
    console.log("  • Connecting Driss → Alice");
    await addPeer(NODES.driss.rpc, enodes.alice);

    // Elena connects to Alice
    console.log("  • Connecting Elena → Alice");
    await addPeer(NODES.elena.rpc, enodes.alice);
  }

  console.log();

  // Also connect validators to each other for redundancy
  console.log("🔗 Step 3: Creating validator mesh network...");

  // Alice ↔ Bob
  if (enodes.alice && enodes.bob) {
    console.log("  • Alice ↔ Bob");
    await addPeer(NODES.alice.rpc, enodes.bob);
  }

  // Bob ↔ Cassandra
  if (enodes.bob && enodes.cassandra) {
    console.log("  • Bob ↔ Cassandra");
    await addPeer(NODES.bob.rpc, enodes.cassandra);
  }

  // Alice ↔ Cassandra
  if (enodes.alice && enodes.cassandra) {
    console.log("  • Alice ↔ Cassandra");
    await addPeer(NODES.alice.rpc, enodes.cassandra);
  }

  console.log();

  // Wait for connections to establish
  console.log("⏳ Waiting 5 seconds for peer connections...");
  await sleep(5000);

  // Verify peer counts
  console.log("\n📊 Peer counts:");
  for (const [name, node] of Object.entries(NODES)) {
    const peers = await getPeerCount(node.rpc);
    console.log(`  • ${name.padEnd(10)}: ${peers} peer(s)`);
  }

  console.log();

  // CRITICAL: Sequential mining startup to prevent fork
  console.log("⚡ Step 4: Starting validators SEQUENTIALLY...\n");

  // Start Alice FIRST
  console.log("1️⃣  Starting Alice (will become chain leader)...");
  await startMining(NODES.alice.rpc, "Alice");

  // Wait for Alice to mine several blocks (establish the canonical chain)
  console.log("   ⏳ Waiting 15 seconds for Alice to seal blocks 1-7...");
  await sleep(15000);

  const aliceBlocks = await getBlockNumber(NODES.alice.rpc);
  console.log(`   ✓ Alice at block ${aliceBlocks}\n`);

  // Start Bob SECOND (will sync to Alice's chain)
  console.log("2️⃣  Starting Bob (will sync to Alice's chain)...");
  await startMining(NODES.bob.rpc, "Bob");

  console.log("   ⏳ Waiting 10 seconds for Bob to sync...");
  await sleep(10000);

  const bobBlocks = await getBlockNumber(NODES.bob.rpc);
  console.log(`   ✓ Bob at block ${bobBlocks}\n`);

  // Start Cassandra THIRD (Nethermind)
  console.log("3️⃣  Starting Cassandra (Nethermind)...");
  await startMining(NODES.cassandra.rpc, "Cassandra");

  console.log("   ⏳ Waiting 5 seconds for network stabilization...");
  await sleep(5000);

  const cassandraBlocks = await getBlockNumber(NODES.cassandra.rpc);
  console.log(`   ✓ Cassandra at block ${cassandraBlocks}\n`);

  // VERIFICATION
  console.log("=".repeat(60));
  console.log("\n🔍 FORK VERIFICATION\n");

  const blocks = {
    alice: await getBlockNumber(NODES.alice.rpc),
    bob: await getBlockNumber(NODES.bob.rpc),
    cassandra: await getBlockNumber(NODES.cassandra.rpc),
    driss: await getBlockNumber(NODES.driss.rpc),
    elena: await getBlockNumber(NODES.elena.rpc),
  };

  console.log("Current block heights:");
  for (const [name, height] of Object.entries(blocks)) {
    console.log(`  • ${name.padEnd(10)}: Block ${height}`);
  }

  console.log();

  // Check if all are within 1-2 blocks of each other (acceptable)
  const blockNumbers = Object.values(blocks);
  const maxBlock = Math.max(...blockNumbers);
  const minBlock = Math.min(...blockNumbers);
  const diff = maxBlock - minBlock;

  if (diff <= 2) {
    console.log("✅ SUCCESS: No fork detected!");
    console.log(`   All nodes within ${diff} blocks of each other`);
    console.log("   Network is healthy and producing blocks\n");
  } else {
    console.log("⚠️  WARNING: Possible fork detected!");
    console.log(`   Block difference: ${diff} blocks`);
    console.log("   Some nodes may be on different chains\n");
  }

  // Get block hashes to confirm
  console.log("🔍 Verifying Block 1 hash consistency...");
  const provider1 = new ethers.JsonRpcProvider(NODES.alice.rpc);
  const provider2 = new ethers.JsonRpcProvider(NODES.bob.rpc);

  const block1Alice = await provider1.send("eth_getBlockByNumber", [
    "0x1",
    false,
  ]);
  const block1Bob = await provider2.send("eth_getBlockByNumber", [
    "0x1",
    false,
  ]);

  if (block1Alice && block1Bob) {
    const hashMatch = block1Alice.hash === block1Bob.hash;
    console.log(`  Alice Block 1: ${block1Alice.hash}`);
    console.log(`  Bob Block 1:   ${block1Bob.hash}`);
    console.log(
      `  ${hashMatch ? "✅ Hashes match - same chain!" : "❌ Different hashes - FORK!"}\n`,
    );
  }

  console.log("=".repeat(60));
  console.log("\n✨ Network setup complete!\n");
  console.log("Ready for benchy scenario tests!\n");
}

main().catch(console.error);
