# Architecture & Technical Design

This document provides a deep technical dive into Benchy's architecture and design decisions.

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                          BENCHY SYSTEM                              │
└─────────────────────────────────────────────────────────────────────┘

┌─ LAYER 1: ETHEREUM NETWORK (Containers) ────────────────────────────┐
│                                                                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐              │
│  │   Alice     │  │    Bob      │  │   Cassandra     │              │
│  │   (Geth)    │  │   (Geth)    │  │  (Nethermind)   │              │
│  │ Validator   │  │ Validator   │  │   Validator     │              │
│  │   RPC 8001  │  │   RPC 8002  │  │  RPC 8003       │              │
│  └─────────────┘  └─────────────┘  └─────────────────┘              │
│         │                │                │                         │
│         └────────────────┼────────────────┘ (P2P Network)          │
│                          │                                          │
│  ┌─────────────┐         │        ┌──────────────┐                │
│  │   Driss     │─────────┘────────│    Elena     │                │
│  │   (Geth)    │                  │    (Geth)    │                │
│  │ Non-Val     │                  │  Non-Val     │                │
│  │ RPC 8004    │                  │ RPC 8005     │                │
│  └─────────────┘                  └──────────────┘                │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
          ▲              RPC Calls (JSON-RPC 2.0)
          │
          │
┌─ LAYER 2: APPLICATION LOGIC (Node.js/TypeScript) ──────────────────┐
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ CLI Interface (Commands)                                     │   │
│  │ ┌─────────────┬──────────┬──────────┬────────┬──────────┐   │   │
│  │ │launch-net   │ infos    │scenario  │failure │  stop    │   │   │
│  │ └─────────────┴──────────┴──────────┴────────┴──────────┘   │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                           ▲                                          │
│                           │                                          │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ Orchestration Core                                           │   │
│  │ ┌────────────────┐ ┌──────────────┐ ┌─────────────────────┐ │   │
│  │ │Docker Mgr      │ │  Monitoring  │ │  Scenarios Engine   │ │   │
│  │ ├─ create       │ ├─ block track │ ├─ tx builder        │ │   │
│  │ ├─ start        │ ├─ peer monitor│ ├─ contract deploy   │ │   │
│  │ ├─ stop         │ ├─ balance     │ ├─ result validation │ │   │
│  │ └─ manage       │ └─ metrics     │ └─ reporting         │ │   │
│  │                 │                │                       │ │   │
│  │ ┌──────────────┐ ├─ health check │                       │ │   │
│  │ │Config Mgr    │ └─ alerts       │                       │ │   │
│  │ ├─ genesis     │                │                        │ │   │
│  │ ├─ nodes       │                │                        │ │   │
│  │ └─ scenarios   │                │                        │ │   │
│  │                │                │                        │ │   │
│  │ ┌──────────────┐                │                        │ │   │
│  │ │Web3 Provider │                │                        │ │   │
│  │ │(ethers.js)   │                │                        │ │   │
│  │ │              │                │                        │ │   │
│  │ ├─ RPC calls   │                │                        │ │   │
│  │ ├─ signing     │                │                        │ │   │
│  │ ├─ contract    │                │                        │ │   │
│  │ │  interaction │                │                        │ │   │
│  │ └─ query       │                │                        │ │   │
│  │                │                │                        │ │   │
│  └────────────────┴────────────────┴────────────────────────┘   │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
          ▲
          │
          │
┌─ LAYER 3: USER INTERFACE (CLI) ─────────────────────────────────────┐
│                                                                       │
│  $ benchy launch-network                                            │
│  $ benchy infos -u 10                                               │
│  $ benchy scenario 1                                                │
│  $ benchy temporary-failure Alice                                   │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### Network Startup Flow

```
benchy launch-network
    │
    ├─→ Genesis Generation
    │   ├─ Create genesis.json
    │   ├─ Set chain ID 31337
    │   ├─ Configure clique consensus (period=2, epoch=30000)
    │   ├─ Add validator addresses (Alice, Bob, Cassandra)
    │   ├─ Distribute initial ETH (50 ETH per account)
    │   └─ Save to mounted volume
    │
    ├─→ Docker Network Setup
    │   ├─ Create Docker network 'benchy-network'
    │   ├─ Create volumes for blockchain data
    │   └─ Configure port mappings
    │
    ├─→ Container Startup (Parallel)
    │   ├─ Start Alice (Geth, validator, port 8541, RPC 8001)
    │   ├─ Start Bob (Geth, validator, port 8542, RPC 8002)
    │   ├─ Start Cassandra (Nethermind, validator, port 8543, RPC 8003)
    │   ├─ Start Driss (Geth, non-val, port 8544, RPC 8004)
    │   └─ Start Elena (Geth, non-val, port 8545, RPC 8005)
    │
    ├─→ Network Verification
    │   ├─ Wait for all nodes RPC endpoints responsive (timeout 60s)
    │   ├─ Poll eth_blockNumber until > 0 on all nodes
    │   ├─ Verify all nodes at same block height (consensus check)
    │   ├─ Check peer count == 4 on each node (fully connected)
    │   └─ Return success status
    │
    └─→ Command Returns
        └─ Network ready in ~45 seconds
```

### Information Query Flow

```
benchy infos
    │
    ├─→ For each node (Alice, Bob, Cassandra, Driss, Elena):
    │
    │   1. RPC Calls (Parallel)
    │   │   ├─ eth_blockNumber           → Block height
    │   │   ├─ eth_getBlockByNumber      → Block hash, timestamp, miner
    │   │   ├─ eth_getBalance            → Account balance
    │   │   ├─ net_peerCount             → Number of connected peers
    │   │   ├─ admin_peers (Geth)        → Detailed peer list
    │   │   ├─ txpool_content (Geth)     → Mempool transactions
    │   │   └─ net_version               → Network ID
    │   │
    │   2. Docker Stats
    │   │   ├─ CPU usage percentage
    │   │   └─ Memory usage in MB
    │   │
    │   3. Data Aggregation
    │   │   ├─ Combine all results
    │   │   ├─ Calculate derived metrics
    │   │   │   (e.g., gas price average)
    │   │   └─ Format for display
    │   │
    │   4. Health Assessment
    │   │   ├─ Is node synced?
    │   │   ├─ Is node consensus?
    │   │   ├─ Are peers healthy?
    │   │   └─ Color coding (🟢 healthy, 🟡 warning, 🔴 error)
    │
    ├─→ Display Results
    │   ├─ Check if -u flag set
    │   ├─ If yes: repeat every N seconds (poll loop)
    │   └─ If no: print once and exit
    │
    └─→ Return to prompt
```

### Scenario Execution Flow

```
benchy scenario 1
    │
    ├─→ Pre-flight Checks
    │   ├─ Verify all 5 nodes running (docker ps)
    │   ├─ Verify all RPC endpoints responsive
    │   ├─ Verify consensus (all same block height)
    │   └─ Get initial state (balances, block height)
    │
    ├─→ Scenario-Specific Execution
    │   │
    │   └─ SCENARIO 1: Network Initialization
    │       ├─ Wait for 3 blocks to be produced
    │       ├─ Verify block signers match validators
    │       ├─ Calculate validator rewards
    │       ├─ Verify balances increased for validators
    │       └─ Report success
    │
    │   └─ SCENARIO 2: Continuous Transfers  
    │       ├─ For i = 1 to 6 (6 transfers):
    │       │   ├─ Build transaction
    │       │   │   from: Alice address
    │       │   │   to: Bob address
    │       │   │   value: 0.1 ETH
    │       │   │   gas: 21000
    │       │   │   gasPrice: calculated
    │       │   │
    │       │   ├─ Send with eth_sendTransaction
    │       │   ├─ Poll eth_getTransactionReceipt (every 1s, timeout 60s)
    │       │   ├─ Verify receipt.status == 1 (success)
    │       │   ├─ Query balances before/after
    │       │   ├─ Verify Alice decreased by (0.1 + gas)
    │       │   ├─ Verify Bob increased by 0.1
    │       │   └─ Wait 10 seconds before next transfer
    │       │
    │       └─ Report all 6 transfers with receipts
    │
    │   └─ SCENARIO 3: ERC20 Deployment
    │       ├─ Build contract creation transaction
    │       │   data: ERC20 compiled bytecode
    │       │   constructor args: name="BY", supply=3000
    │       │
    │       ├─ Send with eth_sendTransaction
    │       ├─ Wait for receipt
    │       ├─ Extract contract address (receipt.contractAddress)
    │       │
    │       ├─ Build transfer call #1
    │       │   to: token contract
    │       │   data: transfer(driss_address, 1000)
    │       │
    │       ├─ Send transaction
    │       ├─ Wait for receipt
    │       │
    │       ├─ Build transfer call #2
    │       │   data: transfer(elena_address, 1000)
    │       │
    │       ├─ Send transaction  
    │       ├─ Wait for receipt
    │       │
    │       ├─ Query final balances via eth_call
    │       │   - balanceOf(cassandra) → 1000
    │       │   - balanceOf(driss) → 1000
    │       │   - balanceOf(elena) → 1000
    │       └─ Verify total supply conserved (3000)
    │
    │   └─ SCENARIO 4: Transaction Race
    │       ├─ Build TX1
    │       │   to: driss_address
    │       │   value: 1 ETH
    │       │   gasPrice: 20 Gwei
    │       │
    │       ├─ Build TX2
    │       │   to: elena_address
    │       │   value: 1 ETH
    │       │   gasPrice: 35 Gwei (higher)
    │       │
    │       ├─ Send both immediately (rapid succession)
    │       ├─ Monitor mempool to see which arrives first
    │       ├─ Poll blocks until both mined
    │       │
    │       ├─ Analyze ordering:
    │       │   ├─ Which block first?
    │       │   ├─ Which position in block?
    │       │   ├─ Reason for ordering
    │       │   └─ Gas price impact
    │       │
    │       └─ Report transaction race analysis
    │
    ├─→ Validation & Reporting
    │   ├─ Check all transactions mined
    │   ├─ Verify no errors
    │   ├─ Calculate success rate
    │   ├─ Display detailed results
    │   └─ Return final status
    │
    └─→ Optional: Repeat if -u flag
        └─ Run entire scenario again after N seconds
```

---

## Key Components

### 1. Docker Orchestrator

**File**: `src/network/docker-orchestrator.ts`

**Responsibilities**:
- Pull/build container images
- Create Docker network
- Create/start/stop containers
- Monitor container status
- Execute commands in containers
- Collect container statistics

**Methods**:
```typescript
interface DockerOrchestrator {
  // Network
  createNetwork(name: string): Promise<void>;
  deleteNetwork(name: string): Promise<void>;
  
  // Containers
  createContainer(config: ContainerConfig): Promise<string>;
  startContainer(id: string): Promise<void>;
  stopContainer(id: string): Promise<void>;
  restartContainer(id: string): Promise<void>;
  
  // Status
  isRunning(name: string): Promise<boolean>;
  getContainerId(name: string): Promise<string>;
  
  // Stats
  getStats(name: string): Promise<DockerStats>;
  getLogs(name: string): Promise<string>;
}
```

### 2. Genesis Generator

**File**: `src/network/genesis-generator.ts`

**Responsibilities**:
- Generate `genesis.json` for private network
- Configure clique consensus parameters
- Set initial account balances
- Save to mounted volumes

**Output Example**:
```json
{
  "config": {
    "chainId": 31337,
    "homesteadBlock": 0,
    "eip150Block": 0,
    "eip155Block": 0,
    "eip158Block": 0,
    "clique": {
      "period": 2,
      "epoch": 30000
    }
  },
  "difficulty": "0x1",
  "gasLimit": "0x1c9c380",
  "alloc": {
    "0x123...": {"balance": "0x2B..."}  // 50 ETH in wei
  }
}
```

### 3. Node Configuration

**File**: `src/network/network-config.ts`

**Responsibilities**:
- Define 5 node configurations
- Store addresses, ports, client types
- Manage node metadata

**Structure**:
```typescript
interface NodeConfig {
  name: string;
  client: "geth" | "nethermind";
  validator: boolean;
  address: string;  // Ethereum address
  p2pPort: number;  // Port 8541-8545
  rpcPort: number;  // Port 8001-8005
  secret: string;   // Private key (for signing)
}
```

### 4. Web3 Provider

**File**: `src/utils/web3-provider.ts`

**Responsibilities**:
- Initialize ethers.js providers for each node
- Handle RPC calls
- Provide helper methods for common operations

**Example**:
```typescript
async function getBlockNumber(node: NodeConfig): Promise<number> {
  const provider = new JsonRpcProvider(`http://localhost:${node.rpcPort}`);
  return await provider.getBlockNumber();
}
```

### 5. Monitoring Module

**Files**: `src/monitor/*.ts`

**Block Tracker**:
- Queries `eth_blockNumber` continuously
- Detects new blocks
- Calculates block time
- Detects re-orgs

**Balance Tracker**:
- Maintains current balance for each address
- Detects changes
- Logs balance history

**Peer Monitor**:
- Queries `admin_peers`
- Builds peer graph
- Detects peer drops

### 6. Scenario Engine

**Files**: `src/scenarios/scenario-*.ts`

**Base Class**:
```typescript
abstract class BaseScenario {
  abstract name: string;
  abstract description: string;
  
  async preflightChecks(): Promise<void>;
  abstract execute(): Promise<any>;
  async validate(): Promise<boolean>;
  async report(): Promise<void>;
  
  async run() {
    await this.preflightChecks();
    const result = await this.execute();
    const valid = await this.validate();
    await this.report();
  }
}
```

---

## Design Decisions

### 1. Why Polling Instead of WebSockets?

**Decision**: Use polling for monitoring, not WebSockets

**Rationale**:
- Simpler error handling
- Works consistently across Geth and Nethermind
- WebSocket implementations differ by client
- Initial MVP doesn't need real-time speed
- Polling at 1-5MHz is sufficient for monitoring

**Trade-off**: Slightly higher latency (1-5 seconds) vs. simplicity

### 2. Why ethers.js Over web3.js?

**Decision**: Use ethers.js for Ethereum interaction

**Rationale**:
- Simpler, more intuitive API
- Better TypeScript support
- Smaller bundle size
- Growing ecosystem
- Better error messages

**Usage**:
```typescript
// Simple RPC call
const provider = new JsonRpcProvider("http://localhost:8001");
const balance = await provider.getBalance("0x123...");
```

### 3. Why Docker Compose + Direct Docker Commands?

**Decision**: Use Docker SDK programmatically, not just CLI

**Rationale**:
- Better error handling
- Faster container management
- Can monitor containers programmatically
- Can collect stats in real-time

**Trade-off**: More code, but more control

### 4. Configuration Management

**Decision**: JSON files in `config/` directory

**Rationale**:
- Easy to version control
- Human readable
- Easy to modify for different setups
- Can template for different network sizes
- Environment variables for secrets

### 5. Logging Strategy

**Decision**: Color-coded console output + optional file logging

**Rationale**:
- Clear visual feedback in terminal
- No dependencies initially
- File logging added later if needed
- Easy to pipe to external systems

---

## Data Storage

### Volumes

```docker
volumes:
  alice-data:      # /data volume for Alice blockchain
  bob-data:        # /data volume for Bob blockchain
  cassandra-data:  # Volume for Cassandra (Nethermind)
  driss-data:      # Volume for Driss blockchain
  elena-data:      # Volume for Elena blockchain
```

### Configuration Files

Located in `config/` directory:
```
config/
├── nodes-config.json      # Node definitions + addresses
├── genesis.json           # Generated for network
└── network-config.json    # Network parameters
```

### Runtime State

Held in memory during execution:
- Current node states (synced, block height, peers)
- Account balances
- Smart contract details
- Scenario results

---

## Performance Considerations

### Block Time
- Target: ~11-12 seconds with clique (period=2, epoch=30000)
- Actual: May vary based on machine load

### Transaction Finality
- Minimum: 1 block (~12 seconds)
- Blocks contain ~10-20 transactions typically

### Network Setup Time
- Genesis generation: <1 second
- Container startup: ~30-40 seconds
- Peer discovery: ~10-15 seconds
- Total: ~45 seconds

### Monitoring Overhead
- Block queries: ~10ms per node
- Balance queries: ~10ms per address
- Stats collection: ~50ms per container
- Total sampling: ~1-2 seconds per 5-node poll

---

## Error Handling Strategy

### Categories

1. **Configuration Errors**
   - Invalid node count
   - Port conflicts
   - Missing genesis file
   → Fail immediately with clear message

2. **Docker Errors**
   - Failed to start container
   - Image not found
   - Network creation failed
   → Show Docker error + remediation

3. **RPC Errors**
   - Node not responding
   - Invalid RPC method
   - Timeout
   → Retry with backoff (3 times)

4. **Consensus Errors**
   - Nodes at different block heights
   - Different block hashes
   → Report discrepancy, continue monitoring

5. **Transaction Errors**
   - Insufficient balance
   - Invalid nonce
   - Out of gas
   → Show error + remediation

---

## Testing Strategy

### Unit Tests
- Utility functions
- Config parsing
- Log formatting

### Integration Tests
- Docker operations
- RPC calls to nodes
- Scenario execution
- Complete workflows

### Docker Tests
- Multi-node network
- Failure injection
- Recovery
- Data consistency

### Manual Testing
- Follow TESTING.md checklist
- Verify each scenario
- Check error cases
- Validate metrics

---

This architecture provides a solid foundation for:
- ✅ Easy development and testing
- ✅ Clear separation of concerns
- ✅ Extensibility for future features
- ✅ Reliability and error handling
- ✅ Good performance for monitoring workload
