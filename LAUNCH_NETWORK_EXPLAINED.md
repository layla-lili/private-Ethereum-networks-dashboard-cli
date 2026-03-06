# Launch-Network Command Implementation

## Overview

The `benchy launch-network` command orchestrates the complete startup process for the private Ethereum network. It's the main entry point for users to get the entire system running.

## Architecture

```
┌──────────────────────────────────┐
│  benchy launch-network           │
│  (src/cli/commands/launch.ts)    │
└──────────────┬───────────────────┘
               │
        ┌──────┴──────────────────────────────┐
        │                                     │
   Step 1: Generate              Step 2: Generate
   genesis.json                  chainspec.json
   │                             │
   ├─ network-config.ts          ├─ network-config.ts
   ├─ genesis-generator.ts       ├─ genesis-generator.ts
   ├─ file-utils.ts             ├─ chainspec-generator.ts
   │                             ├─ file-utils.ts
   └─ Produces: genesis.json     └─ Produces: chainspec.json
                                 
        ┌──────┴──────────────────────────────┐
        │                                     │
   Step 3: Start Docker          Step 4: Wait for Health
   Compose                        │
   │                             ├─ docker-orchestrator.ts
   ├─ docker-orchestrator.ts       ├─ Query eth_blockNumber
   ├─ Checks prerequisites         ├─ Query net_peerCount
   ├─ Validates files              ├─ Check all nodes synced
   ├─ Runs: docker-compose up      └─ Timeout: 2 minutes default
   └─ 5 nodes started
   
        └──────┬──────────────────────────────┐
               │
        Step 5: Display Status
        │
        ├─ docker-orchestrator.ts
        ├─ Query each node's RPC
        ├─ Show block numbers
        ├─ Show peer counts
        └─ Display RPC endpoints
```

## File Structure

```
src/network/
├── docker-orchestrator.ts      (NEW - Docker operations)
│   ├── isDockerInstalled()
│   ├── isDockerComposeInstalled()
│   ├── startNetwork()          ← Called by launch.ts
│   ├── checkNodeHealth()
│   ├── checkNetworkHealth()
│   ├── waitForNetworkHealth()   ← Called by launch.ts
│   └── displayNetworkStatus()   ← Called by launch.ts
│
├── genesis-generator.ts         (EXISTING - Genesis config)
├── chainspec-generator.ts       (EXISTING - Nethermind config)
└── network-config.ts            (EXISTING - Node definitions)

src/cli/commands/
├── launch.ts (UPDATED)
│   └── Coordinates all steps above
│
└── stop.ts (UPDATED)
    └── Calls stopNetwork() and cleanNetwork()
```

## Step-by-Step Flow

### Step 1: Generate genesis.json

```typescript
const genesisConfig = generateGenesisConfig();  // From genesis-generator.ts
const genesisJson = JSON.stringify(genesisConfig, null, 2);
writeGenesisFile(genesisJson, path.join(configDir, "genesis.json"));
```

**What happens**:
- Calls `generateGenesisConfig()` which reads from `network-config.ts`
- Builds genesis block with clique consensus (period=2, epoch=30000)
- Adds 5 accounts with 50 ETH each
- Serializes to JSON format
- Writes to `config/genesis.json`

**Output**:
```
✓ Genesis configuration created
  • Chain ID: 31337
  • Consensus: Clique (Period: 2s)
  • Accounts: 5 with 50 ETH each
  • Validators: 3 (Alice, Bob, Cassandra)
```

### Step 2: Generate chainspec.json

```typescript
const chainspec = generateChainspec();  // From chainspec-generator.ts
const chainspecJson = JSON.stringify(chainspec, null, 2);
writeGenesisFile(chainspecJson, path.join(configDir, "chainspec.json"));
```

**What happens**:
- Calls `generateChainspec()` which also reads from `network-config.ts`
- Converts genesis format to Nethermind's chainspec format
- Adds validator list to `engine.clique.validators.list`
- Writes to `config/chainspec.json`

**Why both files**?
- Geth nodes (alice, bob, driss, elena) use `genesis.json`
- Nethermind node (cassandra) uses `chainspec.json`
- Both formats contain identical configuration info

### Step 3: Start Docker Compose

```typescript
await startNetwork(projectRoot);  // From docker-orchestrator.ts
```

**Validation**:
1. Checks Docker is installed: `docker --version`
2. Checks Docker Compose is installed: `docker-compose --version`
3. Verifies `docker-compose.yml` exists
4. Verifies `config/genesis.json` exists
5. Verifies `config/chainspec.json` exists

**Execution**:
```bash
cd /path/to/project
docker-compose up -d
```

**What happens in Docker**:
1. Pulls images (ethereum/client-go, nethermind/nethermind)
2. Creates custom network (benchy-network, subnet 172.20.0.0/16)
3. Creates 5 volumes (alice-data through elena-data)
4. Starts 5 containers with mounted config files
5. Each container initializes with `geth init /genesis.json` or chainspec

### Step 4: Wait for Network Health

```typescript
const isHealthy = await waitForNetworkHealth(maxWaitTime);  // Polls every 5 seconds
```

**Health Check Criteria**:
- All 5 nodes are running
- All 5 nodes respond to JSON-RPC queries
- All nodes have the same block number (synced)

**How it checks**:
1. For each node, queries RPC endpoint on external port:
   - Alice: `http://localhost:8001`
   - Bob: `http://localhost:8002`
   - Cassandra: `http://localhost:8003`
   - Driss: `http://localhost:8004`
   - Elena: `http://localhost:8005`

2. Makes two RPC calls per node:
   - `eth_blockNumber` → Get current block
   - `net_peerCount` → Get connected peers

3. Polls every 5 seconds until:
   - All 5 nodes are healthy
   - All have the same block number
   - OR timeout (default 2 minutes)

**Output during wait**:
```
Waiting for network... 0/5 nodes healthy
Waiting for network... 1/5 nodes healthy
Waiting for network... 2/5 nodes healthy
... (peer discovery takes ~30-45 seconds)
Waiting for network... 5/5 nodes healthy
✓ All nodes healthy and synced
```

### Step 5: Display Network Status

```typescript
await displayNetworkStatus();  // From docker-orchestrator.ts
```

**Output**:
```
Network Status
Status: Running
Healthy: 5/5 nodes
Synced: Yes

Node Details
✓ alice      | Block 1         | Peers: 4
✓ bob        | Block 1         | Peers: 4
✓ cassandra  | Block 1         | Peers: 4
✓ driss      | Block 1         | Peers: 4
✓ elena      | Block 1         | Peers: 4

✨ Network Launch Complete!
Network is ready for testing and benchmarking

RPC Endpoints:
  • Alice (Validator):     http://localhost:8001
  • Bob (Validator):       http://localhost:8002
  • Cassandra (Validator): http://localhost:8003
  • Driss (Non-validator): http://localhost:8004
  • Elena (Non-validator): http://localhost:8005

Commands:
  • benchy stop          - Stop the network
  • benchy infos         - Get network information
  • benchy logs <node>   - View node logs
```

## Error Handling

### Prerequisites Not Met

```
Error: Docker is not installed. Please install Docker first.
Error: Docker Compose is not installed. Please install Docker Compose first.
```

### Missing Configuration Files

```
Error: docker-compose.yml not found at ...
Error: genesis.json not found at config/genesis.json
Error: chainspec.json not found at config/chainspec.json
```

### Network Health Issues

```
Network health check timed out after 120 seconds
Status: Running
Healthy: 3/5 nodes
Synced: No
```

Common causes:
- Insufficient system resources (low memory)
- Docker daemon not running
- Port conflicts (8001-8005 already in use)
- Network connectivity issues

## Command Usage

### Basic Launch

```bash
benchy launch-network
```

Default: Wait up to 120 seconds for network health, then display status.

### Custom Timeout

```bash
benchy launch-network --timeout 180
```

Wait up to 180 seconds (3 minutes) for network to become healthy.

### Stop the Network

```bash
benchy stop
```

Stops containers, keeps volumes (blockchain data persists).

### Stop and Clean Data

```bash
benchy stop --clean
```

Stops containers AND deletes volumes (full reset).

## Integration with Other Commands

Once network is running, other commands can interact with it:

```bash
# Get network info (queries RPC endpoints)
benchy infos -u 10  # Update every 10 seconds

# Run test scenario
benchy scenario 1

# Inject temporary failure
benchy temporary-failure Alice

# View node logs
benchy logs alice -f  # Follow output
```

## Technical Details

### RPC Queries Used

| Query | Purpose | Example |
|-------|---------|---------|
| `eth_blockNumber` | Get current block | Returns `0x1` (block 1) |
| `net_peerCount` | Get connected peers | Returns `0x4` (4 peers) |
| `eth_getBalance` | Get account balance | Used in `infos` command |
| `eth_sendTransaction` | Send transaction | Used in scenarios |

### Timeout Behavior

- Default: 120 seconds (2 minutes)
- Customizable: `--timeout <seconds>`
- Checks every 5 seconds during wait
- Continues with current status if timeout reached (doesn't fail)
- User can manually check status or wait longer

### Network Architecture During Launch

```
localhost (host machine)
    │
    ├─ :8001 ──┐
    ├─ :8002 ──┤  Host ports (external)
    ├─ :8003 ──┤  Map to container ports
    ├─ :8004 ──┤  for RPC communication
    ├─ :8005 ──┘
    │
    └─ Docker Network: benchy-network
       Subnet: 172.20.0.0/16
       DNS: Automatic container name resolution
       
       ├─ alice        (172.20.0.10:8545 internal)
       ├─ bob          (172.20.0.11:8545 internal)
       ├─ cassandra    (172.20.0.12:8545 internal)
       ├─ driss        (172.20.0.13:8545 internal)
       └─ elena        (172.20.0.14:8545 internal)

       P2P Network (port 30303):
       alice ←────→ bob
         ├──────→ cassandra
         ├──────→ driss
         └──────→ elena
```

## Success Criteria

✅ Network launch is successful when:
1. All 5 Docker containers are running
2. All 5 containers have initialized their blockchains
3. All 5 nodes have discovered each other (4 peers each)
4. All 5 nodes are at the same block height
5. All RPC endpoints respond to HTTP queries
6. User can receive network status on demand

## Next Steps

Once `launch-network` is working:

1. **Integration Testing**: Create test script that validates:
   - Network starts successfully
   - RPC endpoints accessible
   - Peer discovery working (4 peers each)
   - All nodes synchronized

2. **Additional Commands**: Implement:
   - `infos` - Query network status
   - `logs` - Display node logs
   - `scenario` - Run test scenarios
   - `temporary-failure` - Inject failures

3. **Phase 2**: Build monitoring:
   - Block tracker (which blocks produced)
   - Peer monitor (peer connections)
   - Balance tracker (account changes)
   - Transaction tracker (tx status)

## Code References

- **Launch Command**: [src/cli/commands/launch.ts](src/cli/commands/launch.ts#L1-L100)
- **Docker Orchestrator**: [src/network/docker-orchestrator.ts](src/network/docker-orchestrator.ts)
- **Genesis Generator**: [src/network/genesis-generator.ts](src/network/genesis-generator.ts)
- **Chainspec Generator**: [src/network/chainspec-generator.ts](src/network/chainspec-generator.ts)
- **CLI Entry Point**: [src/cli/index.ts](src/cli/index.ts#L1-L50)
