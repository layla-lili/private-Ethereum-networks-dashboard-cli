# Benchy Quick Start Guide

## 🚀 Launch Your Private Ethereum Network

### Prerequisites
- Docker Desktop installed and running
- Node.js 18+ with npm
- ~2.5GB free RAM
- Ports 8001-8005 available

### 1-Minute Setup

```bash
# Clone/navigate to project
cd /Users/laylaabdulla/node-dashboard

# Build TypeScript
npm run build

# Launch network
benchy launch-network
```

**That's it!** Your 5-node Ethereum network will be running.

## Network Details

### Nodes Running

```
┌────────────────────────────────────────┐
│  3 VALIDATORS (block producers)        │
├────────────────────────────────────────┤
│  • Alice   - Validator #1              │
│  • Bob     - Validator #2              │
│  • Cassandra - Validator #3            │
├────────────────────────────────────────┤
│  2 NON-VALIDATORS                      │
├────────────────────────────────────────┤
│  • Driss   - Readonly node             │
│  • Elena   - Readonly node             │
└────────────────────────────────────────┘
```

### RPC Endpoints (Query Here)

```bash
# Alice Validator
curl http://localhost:8001 \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# Response: {"jsonrpc":"2.0","result":"0x0","id":1}
```

| Node | RPC Endpoint | Type |
|------|--------------|------|
| Alice | `http://localhost:8001` | Validator |
| Bob | `http://localhost:8002` | Validator |
| Cassandra | `http://localhost:8003` | Validator |
| Driss | `http://localhost:8004` | Non-Validator |
| Elena | `http://localhost:8005` | Non-Validator |

### Network Configuration

- **Chain ID**: 31337 (common for private networks)
- **Consensus**: Clique (Proof-of-Authority)
- **Block Time**: 2 seconds
- **Initial Accounts**: 5 accounts with 50 ETH each
- **Network ID**: 31337
- **Gas Limit**: 30 million

## Common Commands

### Start the Network
```bash
benchy launch-network
# or with custom timeout:
benchy launch-network --timeout 300
```

### Stop the Network
```bash
# Stop (keep blockchain data)
benchy stop

# Stop and delete all data (full reset)
benchy stop --clean
```

### Get Network Status
```bash
# Coming in Phase 2
benchy infos
benchy infos -u 10  # Update every 10 seconds
```

### View Logs
```bash
# Coming in Phase 2
benchy logs alice
benchy logs alice -f  # Follow output
```

## Example: Query Account Balance

### Using curl

```bash
# Get Alice's balance (first account)
curl http://localhost:8001 \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0x1234567890123456789012345678901234567890","latest"],"id":1}'

# Response shows balance in wei: 50000000000000000000 wei = 50 ETH
```

### Using Web3.js

```javascript
const Web3 = require('web3');
const web3 = new Web3('http://localhost:8001');

// Get balance
web3.eth.getBalance('0x1234567890123456789012345678901234567890')
  .then(balance => {
    console.log(`Balance: ${web3.utils.fromWei(balance, 'ether')} ETH`);
  });
```

### Using Ethers.js

```javascript
const ethers = require('ethers');
const provider = new ethers.JsonRpcProvider('http://localhost:8001');

// Get balance
const balance = await provider.getBalance('0x1234567890123456789012345678901234567890');
console.log(`Balance: ${ethers.formatEther(balance)} ETH`);
```

## Account Details

All 5 accounts start with 50 ETH:

| Address | Balance |
|---------|---------|
| 0x1234567890123456789012345678901234567890 | 50 ETH |
| 0x2234567890123456789012345678901234567890 | 50 ETH |
| 0x3234567890123456789012345678901234567890 | 50 ETH |
| 0x4234567890123456789012345678901234567890 | 50 ETH |
| 0x5234567890123456789012345678901234567890 | 50 ETH |

**Note**: These are test accounts for private network only. Real private keys in [src/network/network-config.ts](src/network/network-config.ts)

## Troubleshooting

### Network won't start

**Error**: "Docker is not installed"
- Install Docker Desktop: https://www.docker.com/products/docker-desktop

**Error**: "Docker Compose is not installed"
- Update Docker Desktop (includes Docker Compose)

**Error**: "Ports 8001-8005 already in use"
- Stop other services using these ports
- Or modify docker-compose.yml to use different ports

### Network starts but nodes not syncing

**Symptom**: Only 1-2 nodes healthy after 2 minutes
- System might be low on resources
- Try: `benchy launch-network --timeout 300` (wait 5 minutes)
- Check Docker has enough memory: 2.5GB+ recommended

### Can't query RPC endpoints

**Error**: Connection refused to localhost:8001
- Network might still be starting
- Wait full timeout and try again
- Check: `docker ps` should show 5 containers
- Check ports: `lsof -i :8001`

## Architecture Files

Key files that make this work:

```
src/
├── network/
│   ├── docker-orchestrator.ts    ← Manages Docker containers
│   ├── genesis-generator.ts      ← Creates network config
│   ├── chainspec-generator.ts    ← Creates Nethermind config
│   └── network-config.ts         ← Node definitions
│
├── cli/
│   ├── commands/launch.ts        ← Your launch-network command
│   └── commands/stop.ts          ← Your stop command
│
└── utils/
    ├── logger.ts                 ← Pretty output
    └── file-utils.ts             ← File management

docker-compose.yml               ← Container definitions
config/
├── genesis.json                  ← Auto-generated
└── chainspec.json               ← Auto-generated
```

## Next Steps

### Phase 2: Monitoring (Coming Soon)
- Real-time network dashboard
- Block production tracking
- Peer connection monitoring
- Account balance tracking
- Transaction status tracking

### Phase 3: Test Scenarios (Coming Soon)
- Scenario 1: High-frequency transactions
- Scenario 2: Large transaction size
- Scenario 3: Rapid account interactions
- Scenario 4: Validator stress test

### Phase 4: Failure Injection (Coming Soon)
- Stop individual nodes
- Simulate network delays
- Monitor recovery behavior
- Test validator quorum

## Quick Reference

| Command | Purpose |
|---------|---------|
| `benchy launch-network` | Start 5-node network |
| `benchy launch-network --timeout 300` | Start with 5min timeout |
| `benchy stop` | Stop network (keep data) |
| `benchy stop --clean` | Stop network (delete data) |
| `benchy infos` | Show network status *(Phase 2)* |
| `benchy logs <node>` | View node logs *(Phase 2)* |
| `benchy scenario 1` | Run test scenario *(Phase 3)* |
| `benchy temporary-failure <node>` | Stop node 40s *(Phase 4)* |

## Support Resources

### Configuration
- See [ARCHITECTURE.md](ARCHITECTURE.md) for system design
- See [DOCKER_COMPOSE_EXPLAINED.md](DOCKER_COMPOSE_EXPLAINED.md) for container setup
- See [LAUNCH_NETWORK_EXPLAINED.md](LAUNCH_NETWORK_EXPLAINED.md) for startup flow

### Testing
- See [TESTING.md](TESTING.md) for test procedures
- See [ROADMAP.md](ROADMAP.md) for implementation phases

### Implementation Details
- See [CHAINSPEC_GENERATOR_EXPLAINED.md](CHAINSPEC_GENERATOR_EXPLAINED.md) for Nethermind setup
- See [src/network/docker-orchestrator.ts](src/network/docker-orchestrator.ts) for Docker operations

---

**Ready to benchmark your Ethereum network! 🚀**
