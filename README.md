# Benchy - Ethereum Network Dashboard & Testing Tool

A comprehensive tool for launching, monitoring, and testing private Ethereum networks with 5 nodes, multi-client support, and automated scenarios.

## ⚡ Quick Start

```bash
# 1. Build
npm install && npm run build

# 2. Launch network (5 nodes: 3 validators, 2 observers)
benchy launch-network

# 3. Monitor
benchy infos

# 4. Run tests
benchy scenario 0  # Validate initial setup
benchy scenario 1  # Network initialization
benchy scenario 2  # Continuous transfers
benchy scenario 3  # Smart contracts
benchy scenario 4  # Transaction ordering
```

## 🎯 What It Does

- **Launch** a 5-node Ethereum network with Docker
- **Monitor** all nodes: blocks, peers, balances, CPU/memory, mempool
- **Test** with 5 automated scenarios
- **Inject** controlled failures (node crashes, recovery)
- **Compare** different Ethereum clients (Geth + Nethermind)

## 📊 Network Architecture

```
3 VALIDATORS (Block Producers):
├─ Alice    (Geth)
├─ Bob      (Geth)
└─ Cassandra (Nethermind)

2 OBSERVERS (Syncing Only):
├─ Driss    (Geth)
└─ Elena    (Geth)

Consensus: Clique (PoA)
Block Time: ~11-12 seconds
Network: Private Ethereum
```

## 🧪 Scenarios

| # | Name | What It Tests |
|---|------|---------------|
| **0** | Validator Balance Check | Initial setup validation (positive ETH balances) |
| **1** | Network Initialization | Consensus & block production |
| **2** | Continuous Transfers | Alice → Bob every 10 seconds (6 transfers) |
| **3** | ERC20 Deployment | Smart contract deployment & token distribution |
| **4** | Transaction Ordering | Race condition between competing transactions |

Run any scenario:
```bash
benchy scenario 0  # Single run
benchy scenario 2 -u 30  # Repeat every 30 seconds
```

## 📋 Commands

```bash
# Network control
benchy launch-network       # Deploy 5-node network
benchy stop                  # Shutdown network
benchy logs <node>           # View node logs

# Monitoring
benchy infos                 # Show network status once
benchy infos -u 10           # Monitor every 10 seconds

# Testing
benchy scenario <0-4>        # Run specific scenario
benchy scenario <0-4> -u 30  # Repeat every 30 seconds

# Node failures
benchy temporary-failure Alice  # Stop Alice for 40 seconds (tests recovery)
```

## 📈 Monitoring Output (benchy infos)

```
NODE: Alice (Validator, Geth)
  Block Height:        7342
  ETH Balance:         46.40 ETH
  Address:             0x19E7...E7C2
  Peers Connect:       1 [Bob]
  Mempool:             0 transactions
  CPU:                 1.5%
  Memory:              190 MB / 512 MB

[... Bob, Cassandra, Driss, Elena ...]

NETWORK STATS:
  Total Nodes:         5/5
  Network Health:      ✓ HEALTHY
  Consensus:           ✓ SYNCED
```

## 🌐 Web Dashboard

Access a beautiful real-time monitoring dashboard at **`blockchain-dashboard.html`** in your project root:
![Dashboard Image](dashboard.png)
```bash
# Simply open in your browser
open blockchain-dashboard.html
```

**Dashboard Features:**

- **Real-Time Node Status** - Live view of all 5 nodes with:
  - Current block height
  - Peer connections
  - Sealing status (validator role)
  - Gas price
  - Online/Offline indicator

- **⛏️ Real-Time Mining Activity** - Watch validators seal blocks:
  - **Currently Sealing** - Animated indicator showing active block producer
  - **Recent Block History** - Last 8 blocks with producer, block number, and timestamp
  - **Mining Stats**:
    - Block time (average)
    - Blocks/minute
    - Active validators count
    - Network TPS (transactions per second)

- **📊 Network Topology** - Visual network graph showing:
  - All 5 nodes positioned in a circle
  - Peer connections as lines
  - Node colors (green for validators, orange/pink for observers)
  - Current block number per node
  - Online status (bright) vs offline (gray)

- **Dark Professional Theme** - Eye-friendly dark navy/slate aesthetic with:
  - Glowing validator indicators
  - Smooth animations
  - Color-coded node types
  - Real-time updates every 2 seconds

**How It Works:**
- Connects directly to node RPC endpoints (ports 8001-8005)
- Shows which validator is currently sealing each block
- Tracks block production patterns across all validators
- Updates automatically every 2 seconds
- No external dependencies required

![Blockchain Network Dashboard Preview](blockchain-dashboard.html)



## 🏗️ Project Structure

```
src/
├── cli/
│   ├── commands/
│   │   ├── launch.ts        # benchy launch-network
│   │   ├── infos.ts         # benchy infos
│   │   ├── scenario.ts      # benchy scenario X
│   │   ├── failure.ts       # benchy temporary-failure
│   │   └── stop.ts          # benchy stop
│   └── index.ts
├── network/
│   ├── docker-orchestrator.ts  # Docker management
│   ├── genesis-generator.ts    # blockchain setup
│   └── network-config.ts       # node configurations
├── monitor/
│   ├── block-tracker.ts        # block monitoring
│   ├── peer-monitor.ts         # peer tracking
│   ├── balance-tracker.ts      # ETH balance
│   └── metrics-collector.ts    # CPU/memory
└── scenarios/
    ├── scenario-0.ts           # Validator balance check
    ├── scenario-1.ts           # Network init
    ├── scenario-2.ts           # Transfers
    ├── scenario-3.ts           # ERC20
    ├── scenario-4.ts           # TX ordering
    └── scenario-base.ts        # Base class

config/
├── genesis.json       # Blockchain config
├── keystores/         # Validator keys
└── chainspec.json     # Consensus setup

docker-compose.yml    # Container orchestra
```

## 🚀 Features

✅ **5-node Ethereum network** - Single command deployment
✅ **Multi-client** - Geth validators + Nethermind validator for diversity
✅ **Real-time monitoring** - Blocks, peers, balances, CPU, memory, mempool
✅ **5 automated scenarios** - Comprehensive testing from basic to complex
✅ **Failure injection** - Stop/restart nodes, test recovery
✅ **Validator rewards** - Clique consensus with block rewards
✅ **Smart contracts** - ERC20 deployment & testing
✅ **Transaction analysis** - Monitor ordering, race conditions

## 📚 Technology Stack

- **Blockchain**: Ethereum (Geth, Nethermind)
- **Consensus**: Clique (PoA)
- **Backend**: Node.js 18+, TypeScript
- **Web3**: ethers.js v6
- **Containers**: Docker, Docker Compose
- **CLI**: Commander.js

## 🔧 Requirements

- Docker Desktop or Docker Engine
- Node.js 18+
- npm
- 2.5+ GB RAM
- Ports 8001-8005 available

## 📖 Documentation

- **[QUICK_START.md](QUICK_START.md)** - Step-by-step setup
- **[learning/ARCHITECTURE.md](learning/ARCHITECTURE.md)** - Technical deep dive
- **[ROADMAP.md](ROADMAP.md)** - Future features
- **[AUDIT_TEST.sh](AUDIT_TEST.sh)** - Full system validation

## 🐛 Troubleshooting

**Ports already in use?**
```bash
# Stop existing network
benchy stop

# Or kill processes on 8001-8005
lsof -i :8001  # Find PID
kill -9 <PID>
```

**Nodes not peering?**
```bash
# Restart network
benchy stop
benchy launch-network
```

**RPC timeout?**
```bash
# Verify network is responsive
benchy infos

# If stuck, manual restart
benchy temporary-failure Alice
```

## ✅ Validation

Run comprehensive audit:
```bash
bash AUDIT_TEST.sh
```

Tests all features including:
- Documentation completeness
- Network startup
- All 5 scenarios
- Node recovery
- Metrics display

Expected time: 5-10 minutes

## 📊 Performance Baseline

| Metric | Value |
|--------|-------|
| Network startup | ~45 seconds |
| Block time | ~11-12 seconds |
| Transaction finality | ~12 seconds |
| Nodes connected | 100% (5/5) |
| CPU per node | 5-10% |
| Memory per node | 300-500 MB |

## 🔗 Useful Links

- [Ethereum Docs](https://ethereum.org/en/developers/)
- [Geth Docs](https://geth.ethereum.org/)
- [Nethermind Docs](https://docs.nethermind.io/)
- [ethers.js Docs](https://docs.ethers.org/)
- [Clique Spec](https://github.com/ethereum/EIPs/blob/master/EIPS/eip-225.md)
- [Docker Docs](https://docs.docker.com/)

## 📝 Development

```bash
# Build
npm run build

# Run in watch mode
npm run dev

# Format & lint
npm run format
npm run lint

# Tests
npm run test
npm run test:integration
```

## 📄 License

MIT

---

**Quick Reference:**
```bash
benchy launch-network          # Start network
benchy infos                   # Check status
benchy scenario 1-4            # Run tests
benchy temporary-failure Alice # Test recovery
benchy stop                    # Shutdown
```

For detailed docs, see [learning/ARCHITECTURE.md](learning/ARCHITECTURE.md).

Happy benchmarking! 🚀
