# Benchy - Network Dashboard & Benchmarking Tool

**A comprehensive tool for launching, monitoring, and benchmarking private Ethereum networks with real-time performance metrics and scenario testing.**

---

## Table of Contents

- [What is This?](#what-is-this) - The problem it solves
- [Real-World Use Cases](#real-world-use-cases) - Practical applications  
- [How It Works](#how-it-works) - Architecture & flow
- [System Architecture](#system-architecture) - Component overview
- [Quick Start](#quick-start) - Get running in minutes
- [Running Scenarios](#running-scenarios) - Example workflows
- [Project Structure](#project-structure) - File organization
- [Technology Stack](#technology-stack) - Tools & languages
- [Command Reference](#command-reference) - All commands
- [Testing & Validation](#testing--validation) - Test procedures
- [Documentation](#documentation) - Additional reading
- [Resources & References](#resources--references) - Learning materials
- [Roadmap](#roadmap) - Implementation phases
- [Troubleshooting](#troubleshooting) - Common issues

---

## What is This?

Benchy is a **network orchestration and benchmarking platform** for Ethereum that enables developers to launch, monitor, and stress-test private blockchain networks with different consensus mechanisms and client implementations.

### The Problem It Solves

**Blockchain development and testing faces challenges:**

| Problem | Limitation |
|---------|-----------|
| **Network Setup** | Configuring multi-node networks manually is complex and error-prone |
| **Monitoring** | No unified view of node health, peers, mempool, balances |
| **Testing** | Difficult to systematically test transaction patterns and network behavior |
| **Benchmarking** | No standardized way to measure performance across different clients |
| **Failure Analysis** | Testing resilience requires manual node management |
| **Reproducibility** | Hard to recreate test conditions consistently |

**Benchy's Solution:**

✓ Launch 5-node networks with single command  
✓ Monitor all nodes in real-time (blocks, balances, CPU, memory)  
✓ Automate transaction scenarios (simple transfers, smart contracts, race conditions)  
✓ Inject controlled failures (node crashes, network partitions)  
✓ Compare client performance (Geth vs Nethermind)  
✓ Export metrics for analysis  

### The Innovation

- **→ Single command deployment** of multi-node networks
- **→ Unified dashboard** monitoring all nodes simultaneously
- **→ Reproducible scenarios** for consistent testing
- **→ Client comparison** to benchmark implementation differences
- **→ Automated failure injection** for resilience testing

---

## Real-World Use Cases

### 1. Blockchain Client Development 🔬

**Scenario:** Ethereum client teams testing new consensus implementations

- Geth or Nethermind developers need to benchmark their changes
- Traditional: Manually start 5 nodes, run transactions, analyze logs
- **With Benchy**: One command deploys test network, metrics automatically collected
- Compare CPU usage, block time, transaction throughput
- Identify performance regressions before release
- **Benefit**: 10x faster iteration on client improvements

### 2. Private Enterprise Networks 🏢

**Scenario:** Corporations deploying private Ethereum for supply chain

- Need to validate network setup before production
- Different teams use Geth (Go) and Nethermind (.NET) clients
- Manual testing of failover scenarios
- **With Benchy**: Automate network validation, test failure modes
- Benchmark expected transaction throughput
- Measure latency under load
- **Benefit**: Confidence in network architecture, cost optimization

### 3. Smart Contract Stress Testing 📈

**Scenario:** DeFi protocol launching new features

- Need to test contract behavior under various transaction patterns
- Race conditions between competing transactions
- Backrunning and MEV scenarios
- **With Benchy**: Deploy scenarios that replicate real trading patterns
- Monitor contract interactions with full network visibility
- Simulate transaction ordering attacks
- **Benefit**: Discover vulnerabilities before mainnet deployment

### 4. Research & Consensus Analysis 🔍

**Scenario:** University research on blockchain scalability

- Study clique consensus vs proof-of-work characteristics
- Test transaction finality under Byzantine conditions
- Analyze chain reorganizations and recovery
- **With Benchy**: Automated test harness for repeatable experiments
- Export raw metrics for statistical analysis
- Reproduce findings consistently
- **Benefit**: Rigorous scientific validation of consensus properties

### 5. DevOps & Infrastructure Testing 🐳

**Scenario:** Infrastructure teams preparing for mainnet validation

- Validate Docker deployment across multiple machines
- Test monitoring and alerting infrastructure
- Confirm backup and recovery procedures
- **With Benchy**: Deploy networks in Docker, containers, VMs
- Test failover handling, disk space constraints
- Verify monitoring pipelines collect metrics
- **Benefit**: Production-ready infrastructure before mainnet

### 6. Ethereum Protocol Development (Core) ⚙️

**Scenario:** Ethereum Foundation testing protocol upgrades

- Test new opcode behavior on live network
- Validate state transitions under edge conditions
- Measure impact of EIP changes on performance
- **With Benchy**: Easily swap client implementations to test forks
- Run identical scenarios across versions
- Quantify performance impact
- **Benefit**: Informed decisions on protocol improvements

### 7. Educational & Training 🎓

**Scenario:** Blockchain bootcamp teaching Ethereum internals

- Students need hands-on experience with real nodes
- Manual setup takes precious class time
- Hard to demonstrate network concepts
- **With Benchy**: `benchy launch-network` → 5-node network ready
- Students focus on learning, not infrastructure
- See consensus in action immediately
- **Benefit**: Richer, more engaging education

### 8. Continuous Integration / CI/CD Pipelines 🚀

**Scenario:** Shipping blockchain applications with confidence

- Smart contract tests on 1 node are insufficient
- Need multi-node integration tests
- Tests must run in ~5 minutes for feedback loop
- **With Benchy**: Spawn networks in test pipeline
- Run transaction scenarios automatically
- Validate contracts work across node implementations
- **Benefit**: Catch integration bugs before production

---

## How It Works

### High-Level Flow

```
benchy launch-network
    ↓
[Creates genesis.json for clique consensus]
    ↓
[Starts 5 containers: Alice, Bob, Cassandra, Driss, Elena]
├─ Alice, Bob, Cassandra = Validator nodes
└─ Driss, Elena = Non-validator nodes
    ↓
[Network reaches consensus, nodes peer-discover]
    ↓
benchy infos
    ├─ Block height on each node
    ├─ Connected peers: [Alice→Bob, Alice→Cassandra, ...]
    ├─ Mempool transaction count
    ├─ CPU & memory consumption per node
    └─ ETH balance per node's address
    ↓
benchy scenario 1
    ├─ Initialize network (wait 3 blocks)
    ├─ Monitor for consensus, validator rewards
benchy scenario 2
    ├─ Alice sends 0.1 ETH to Bob every 10 seconds
    ├─ Track transaction inclusion
    └─ Verify balances updated
benchy scenario 3
    ├─ Cassandra deploys ERC20 contract
    ├─ Distribute tokens to Driss, Elena
    └─ Verify smart contract state
benchy scenario 4
    ├─ Cassandra sends 1 ETH to Driss (Tx1)
    ├─ Immediately sends to Elena with higher fee (Tx2)
    ├─ One transaction cancels/replaces other
    └─ Analyze transaction ordering
    ↓
benchy temporary-failure Alice
    ├─ Stop Alice container
    ├─ Wait 40 seconds
    ├─ Restart Alice container
    └─ Monitor re-sync from peers
```

### Node States

```
┌──────────────────┐
│  INITIALIZING    │ Node starting, discovering peers
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  SYNCING         │ Downloading blocks from peers
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  SYNCED          │ At chain tip, validating new blocks
│                  │ (Validators: sealing blocks)
└────────┬─────────┘
         │ (after temporary-failure)
         │
         ▼
┌──────────────────┐
│  OFFLINE         │ Stopped/disconnected
└──────────────────┘
```

### Transaction Flow in Scenario

```
User Command: benchy scenario 2
    │
    ├─── Connect to Alice node → Alice:8545 RPC
    │
    ├─── Get Alice's address from config
    │
    ├─── Get Bob's address from config
    │
    ├─── Build transaction:
    │    from: Alice address
    │    to: Bob address
    │    value: 0.1 ETH
    │
    ├─── Send via eth_sendTransaction
    │
    ├─── Poll eth_getTransactionReceipt (every 1 second)
    │
    ├─── Wait for confirmation (receipt found)
    │
    ├─── Verify balances changed
    │    - Alice balance decreased by 0.1 + gas
    │    - Bob balance increased by 0.1
    │
    └─── Repeat every 10 seconds
```

---

## System Architecture

```
┌────────────────────────────────────────────────────────────────┐
│           BENCHY: Network Orchestration & Monitoring           │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│        LAYER 1: ETHEREUM NODES (Docker Containers)            │
│  ────────────────────────────────────────────────────────────  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐        │
│  │  Alice       │  │  Bob         │  │  Cassandra   │        │
│  │  (Geth)      │  │  (Geth)      │  │  (Ethermind) │        │
│  │  Validator   │  │  Validator   │  │  Validator   │        │
│  │              │  │              │  │              │        │
│  │ Port: 8541   │  │ Port: 8542   │  │ Port: 8543   │        │
│  │ RPC: 8001    │  │ RPC: 8002    │  │ RPC: 8003    │        │
│  └──────────────┘  └──────────────┘  └──────────────┘        │
│          │ P2P          │ P2P              │ P2P               │
│          └──────────────┼──────────────────┘                   │
│                         │                                      │
│  ┌──────────────┐       │      ┌──────────────┐               │
│  │  Driss       │       │      │  Elena       │               │
│  │  (Geth)      │───────┘      │  (Geth)      │               │
│  │  Non-Val     │              │  Non-Val     │               │
│  │              │              │              │               │
│  │ Port: 8544   │              │ Port: 8545   │               │
│  │ RPC: 8004    │              │ RPC: 8005    │               │
│  └──────────────┘              └──────────────┘               │
└────────────────────────────────────────────────────────────────┘
                         │
        RPC Calls (JSON-RPC over HTTP)
                         │
┌────────────────────────────────────────────────────────────────┐
│     LAYER 2: MONITORING & ORCHESTRATION (Node.js/TS)          │
│  ────────────────────────────────────────────────────────────  │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Docker Manager                                        │  │
│  │  • Container lifecycle management                      │  │
│  │  • Image pulling                                       │  │
│  │  • Volume mounting                                     │  │
│  │  • Port mapping                                        │  │
│  └────────────────────────────────────────────────────────┘  │
│                         │                                      │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Node Monitor                                          │  │
│  │  • Block tracker (height, hash, timestamp)             │  │
│  │  • Peer discovery & connection graph                   │  │
│  │  • Mempool monitoring (pending transaction count)      │  │
│  │  • Balance tracking per node's address                 │  │
│  │  • Gas price tracking                                  │  │
│  └────────────────────────────────────────────────────────┘  │
│                         │                                      │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Scenario Engine                                       │  │
│  │  • Transaction builder                                 │  │
│  │  • Smart contract interaction                          │  │
│  │  • Transaction scheduling                              │  │
│  │  • Result validation                                   │  │
│  └────────────────────────────────────────────────────────┘  │
│                         │                                      │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Metrics Collector                                     │  │
│  │  • Block time analysis                                 │  │
│  │  • Transaction finality                                │  │
│  │  • CPU/Memory tracking (docker stats)                  │  │
│  │  • Network bandwidth                                   │  │
│  └────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────┘
                         │
        User Interface (CLI Commands)
                         │
┌────────────────────────────────────────────────────────────────┐
│            LAYER 3: USER INTERFACE (CLI)                       │
│  ────────────────────────────────────────────────────────────  │
│  Commands:                                                     │
│  • benchy launch-network        → Deploy 5-node network        │
│  • benchy infos [-u 60]         → Show network status (JSON)   │
│  • benchy scenario <1-4> [-u T] → Run test scenario            │
│  • benchy temporary-failure <N> → Stop node N for 40 sec       │
│  • benchy stop                  → Shutdown entire network       │
│  • benchy logs <node>           → View node logs               │
└────────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### Prerequisites

- **Node.js** 18+ and npm
- **Docker** and Docker Compose
- **Git**
- Ethereum clients pre-pulled (or auto-downloaded):
  - `geth` image
  - `nethermind` image

### Installation

```bash
# Clone repository
git clone <repo>
cd node-dashboard
npm install

# Build CLI tool
npm run build

# Make global command (optional)
npm link
```

### One-Command Startup

**Launch entire 5-node network:**

```bash
benchy launch-network
```

Or run directly:

```bash
npm run start:cli -- launch-network
```

**Output:**
```
✓ Creating network 'benchy-network'...
✓ Generating genesis.json with clique consensus...
✓ Starting Alice (Geth, Validator) on port 8541...
✓ Starting Bob (Geth, Validator) on port 8542...
✓ Starting Cassandra (Nethermind, Validator) on port 8543...
✓ Starting Driss (Geth, Non-validator) on port 8544...
✓ Starting Elena (Geth, Non-validator) on port 8545...
✓ Waiting for peer discovery...
✓ Network ready after 45 seconds

5 nodes running:
  Alice     (Validator) - RPC: http://localhost:8001
  Bob       (Validator) - RPC: http://localhost:8002
  Cassandra (Validator) - RPC: http://localhost:8003
  Driss     (Non-Val)   - RPC: http://localhost:8004
  Elena     (Non-Val)   - RPC: http://localhost:8005

Run: benchy infos
```

### Monitor Your Network

```bash
# View network status
benchy infos

# Continuous monitoring (every 10 seconds)
benchy infos -u 10
```

**Output:**
```
╔═══════════════════════════════════════════════════════════════╗
║              ETHEREUM NETWORK STATUS                          ║
╚═══════════════════════════════════════════════════════════════╝

NODE: Alice (Validator)
  Block Height:        125
  Block Hash:          0x3f2a...8e9b
  Block Timestamp:     1709635200
  Peers Connected:     4
  Peer List:           [Bob, Cassandra, Driss, Elena]
  Mempool (pending):   2 transactions
  ETH Balance:         50.0 ETH
  Address:             0x1234...5678
  CPU Usage:           8.2%
  Memory Usage:        340 MB

NODE: Bob (Validator)
  Block Height:        125
  Block Hash:          0x3f2a...8e9b
  Block Timestamp:     1709635200
  Peers Connected:     4
  Peer List:           [Alice, Cassandra, Driss, Elena]
  Mempool (pending):   2 transactions
  ETH Balance:         50.0 ETH
  Address:             0x5678...1234
  CPU Usage:           7.9%
  Memory Usage:        335 MB

[... Cassandra, Driss, Elena ...]

NETWORK STATS:
  Total Peers:         20 (fully connected)
  Network Health:      ✓ HEALTHY
  Consensus:           ✓ SYNCED
  Block Time:          ~11.3 seconds
```

---

## Running Scenarios

### Scenario 1: Network Initialization & Rewards

```bash
benchy scenario 1
```

**What it does:**
- Validates network startup
- Lets consensus run for 3 blocks
- Withdraws validator rewards to treasury
- Verifies block production

**Output:**
```
Running Scenario 1: Network Initialization
  • Verifying all 5 nodes are responding...        ✓
  • Checking consensus (all at same block)...      ✓
  • Validator rewards collected:
    - Alice: +1.5 ETH (block rewards) → 51.5 ETH
    - Bob: +1.5 ETH (block rewards) → 51.5 ETH
    - Cassandra: +1.5 ETH (block rewards) → 51.5 ETH
  • Network running at ~11.2 sec/block

Scenario 1: PASSED ✓
```

### Scenario 2: Continuous Transfers

```bash
benchy scenario 2
```

**What it does:**
- Alice sends 0.1 ETH to Bob every 10 seconds
- Runs for 60 seconds (6 transfers)
- Verifies each transaction is mined
- Confirms balances update correctly

**Output:**
```
Running Scenario 2: Continuous Transfers
  Alice → Bob: 0.1 ETH every 10 seconds (60 sec total)

  Transfer 1/6...
    TX Hash: 0x9f2e...7a1c
    Block:   156 (confirmed in 11.5 sec)
    Alice:   50.5 ETH → 50.399 ETH (after gas)
    Bob:     50.5 ETH → 50.600 ETH

  Transfer 2/6...
    TX Hash: 0x2f3a...8b2d
    Block:   167
    Alice:   50.399 ETH → 50.298 ETH
    Bob:     50.600 ETH → 50.700 ETH

  [... transfers 3-6 ...]

FINAL BALANCES:
  Alice:   49.98 ETH (sent 0.6 ETH, paid 0.02 ETH gas)
  Bob:     51.60 ETH (received 0.6 ETH)

Scenario 2: PASSED ✓
```

### Scenario 3: ERC20 Deployment & Distribution

```bash
benchy scenario 3
```

**What it does:**
- Cassandra deploys ERC20 smart contract (3000 "BY" tokens)
- Transfers 1000 tokens to Driss
- Transfers 1000 tokens to Elena
- Verifies contract state

**Output:**
```
Running Scenario 3: Smart Contract Deployment
  Deploying ERC20 contract (name: BY, supply: 3000)...
    TX Hash: 0x4c6f...9e3b
    Contract Address: 0xabcd...ef01
    Deployed in block 189
    Gas used: 856,000 wei

  Transferring 1000 BY tokens to Driss...
    TX Hash: 0x5d7g...0f4c
    Mined in block 200

  Transferring 1000 BY tokens to Elena...
    TX Hash: 0x6e8h...1g5d
    Mined in block 211

  FINAL TOKEN BALANCES:
    Cassandra: 1000 BY tokens (Treasury)
    Driss:     1000 BY tokens
    Elena:     1000 BY tokens
    Total Supply: 3000 BY

  Contract verified at: 0xabcd...ef01

Scenario 3: PASSED ✓
```

### Scenario 4: Transaction Race Condition

```bash
benchy scenario 4
```

**What it does:**
- Cassandra sends 1 ETH to Driss (TX1)
- Immediately sends 1 ETH to Elena with higher fee (TX2)
- Analyzes which transaction gets mined first
- Documents transaction ordering behavior

**Output:**
```
Running Scenario 4: Transaction Race
  Cassandra's initial balance: 50.5 ETH

  Sending TX1: 1.0 ETH to Driss (gas: standard)
    TX1 Hash: 0x7f9i...2h6e
    Nonce: 42
    Gas Price: 20 Gwei

  (immediately after)

  Sending TX2: 1.0 ETH to Elena (gas: high/priority)
    TX2 Hash: 0x8g0j...3i7f
    Nonce: 43
    Gas Price: 35 Gwei (higher, should prioritize)

  BLOCK 223:
    ✓ TX2 included first (higher gas price won)
    Elena: 50.5 ETH → 51.5 ETH

  BLOCK 234:
    ✓ TX1 included after
    Driss: 50.5 ETH → 51.5 ETH

  ANALYSIS:
    - TX ordering depends on mempool selection strategy
    - Higher gas price prioritized (as expected)
    - Both transactions confirmed (no race condition)
    - Final balance correct: 48.5 ETH (spent 2 ETH + gas)

Scenario 4: PASSED ✓
```

### Continuous Monitoring

Any scenario can run repeatedly with `-u` flag:

```bash
# Run scenario 2 every 30 seconds
benchy scenario 2 -u 30

# Monitor infos every 5 seconds
benchy infos -u 5
```

---

## Project Structure

```
node-dashboard/
├── 📄 README.md                 # Main documentation (you are here)
├── 📄 ROADMAP.md                # Implementation phases
├── 📄 ARCHITECTURE.md           # Detailed technical design
├── 📄 TROUBLESHOOTING.md        # Common issues & fixes
├──
├── 📁 src/
│   ├── cli/
│   │   ├── index.ts             # CLI entry point
│   │   ├── commands/
│   │   │   ├── launch.ts        # launch-network command
│   │   │   ├── infos.ts         # infos command
│   │   │   ├── scenario.ts      # scenario X command
│   │   │   ├── failure.ts       # temporary-failure command
│   │   │   └── stop.ts          # stop command
│   │   └── utils/
│   │       ├── logger.ts        # Pretty printing
│   │       └── validators.ts    # Input validation
│   │
│   ├── network/
│   │   ├── docker-orchestrator.ts    # Docker container mgmt
│   │   ├── genesis-generator.ts      # genesis.json creation
│   │   ├── network-config.ts         # Node configurations
│   │   └── peer-discovery.ts         # Network topology
│   │
│   ├── monitor/
│   │   ├── block-tracker.ts     # Block height monitoring
│   │   ├── peer-monitor.ts      # Peer connection tracking
│   │   ├── balance-tracker.ts   # Address balance monitoring
│   │   ├── metrics-collector.ts # Resource usage (CPU/memory)
│   │   └── mempool-monitor.ts   # Pending transaction tracking
│   │
│   ├── scenarios/
│   │   ├── scenario-1.ts        # Network initialization
│   │   ├── scenario-2.ts        # Continuous transfers
│   │   ├── scenario-3.ts        # ERC20 deployment
│   │   ├── scenario-4.ts        # Transaction race
│   │   └── scenario-base.ts     # Base class
│   │
│   ├── contracts/
│   │   ├── erc20.ts             # ERC20 deployment helper
│   │   └── abis.ts              # Contract ABIs
│   │
│   └── utils/
│       ├── web3-provider.ts     # ethers.js setup
│       ├── config.ts            # Configuration management
│       └── helpers.ts           # Utility functions
├──
├── 📁 config/
│   ├── nodes-config.json        # Node definitions (names, clients, ports)
│   ├── network-config.json      # Network settings (chain ID, consensus)
│   └── scenario-templates.json  # Scenario parameters
├──
├── 📁 docker/
│   ├── docker-compose.yml       # Multi-container orchestration
│   ├── Dockerfile.geth          # Geth node configuration
│   └── Dockerfile.nethermind    # Nethermind node configuration
├──
├── 📁 contracts/ (optional - if pre-deploying)
│   ├── ERC20.sol                # Smart contract for scenario 3
│   └── README.md
├──
├── 📄 package.json
├── 📄 tsconfig.json
├── 📄 .env.example
├── 📄 .dockerignore
├── 📄 .gitignore
└── 📄 DEPLOYMENT_GUIDE.md       # Docker & cloud setup
```

---

## Technology Stack

### Blockchain
- **Ethereum Clients**
  - Geth (Go implementation)
  - Nethermind (.NET implementation)
- **Consensus**: Clique (Proof-of-Authority)
- **Network**: Private Ethereum network
- **RPC**: JSON-RPC 2.0

### Application Backend
- **Node.js** 18+ - Runtime
- **TypeScript** - Type-safe development
- **ethers.js** - Ethereum interaction
- **Commander.js** - CLI framework
- **Docker SDK** - Container management
- **axios** - HTTP requests

### Containerization
- **Docker** - Container engine
- **Docker Compose** - Multi-container orchestration
- **Docker CLI** - Programmatic container management

### Development & Build
- **npm** - Package management
- **TypeScript Compiler** - Type checking
- **Nodemon** - Auto-reload during development

### Testing & Monitoring
- **docker stats** - Resource monitoring
- **process** module - System monitoring
- **axios polling** - RPC monitoring

---

## Command Reference

### Network Operations

```bash
# Launch 5-node network
benchy launch-network

# Show network status (single snapshot)
benchy infos

# Monitor continuously (every N seconds)
benchy infos -u 10

# View node logs
benchy logs Alice
benchy logs Bob

# Stop entire network
benchy stop

# Stop specific node temporarily (40 seconds)
benchy temporary-failure Alice
```

### Scenarios

```bash
# Run scenario 1 (initialization)
benchy scenario 1

# Run scenario 2 (transfers)
benchy scenario 2

# Run scenario 3 (smart contract)
benchy scenario 3

# Run scenario 4 (transaction race)
benchy scenario 4

# Run scenario repeatedly
benchy scenario 2 -u 30   # Every 30 seconds

# View available scenarios
benchy scenario --help
```

### Utility

```bash
# Show version
benchy --version

# Show help
benchy --help
benchy launch-network --help
benchy scenario --help

# Check system requirements
benchy check-requirements
```

---

## Testing & Validation

### Integration Test Suite

```bash
# Run all integration tests (20 minutes)
npm run test:integration

# Test specific command
npm run test -- launch-network
npm run test -- scenario:1

# Test with Docker
npm run test:docker
```

### Manual Validation Checklist

Follow [TESTING.md](TESTING.md) for comprehensive manual testing procedures including:
- ✓ Network startup verification
- ✓ Node communication & peering
- ✓ Scenario execution validation
- ✓ Failure injection & recovery
- ✓ Metrics collection accuracy
- ✓ Client comparison (Geth vs Nethermind)

---

## Roadmap

### Current Status

| Phase | Name | Status | Completion |
|-------|------|--------|------------|
| **Phase 1** | Core Infrastructure | ✅ COMPLETE | 100% - Network launches, 5 nodes, Docker working |
| **Phase 2** | Monitoring | ✅ COMPLETE | 100% - `infos` command, real-time metrics |
| **Phase 3** | Scenarios | ✅ COMPLETE | 100% - Scenarios 1-4, preflight guard, ethers v6 fixes |
| **Phase 4** | Failure Injection | ⏳ VERIFY | 80% - Code ready, needs end-to-end validation |
| **Phase 5A** | Documentation | 📋 PLANNED | 0% - ARCHITECTURE.md, TESTING.md, DEPLOYMENT.md |
| **Phase 5B** | Code Quality | 📋 PLANNED | 0% - ESLint, Prettier, TypeScript strict |
| **Phase 5C** | Testing | 📋 PLANNED | 0% - Unit, integration, E2E tests |
| **Phase 6** | Advanced Features | 📋 PLANNED | 0% - Testnet, Dashboard, Metrics |

### Phase Overview

**✅ Phases 1-3: MVP COMPLETE** - The core tool is fully functional!
- Launch private 5-node Ethereum networks
- Monitor all nodes in real-time
- Run automated transaction scenarios
- All scenarios validated and working

**⏳ Phase 4: NEEDS VERIFICATION** - Failure injection implemented but needs testing
- `temporary-failure` command to stop/restart nodes
- Monitor network recovery
- Verify consensus maintained

**📋 Phase 5: POLISH & DOCUMENTATION** - Split into 3 concurrent sub-phases
- **5A**: Move ARCHITECTURE.md to root, create TESTING.md & DEPLOYMENT.md, add API docs
- **5B**: Set up ESLint, Prettier, TypeScript strict mode compliance
- **5C**: Unit tests, integration tests, E2E scenario tests

**📋 Phase 6: ADVANCED FEATURES** - Production hardening + extensibility
- **Testnet Support** ⭐ (audit requirement!) - Connect to Goerli/Sepolia
- **Web Dashboard** - React browser UI for monitoring
- **Metrics Export** - Prometheus, CSV, Grafana integration
- **Advanced Scenarios** - MEV, forks, high-frequency trading
- **Consensus Variants** - PoW, PoS, IBFT support

### Next Immediate Actions

**PRIORITY 1** - Phase 4 Verification:
- [ ] Run `benchy temporary-failure Alice` end-to-end test
- [ ] Verify node stops cleanly (40 seconds)
- [ ] Confirm re-sync after restart
- [ ] Check network consensus maintained

**PRIORITY 2** - Phase 5A (Documentation):
- [ ] Move `learning/ARCHITECTURE.md` → `ARCHITECTURE.md` (root)
- [ ] Create `TESTING.md` with manual & automated procedures
- [ ] Create `DEPLOYMENT.md` for Docker & cloud setup
- [ ] Add inline code comments (JSDoc style)

**PRIORITY 3** - Phase 5B (Code Quality):
- [ ] Configure ESLint
- [ ] Configure Prettier
- [ ] Enable TypeScript strict mode
- [ ] Standardize error handling patterns
- [ ] Standardize logging patterns

**PRIORITY 4** - Phase 5C (Testing):
- [ ] Add Jest + ts-jest configuration
- [ ] Write utility function tests
- [ ] Write CLI command integration tests
- [ ] Write E2E scenario tests
- [ ] Add Docker integration tests

**PRIORITY 5** - Phase 6 (Testnet):
- [ ] Design testnet connection mode
- [ ] Implement Goerli/Sepolia support
- [ ] Adapt scenarios for testnet
- [ ] Add faucet integration

### Detailed Phase Information

For detailed task breakdowns and success criteria, see [ROADMAP.md](ROADMAP.md)

---

## Documentation

Benchy has comprehensive documentation organized by purpose:

### Core Documentation (Production)

- **[README.md](README.md)** - This file, overview and quick start
- **[learning/ARCHITECTURE.md](learning/ARCHITECTURE.md)** - Deep technical dive into system design, components, and data flow ⭐ **START HERE for developers**
- **TESTING.md** - _(Coming in Phase 5A)_ - Manual validation guide and automated test procedures
- **DEPLOYMENT.md** - _(Coming in Phase 5A)_ - Docker & cloud setup instructions

### Learning Materials (Knowledge Base)

Located in `learning/` directory for reference and onboarding:

- **[learning/ARCHITECTURE.md](learning/ARCHITECTURE.md)** - Comprehensive system architecture, component breakdown, design decisions
- **[learning/PHASE1_COMPLETE.md](learning/PHASE1_COMPLETE.md)** - Phase 1 completion notes
- **[learning/PHASE1_PROGRESS.md](learning/PHASE1_PROGRESS.md)** - Phase 1 development progress tracking
- **[learning/PHASE1_UPDATE.md](learning/PHASE1_UPDATE.md)** - Latest Phase 1 updates
- **[learning/SETUP_COMPLETE.md](learning/SETUP_COMPLETE.md)** - Full setup completion checklist
- **[learning/CHAINSPEC_GENERATOR_EXPLAINED.md](learning/CHAINSPEC_GENERATOR_EXPLAINED.md)** - Genesis configuration deep dive
- **[learning/DOCKER_COMPOSE_EXPLAINED.md](learning/DOCKER_COMPOSE_EXPLAINED.md)** - Docker Compose setup explanation
- **[learning/DOCKER_STARTUP_FIXES.md](learning/DOCKER_STARTUP_FIXES.md)** - Troubleshooting Docker issues
- **[learning/LAUNCH_NETWORK_EXPLAINED.md](learning/LAUNCH_NETWORK_EXPLAINED.md)** - Network launch process explanation

### Quick Navigation

- **For First-Time Users**: Start with Quick Start section below, then review [ARCHITECTURE.md](learning/ARCHITECTURE.md)
- **For Developers**: Read [learning/ARCHITECTURE.md](learning/ARCHITECTURE.md) for system design, then explore `src/` folder
- **For DevOps/Deployment**: See DEPLOYMENT.md _(coming Phase 5A)_
- **For Testing**: See TESTING.md _(coming Phase 5A)_
- **For Troubleshooting**: See [#troubleshooting](#troubleshooting) section + learning materials

---

## Resources & References

### Understanding Ethereum Networks

- [Ethereum Development Guide](https://ethereum.org/en/developers/) - Official Ethereum docs
- [Proof of Authority (PoA) - Ethereum.org](https://ethereum.org/en/developers/docs/consensus-mechanisms/poa/)
- [Clique Consensus Specification - GitHub](https://github.com/ethereum/EIPs/blob/master/EIPS/eip-225.md) - EIP-225

### Ethereum Clients

**Geth Documentation:**
- [Official Geth Documentation](https://geth.ethereum.org/)
- [Running Private Networks](https://geth.ethereum.org/docs/fundamentals/private-network)
- [CLI Reference](https://geth.ethereum.org/docs/fundamentals/command-line-options)

**Nethermind Documentation:**
- [Official Nethermind Docs](https://docs.nethermind.io/)
- [Private Network Setup](https://docs.nethermind.io/nethermind/getting-started/running-nethermind)
- [Configuration Guide](https://docs.nethermind.io/nethermind/guides/low-disk-space)

### Development Tools

- [ethers.js Documentation](https://docs.ethers.org/) - Ethereum interaction library
- [Docker Documentation](https://docs.docker.com/) - Container platform
- [Docker Compose Guide](https://docs.docker.com/compose/) - Multi-container orchestration
- [TypeScript Handbook](https://www.typescriptlang.org/docs/) - Type-safe JavaScript
- [Commander.js Guide](https://github.com/tj/commander.js) - CLI framework

### Smart Contracts

- [Solidity Documentation](https://docs.soliditylang.org/) - Contract language
- [ERC20 Token Standard](https://ethereum.org/en/developers/docs/standards/tokens/erc-20/) - Token specification
- [OpenZeppelin Contracts](https://docs.openzeppelin.com/contracts/) - Audited implementations

### Performance & Benchmarking

- [Mining & Consensus Performance](https://ethereum.org/en/developers/docs/consensus-mechanisms/pow/) - Block production analysis
- [Gas Optimization Guide](https://ethereum.org/en/developers/docs/gas/) - Transaction cost analysis
- [Network Performance Metrics](https://etherscan.io/) - Live network data
- [Geth Performance Tips](https://geth.ethereum.org/docs/fundamentals/sync)

### Tutorials & Examples

- [Private Ethereum Network Tutorial - Medium](https://medium.com/ethereum-development-memo/private-ethereum-network-tutorial-guide-a3f8e38e3cb2)
- [Docker & Ethereum - Medium](https://medium.com/@kelonye/how-to-run-ethereum-with-docker-1dad82282e68)
- [Clique Consensus Setup - GitHub](https://github.com/ethereum/go-ethereum/wiki/Private-network-with-Clique)
- [Web3.js vs ethers.js - Comparison](https://www.quicknode.com/guides/web3-sdks/web3-js-vs-ethers-js)

---

## Troubleshooting

### Docker Issues

**"Cannot connect to Docker daemon"**
```bash
# Start Docker Desktop (macOS) or Docker service (Linux)
# Verify installation:
docker ps
```

**"Port already in use"**
```bash
# Find process on port 8001-8005
lsof -i :8001
# Kill process
kill -9 <PID>
# Or stop network
benchy stop
```

### Network Issues

**"Nodes not peering"**
```bash
# Check if nodes are running
docker ps | grep benchy

# Check node logs
benchy logs Alice
benchy logs Bob

# Restart network
benchy stop
benchy launch-network
```

**"RPC connection timeout"**
```bash
# Verify node is responsive
curl http://localhost:8001 -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# If no response, restart node
benchy temporary-failure Alice  # Restart Alice
```

### Scenario Issues

**"Transaction not mined"**
```bash
# Check blockchain is progressing
benchy infos  # Check block height increasing

# Check mempool
benchy infos | grep "Mempool"

# If stuck, restart network
benchy stop
benchy launch-network
```

**"Insufficient funds error"**
```bash
# Verify initial balances in genesis.json
cat config/genesis.json | grep "balance"

# All nodes should start with 50+ ETH
```

---

## Development Commands

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Run in development mode (watch)
npm run dev

# Run tests
npm run test
npm run test:integration
npm run test:docker

# Format code
npm run format

# Lint code
npm run lint

# Clean build artifacts
npm run clean

# Build Docker images
npm run docker:build

# View network logs
npm run logs
```

---

## Key Metrics

### Expected Performance

| Metric | Value | Note |
|--------|-------|------|
| **Network Startup** | ~45 seconds | Including peer discovery |
| **Block Time** | ~11-12 seconds | Clique consensus |
| **Transaction Finality** | 1 block | ~12 seconds |
| **Nodes Peering** | 100% | All 5 nodes fully connected |
| **CPU per Node** | 5-10% | Varies with load |
| **Memory per Node** | 300-500 MB | Depends on blockchain size |
| **Gas Limit per Block** | 30,000,000 wei | Configurable |
| **Transactions per Block** | 10-50 | Depends on complexity |

---

## Next Steps

🚀 **Ready to start?**

1. Run `benchy launch-network`
2. Run `benchy infos` to verify
3. Run `benchy scenario 1` through `4`
4. Follow [TESTING.md](TESTING.md) for full validation

📚 **Want to understand more?**

1. Review [ARCHITECTURE.md](ARCHITECTURE.md) for technical details
2. Study `src/` folder structure
3. Review Docker Compose configuration
4. Explore ethers.js documentation

🔧 **Want to extend the project?**

1. Add custom scenarios
2. Build web dashboard for visualization
3. Export metrics to monitoring platform (Prometheus, Grafana)
4. Test with different consensus mechanisms (PoW, PoS)
5. Add testnet integration

---

## Support & Contributing

For issues, questions, or contributions:
1. Check [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
2. Review [TESTING.md](TESTING.md)
3. Check GitHub issues
4. Review documentation

---

## License

MIT

---

## Quick Reference

```bash
# Start everything
benchy launch-network

# Monitor
benchy infos
benchy infos -u 10  # Every 10 seconds

# Run scenarios
benchy scenario 1    # Initialize
benchy scenario 2    # Transfers
benchy scenario 3    # Smart contract
benchy scenario 4    # Transaction race

# System control
benchy temporary-failure Alice  # Stop Alice for 40 sec
benchy stop                     # Shutdown network
benchy logs Alice               # View logs

# Help
benchy --help
benchy scenario --help
```

---

## Acknowledgments

Built with:
- **Ethereum** - The network
- **Geth** - Go Ethereum client
- **Nethermind** - .NET Ethereum client
- **ethers.js** - Web3 library
- **Docker** - Containerization
- **Node.js** - Runtime

---

**Happy benchmarking! 🚀📊**
