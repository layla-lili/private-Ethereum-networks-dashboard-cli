# Implementation Roadmap

This is a structured plan for building Benchy from scratch, organized by phase.

---

## Timeline Overview

- **Phase 1 (Week 1-2)**: Core Infrastructure - Docker + CLI skeleton ✅ COMPLETE
- **Phase 2 (Week 2-3)**: Monitoring - Real-time node observation ✅ COMPLETE
- **Phase 3 (Week 3-4)**: Scenarios - Automated test execution ✅ COMPLETE
- **Phase 4 (Week 4)**: Failure Injection - Chaos engineering ⏳ NEEDS VERIFICATION
- **Phase 5 (Week 5)**: Polish & Documentation (Split into 3 sub-phases)
  - **5A**: Documentation (ARCHITECTURE.md, TESTING.md, DEPLOYMENT.md)
  - **5B**: Code Quality (ESLint, Prettier, TypeScript strict mode)
  - **5C**: Testing (Unit, integration, E2E tests)
- **Phase 6**: Advanced Features - Testnet, Web Dashboard, Metrics Export
- **Optional**: Additional Consensus Mechanisms

---

## Phase 1: Core Infrastructure (Weeks 1-2)

**Goal**: Deploy private 5-node Ethereum network with Docker

### Week 1

**Task 1.1: Project Setup & CLI Scaffold**
- [x] TypeScript project configuration
- [x] Commander.js CLI framework
- [x] Package.json with dependencies
- [x] Basic CLI entry point and commands

**Task 1.2: Network Configuration**
- [x] Genesis.json generator for clique consensus
  - Chain ID: 31337
  - Network ID: 31337
  - 3 validator signers (Alice, Bob, Cassandra)
  - Initial ETH distribution (50 ETH per account)
  - Gas limit configuration
  - Block time parameters

**Task 1.3: Docker Setup**
- [x] Docker Compose configuration for 5 nodes
- [x] Geth container image setup
- [x] Nethermind container image setup
- [x] Docker network creation
- [x] Port mapping (8541-8545 for P2P, 8001-8005 for RPC)
- [x] Volume mounting for blockchain data

**Task 1.4: Node Definitions**
- [ ] Create node config structure:
  ```json
  {
    "name": "Alice",
    "client": "geth", 
    "validator": true,
    "p2pPort": 8541,
    "rpcPort": 8001,
    "address": "0x..."
  }
  ```
- [ ] Hard-code 5 nodes (Alice, Bob, Cassandra, Driss, Elena)
- [ ] Pre-assign Ethereum addresses

### Week 2

**Task 1.5: Launch Network Command**
- [x] `benchy launch-network` implementation
  - Generate genesis.json
  - Create Docker containers
  - Start containers
  - Wait for peer discovery (~45 seconds)
  - Verify all nodes are synced
  - Return immediately with status

**Task 1.6: Initial Utilities**
- [ ] Docker client wrapper (start, stop, logs, stats)
- [ ] RPC communication module (ethers.js setup)
- [ ] Configuration loader (.env support)
- [ ] Error handling & logging

**Task 1.7: Stop Command**
- [ ] `benchy stop` implementation
  - Stop all containers
  - Remove containers
  - Remove volumes
  - Clean Docker network

**Done by end of Phase 1:**
- ✅ Can run `benchy launch-network` and spawn 5-node network
- ✅ Network reaches consensus
- ✅ All nodes peer-discover
- ✅ Can verify with Docker: `docker ps | grep benchy`

---

## Phase 2: Monitoring (Weeks 2-3)

**Goal**: Display real-time node information and health metrics

### Task 2.1: Data Collectors

**Block Monitor**
- [ ] Query `eth_blockNumber` from each node's RPC
- [ ] Track block hashes: `eth_getBlockByNumber`
- [ ] Calculate block time (time between consecutive blocks)
- [ ] Detect re-orgs (different block hash at same height on different nodes)

**Balance Tracker**
- [ ] Store node addresses in config
- [ ] Query `eth_getBalance` for each address
- [ ] Poll every N seconds
- [ ] Detect changes and log

**Peer Monitor**
- [ ] Query `admin_peers` (Geth) / `net_peerCount` (both)
- [ ] Build peer connection graph
- [ ] Identify which nodes are connected to which
- [ ] Detect peer drops

**Mempool Monitor**
- [ ] Query `eth_pendingTransactions` or `txpool_content` (Geth)
- [ ] Count pending transactions
- [ ] Track gas prices of pending TXs
- [ ] Identify pending transactions per sender

**Metrics Collector**
- [ ] Use `docker stats` to get CPU/memory per container
- [ ] Parse output and extract metrics
- [ ] Track historical trends
- [ ] Identify resource bottlenecks

### Task 2.2: Information Display

**Infos Command**
- [ ] `benchy infos` - single snapshot
  ```
  NODE: Alice (Validator)
    Block: 125
    Hash: 0x3f2a...
    Peers: 4 [Bob, Cassandra, Driss, Elena]
    Mempool: 2 TX
    Balance: 50.0 ETH
    CPU: 8.2%
    Memory: 340 MB
  ```
- [ ] `benchy infos -u 10` - continuous updates every 10 seconds
- [ ] Color-coded output (green=healthy, yellow=warning, red=error)
- [ ] Table format for easy scanning

**Logs Command**
- [ ] `benchy logs Alice` - show container logs
- [ ] `benchy logs Alice -f` - follow (tail -f style)
- [ ] `benchy logs Alice -n 100` - last 100 lines

### Task 2.3: Health Checks

- [ ] Verify all nodes responding to RPC
- [ ] Check consensus (all at same block height)
- [ ] Check peer connectivity (full mesh)
- [ ] Detect node crashes automatically

**Done by end of Phase 2:**
- ✅ `benchy infos` shows real-time metrics
- ✅ Dashboard-like view of all 5 nodes
- ✅ Can identify network issues immediately

---

## Phase 3: Scenarios (Weeks 3-4)

**Goal**: Automate transaction execution and validation

### Task 3.1: Scenario Framework

- [ ] Base Scenario class
  - Setup phase (check network ready)
  - Execution phase (run transactions) 
  - Validation phase (verify results)
  - Report phase (display results)
- [ ] Transaction builder utility
- [ ] Smart contract deployment helper
- [ ] Error handling & rollback

### Task 3.2: Scenario 1 - Network Initialization

**Purpose**: Verify network startup and validator rewards

```javascript
await scenario1()
// 1. Wait for network to produce blocks
// 2. Verify 3 blocks created (Alice, Bob, Cassandra signing)
// 3. Check validator rewards distributed
// 4. Verify consensus is healthy
```

**Implementation:**
- [ ] Wait for `eth_blockNumber` >= 3
- [ ] Verify block signers match validators
- [ ] Check ETH balance increased for validators
- [ ] Verify non-validators still have initial balance

### Task 3.3: Scenario 2 - Continuous Transfers

**Purpose**: Test transaction throughput and balance tracking

```javascript
await scenario2()
// Alice sends 0.1 ETH to Bob every 10 seconds
// Runs for 60 seconds (6 transfers)
// Verify each transaction mined and balances updated
```

**Implementation:**
- [ ] Get Alice and Bob addresses from config
- [ ] Build unsigned transaction (to Bob, amount 0.1 ETH)
- [ ] Send with `eth_sendTransaction`
- [ ] Poll `eth_getTransactionReceipt` until mined
- [ ] Verify balance changes
- [ ] Repeat every 10 seconds
- [ ] Report final balances

**Validation:**
- All transactions confirmed
- No double-spending
- Gas fees calculated correctly
- Final balance = initial - (transfers * 0.1) - gas

### Task 3.4: Scenario 3 - ERC20 Smart Contract

**Purpose**: Test smart contract deployment and interaction

```javascript
await scenario3()
// 1. Cassandra deploys ERC20 contract (3000 "BY" tokens)
// 2. Transfer 1000 tokens to Driss
// 3. Transfer 1000 tokens to Elena
// 4. Verify contract state
```

**Implementation:**
- [ ] ERC20 contract ABI
- [ ] Deploy via `eth_sendTransaction` with contract bytecode
- [ ] Wait for receipt
- [ ] Get contract address from receipt
- [ ] Build transfer transactions (encoded function calls)
- [ ] Execute transfers
- [ ] Query balances via `eth_call`
- [ ] Verify totals

**Validation:**
- Contract deployed successfully
- Transfer functions work
- Balance tracking accurate
- Token supply conserved

### Task 3.5: Scenario 4 - Transaction Race

**Purpose**: Analyze transaction ordering and fee-based prioritization

```javascript
await scenario4()
// 1. Cassandra sends 1 ETH to Driss (standard gas)
// 2. Immediately sends 1 ETH to Elena (higher gas)
// 3. Observe which gets mined first
```

**Implementation:**
- [ ] Build TX1: to Driss, 1 ETH, gas price 20 Gwei
- [ ] Build TX2: to Elena, 1 ETH, gas price 35 Gwei
- [ ] Send both immediately
- [ ] Track which enters mempool first
- [ ] Track which mines first
- [ ] Analyze transaction ordering in blocks
- [ ] Document fee-based prioritization behavior

**Validation:**
- Both transactions eventually mined
- Understand mempool ordering strategy
- Identify MEV/fee priority behavior

### Task 3.6: Scenario Execution & Reporting

- [ ] `-u` flag support (run repeatedly)
  - `benchy scenario 1 -u 30` → every 30 seconds
  - `benchy scenario 2 -u 60` → every 60 seconds
- [ ] Progress reporting during execution
- [ ] Final summary with results
- [ ] JSON output for parsing/analysis

**Done by end of Phase 3:**
- ✅ Can run automated test scenarios
- ✅ All 4 scenarios work correctly
- ✅ Comprehensive reporting

---

## Phase 4: Failure Injection (Week 4)

**Goal**: Test network resilience and recovery

### Task 4.1: Failure Command

**Purpose**: Temporarily disable a node to test recovery

```bash
benchy temporary-failure Alice
# Stops Alice container for 40 seconds
# Then restarts it
# Monitors re-sync from peers
```

**Implementation:**
- [ ] Validate node name
- [ ] Stop Docker container
- [ ] Wait 40 seconds
- [ ] Restart container
- [ ] Monitor re-sync:
  - Track block height recovery
  - Monitor peer re-discovery
  - Verify consensus restored
- [ ] Report recovery status

### Task 4.2: Recovery Monitoring

- [ ] Detect when node re-joins network
- [ ] Track re-sync progress (catching up to tip)
- [ ] Verify block hash alignment with other nodes
- [ ] Confirm peer connections restored

**Done by end of Phase 4:**
- ✅ Can inject controlled failures
- ✅ Network properly recovers
- ✅ No data loss or corruption

---

## Phase 5: Polish & Documentation (Week 5)

### Task 5.1: Documentation

- [x] Comprehensive README.md
- [ ] ARCHITECTURE.md - Technical deep dive
- [ ] TESTING.md - Manual validation guide
- [ ] DEPLOYMENT.md - Docker & cloud setup
- [ ] Inline code comments
- [ ] API documentation

### Task 5.2: Testing

- [ ] Unit tests for utility functions
- [ ] Integration tests for each command
- [ ] Docker integration tests
- [ ] End-to-end scenario tests
- [ ] Error handling tests

### Task 5.3: Code Quality

- [ ] ESLint configuration
- [ ] Prettier code formatting
- [ ] TypeScript strict mode compliance
- [ ] Error handling standardization
- [ ] Logging standardization

### Task 5.4: User Experience

- [ ] Clear error messages
- [ ] Progress indicators
- [ ] Colored output
- [ ] Help messages
- [ ] Example commands

**Done by end of Phase 5:**
- ✅ Production-ready code
- ✅ Comprehensive documentation
- ✅ Easy to use and extend

---

## Phase 6: Advanced Features & Optional Enhancements (After Phase 5)

**Goal**: Production hardening + extensibility + advanced use cases

### Task 6.1: Testnet Support (Audit Requirement! ⭐)

**Purpose**: Connect single node to Goerli/Sepolia testnet

**Implementation:**
- [ ] Testnet configuration (Goerli, Sepolia, Holesky)
- [ ] Single node connection mode (not private network)
- [ ] Adapt scenarios for testnet addresses
- [ ] Faucet integration for test ETH
- [ ] Adapt `infos` command for single node
- [ ] Transaction scenarios on testnet

**Commands:**
```bash
benchy connect-testnet goerli
benchy infos                    # Shows single testnet node
benchy scenario 1 --testnet     # Runs on testnet
benchy disconnect-testnet
```

### Task 6.2: Web Dashboard (Optional)

**Purpose**: Real-time browser-based monitoring

**Implementation:**
- [ ] React frontend
- [ ] Real-time WebSocket updates
- [ ] Network topology visualization
- [ ] Block explorer view
- [ ] Transaction history
- [ ] Performance metrics graphs
- [ ] Docker stats visualization

**Commands:**
```bash
benchy dashboard          # Starts web server on :3000
benchy dashboard --port 5000
```

### Task 6.3: Metrics Export (Optional)

**Purpose**: Export data for external analysis

**Implementation:**
- [ ] Prometheus format export
- [ ] CSV export
- [ ] JSON export with history
- [ ] Grafana dashboard templates
- [ ] Performance report generation

**Commands:**
```bash
benchy export prometheus > metrics.txt
benchy export csv > network-stats.csv
benchy report performance
```

### Task 6.4: Advanced Scenarios (Optional)

**Purpose**: Test complex network behaviors

**Scenarios:**
- [ ] Scenario 5: Double-spending attempts
- [ ] Scenario 6: Chain fork & reorganization
- [ ] Scenario 7: MEV/backrunning simulation
- [ ] Scenario 8: High-frequency trading load test
- [ ] Scenario 9: Smart contract stress test

### Task 6.5: Different Consensus Mechanisms (Optional)

**Purpose**: Benchmark different consensus algorithms

**Configuration:**
- [ ] Proof-of-Work (Ethash) setup
- [ ] Proof-of-Stake (Beacon chain) simulation
- [ ] IBFT 2.0 configuration
- [ ] Comparison benchmarking

---

## Optional Features (Legacy - Kept for Reference)

## Optional Features (Legacy - Kept for Reference)

_(See Phase 6 above for current planning)_

---

## Success Criteria

By end of each phase, verify:

### Phase 1
- [x] Network launches in <1 minute
- [x] All 5 nodes responding
- [x] Consensus achieved
- [x] RPC endpoints accessible
- [x] Blockchain data persisted in volumes

### Phase 2
- [x] All metrics updating correctly
- [x] Infos command shows all data
- [x] No false positives in health checks
- [x] Logs accessible and readable

### Phase 3
- [x] All 4 scenarios complete successfully
- [x] Transactions mined and confirmed
- [x] Balances correct
- [x] Results reported clearly
- [x] Preflight guard for network readiness
- [x] ethers v6 bigint compatibility

### Phase 4
- ⏳ Node stops cleanly (NEEDS VERIFICATION)
- ⏳ Node restarts and re-syncs (NEEDS VERIFICATION)
- ⏳ Network consensus maintained (NEEDS VERIFICATION)
- ⏳ Other nodes unaffected (NEEDS VERIFICATION)

### Phase 5A: Documentation
- [ ] ARCHITECTURE.md moved to root (currently in learning/)
- [ ] TESTING.md created (manual + automated procedures)
- [ ] DEPLOYMENT.md created (Docker & cloud setup)
- [ ] Inline code comments added
- [ ] API documentation complete

### Phase 5B: Code Quality
- [ ] ESLint configuration + rules
- [ ] Prettier code formatting
- [ ] TypeScript strict mode enabled
- [ ] Error handling standardized
- [ ] Logging standardized

### Phase 5C: Testing
- [ ] Unit tests for utilities
- [ ] Integration tests for CLI commands
- [ ] Docker integration tests
- [ ] End-to-end scenario tests
- [ ] Error handling edge cases
- [ ] All tests passing in CI

### Phase 5 (Overall)
- ⏳ Production-ready code (IN PROGRESS)
- ⏳ Comprehensive documentation (IN PROGRESS)
- ⏳ Easy to use and extend (IN PROGRESS)

---

## Development Commands Checklist

```bash
# By Phase 1, these should work:
npm run build            # Compile TS → JS
npm run start:cli -- launch-network
npm run start:cli -- stop
npm run start:cli -- --help

# By Phase 2, add:
npm run start:cli -- infos
npm run start:cli -- infos -u 10
npm run start:cli -- logs Alice

# By Phase 3, add:
npm run start:cli -- scenario 1
npm run start:cli -- scenario 2  
npm run start:cli -- scenario 3
npm run start:cli -- scenario 4
npm run test:integration

# By Phase 4, add:
npm run start:cli -- temporary-failure Alice

# By Phase 5, add:
npm run lint
npm run format
npm run test
```

---

## Notes for Implementation

### Key Technical Decisions

1. **ethers.js**: Use instead of web3.js for simpler API
2. **Docker SDK**: Use `dockerode` library for container management
3. **Polling**: Use polling instead of websockets for initial MVP (simpler)
4. **Configuration**: YAML/JSON files for network setup
5. **Logging**: Color-coded console output (not files initially)

### Common Pitfalls to Avoid

1. **Port conflicts**: Check all ports free before launching
2. **Docker network isolation**: Ensure nodes can reach each other's RPC
3. **Genesis parameter mismatches**: All nodes must have identical genesis.json
4. **Timestamp issues**: Ensure system clock is accurate for block validation
5. **Mempool inconsistency**: Different clients may have slightly different pending TXs

### Testing During Development

After each task, verify:
```bash
# Basic connectivity
curl http://localhost:8001 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# Check peer count
curl http://localhost:8001 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"net_peerCount","params":[],"id":1}'

# Get balance
curl http://localhost:8001 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0x...",\"latest\"],"id":1}'
```

---

## Completion Summary

| Phase | Status | Tasks Complete | Priority |
|-------|--------|-----------------|----------|
| Phase 1 | ✅ DONE | 10/10 | - |
| Phase 2 | ✅ DONE | 13/13 | - |
| Phase 3 | ✅ DONE | 18/18 | - |
| Phase 4 | ⏳ VERIFY | 4/4 tasks implemented, needs testing | HIGH |
| Phase 5A | ⏳ IN PROGRESS | 0/5 | HIGH |
| Phase 5B | ⏳ IN PROGRESS | 0/5 | HIGH |
| Phase 5C | ⏳ IN PROGRESS | 0/5 | HIGH |
| Phase 6 | 📋 PLANNED | - | MEDIUM |

**NEXT IMMEDIATE STEPS:**
1. ✅ Phase 4 verification (test `temporary-failure` end-to-end)
2. 🔴 Phase 5A: Create TESTING.md and DEPLOYMENT.md, move ARCHITECTURE.md
3. 🔴 Phase 5B: Set up ESLint, Prettier, TypeScript strict mode
4. 🔴 Phase 5C: Build comprehensive test suite
5. 📋 Phase 6: Testnet support (audit requirement!)

---

This roadmap provides a clear, incremental path to building Benchy. Each phase builds on the previous, ensuring working software at each checkpoint.
