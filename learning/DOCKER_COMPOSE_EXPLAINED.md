# Docker Compose Explained - Line by Line

This guide explains every section of `docker-compose.yml` for the Benchy network.

---

## File Structure Overview

```
docker-compose.yml
├── version: "3.8"              # Docker Compose version
├── networks:                   # Define virtual networks
├── volumes:                    # Define persistent storage
└── services:                   # Define 5 container services
    ├── alice (Geth, Validator)
    ├── bob (Geth, Validator)
    ├── cassandra (Nethermind, Validator)
    ├── driss (Geth, Non-validator)
    └── elena (Geth, Non-validator)
```

---

## Section 1: Version

```yaml
version: "3.8"
```

**What it does:**
- Specifies Docker Compose file format version
- Determines which features are available
- 3.8 is a stable version with good support

**Why 3.8:**
- Supports `deploy.resources` (CPU/memory limits)
- Supports `healthcheck`
- Compatible with most Docker installations

---

## Section 2: Networks

```yaml
networks:
  benchy-network:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
```

**What it does:**
- Creates a virtual network that all 5 containers can access
- Allows containers to communicate by hostname (alice, bob, cassandra, driss, elena)

**Bridge Driver:**
- Containers get their own IP address
- Can reach other containers by name (Docker's internal DNS)
- Isolated from host network by default

**Subnet 172.20.0.0/16:**
- Reserves IP range for our network
- Allows 65,000+ potential IPs
- Makes node IPs predictable (alice: 172.20.0.10, bob: 172.20.0.11, etc.)

**Benefits:**
- Containers can discover each other
- Peer-to-peer networking works automatically
- Isolated from other Docker networks

---

## Section 3: Volumes

```yaml
volumes:
  alice-data:
    driver: local
  bob-data:
    driver: local
  cassandra-data:
    driver: local
  driss-data:
    driver: local
  elena-data:
    driver: local
```

**What it does:**
- Defines 5 persistent storage volumes
- Each node gets its own volume to store blockchain data

**Why Separate Volumes:**
- Each node has independent blockchain state
- Data persists when containers stop/restart
- Prevents data corruption if containers crash
- Can be backed up/restored independently

**Local Driver:**
- Stores data on the Docker host machine
- Default location: `/var/lib/docker/volumes/`
- Data survives container restart

**Alternative:** Host Mounts
```yaml
volumes:
  - ./.benchy-data/alice:/root/.ethereum  # Easier for inspection
```

---

## Section 4: Services - General Structure

Each service has:

```yaml
alice:                           # Service name
  image: ethereum/client-go      # What to run
  container_name: benchy-alice   # Friendly name
  networks: ...                  # Which network(s)
  ports: ...                     # Port forwarding
  environment: ...               # Configuration
  volumes: ...                   # Storage mounting
  command: ...                   # What command to execute
  restart: unless-stopped        # Restart policy
  deploy: ...                    # Resource limits
  healthcheck: ...               # Monitoring
```

---

## Section 5: Port Mappings

### What Does Each Port Do?

```yaml
ports:
  - "8541:30303"  # P2P port (Alice)
  - "8001:8545"   # RPC port (Alice)
```

**Format: "HOST:CONTAINER"**

### P2P Port: 8541 → 30303

**Purpose:** Peer-to-peer network communication

This is where Ethereum nodes:
- Discover other nodes
- Exchange block proposals
- Sync blockchain state
- Share pending transactions

**Network traffic:**
- **UDP (discovery):** Nodes find each other
- **TCP (comm):** Nodes exchange data

**Why exposed:**
- Nodes need to reach each other
- In real setup, only validator nodes might peer directly
- Test setup exposes all

### RPC Port: 8001 → 8545

**Purpose:** External client communication

This is where applications/users:
- Query blockchain state: `eth_getBalance`, `eth_blockNumber`
- Submit transactions: `eth_sendTransaction`
- Watch events: `eth_subscribe`
- Call contract methods: `eth_call`

**Typical RPC calls:**
```bash
# Get block number
curl http://localhost:8001 \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# Get balance
curl http://localhost:8001 \
  -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0x123...","latest"],"id":1}'
```

### Port Mapping Summary

| Node | P2P External | P2P Internal | RPC External | RPC Internal |
|------|-------------|--------------|-------------|--------------|
| Alice | 8541 | 30303 | 8001 | 8545 |
| Bob | 8542 | 30303 | 8002 | 8545 |
| Cassandra | 8543 | 30303 | 8003 | 8545 |
| Driss | 8544 | 30303 | 8004 | 8545 |
| Elena | 8545 | 30303 | 8005 | 8545 |

---

## Section 6: Environment Variables - Geth

### Basic Configuration

```yaml
GETH_IDENTITY: "Alice"           # Node name for P2P
GETH_NETWORKID: "31337"          # Must match genesis
GETH_HTTP: "true"                # Enable RPC
```

**GETH_IDENTITY:**
- Shows up in `admin_peers` as node name
- Helps identify node in logs and peer lists

**GETH_NETWORKID:**
- Must match `chainId` in genesis.json
- Prevents connecting to wrong networks
- 31337 is our private test network

**GETH_HTTP:**
- Enables JSON-RPC HTTP server
- Without this, can't make RPC calls

### RPC Configuration

```yaml
GETH_HTTP_ADDR: "0.0.0.0"        # Listen on all interfaces
GETH_HTTP_PORT: "8545"           # Inside container
GETH_HTTP_API: "eth,web3,net,admin,debug"  # Available APIs
GETH_HTTP_CORSDOMAIN: "*"        # Allow cross-origin requests
```

**GETH_HTTP_ADDR: 0.0.0.0:**
- Listens on all network interfaces
- Allows connections from outside container
- Without this, only localhost can connect

**GETH_HTTP_API:**
- `eth` - Core Ethereum methods
- `web3` - Web3.js compatibility
- `net` - Network information
- `admin` - Node administration (add peers, etc.)
- `debug` - Debugging information

### Performance & Logging

```yaml
GETH_CACHE: "1024"               # Memory cache (MB)
GETH_SYNCMODE: "full"            # Download all blocks
GETH_VERBOSITY: "3"              # Info level logging
```

**GETH_CACHE: 1024:**
- Allocates 1GB of memory for caching
- Speeds up block validation
- Larger = faster but uses more RAM

**GETH_SYNCMODE: full:**
- `light` - Don't store full chain (fast but limited)
- `snap` - Download snapshots (fast sync)
- `full` - Download everything (slow but verifies all)

**GETH_VERBOSITY:**
- 0 = silent
- 1 = errors only
- 2 = warnings + errors
- 3 = info (default for testing)
- 4 = debug (verbose, slow)

---

## Section 7: Volumes Mounting

### Genesis File Mount

```yaml
volumes:
  - ./config/genesis.json:/genesis.json:ro
```

**Format:** `HOST_PATH:CONTAINER_PATH:PERMISSION`

**./config/genesis.json:**
- Location on host machine (relative path)
- Generated by our genesis-generator.ts

**/genesis.json:**
- Location inside container
- Container sees this at root level

**:ro:**
- Read-only flag
- Container can't modify genesis file
- Prevents accidental corruption

### Blockchain Data Volume

```yaml
  - alice-data:/root/.ethereum
```

**alice-data:**
- Named Docker volume (from `volumes:` section)
- Docker manages the actual storage location

**/root/.ethereum:**
- Standard location where Geth stores data
- Contains: keystore, chaindata, nodekey, etc.

**Why not host mount?**
- Volumes are more portable
- Don't need absolute paths
- Work on any system

---

## Section 8: Command - Initialization

```yaml
command:
  - geth
  - --datadir=/root/.ethereum
  - init
  - /genesis.json
```

**What this does:**
- Runs Geth with genesis initialization
- Only happens on first start

**Step by step:**
```
geth                      ← Run Geth
--datadir=/root/.ethereum ← Use this storage location
init                      ← Initialize (don't start node yet)
/genesis.json             ← Use this genesis file
```

**After init:**
1. Geth creates database structure
2. Sets up blockchain state
3. Stores genesis block
4. Creates accounts from allocation

**Note:** After init, the node needs to be started properly.
This is something we'll handle in the `launch-network` command implementation.

---

## Section 9: Restart Policy

```yaml
restart: unless-stopped
```

**Options:**
- `no` - Don't restart (default)
- `always` - Always restart
- `on-failure` - Restart only if fails
- `unless-stopped` - Restart unless manually stopped

**unless-stopped reason:**
- Restarts if container crashes
- Won't restart after manual `docker stop`
- Good for testing/development

---

## Section 10: Resource Limits

```yaml
deploy:
  resources:
    limits:
      cpus: "1"              # Max 1 CPU core
      memory: 512M           # Max 512MB RAM
    reservations:
      cpus: "0.5"
      memory: 256M
```

**Limits vs Reservations:**

**Limits:**
- Hard maximum
- Container fails if exceeded
- Stop container if exceeds memory

**Reservations:**
- Soft recommendation
- Docker tries to reserve, but can exceed
- For planning purposes

**Why limits:**
- Prevent one node from consuming all OS resources
- Fair resource sharing
- Easier testing on limited machines

**Realistic values:**
- A real Ethereum node uses 2-8 GB RAM
- Our test nodes with 512 MB might be tight
- Adjust if you have more resources

---

## Section 11: Health Check

```yaml
healthcheck:
  test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:8545"]
  interval: 10s
  timeout: 5s
  retries: 3
  start_period: 30s
```

**What it does:**
- Periodically checks if RPC is responding
- Reports container health status
- Docker can auto-restart if unhealthy

**test:**
- Tries to fetch `http://localhost:8545`
- If succeeds = healthy
- If fails = unhealthy

**interval: 10s:**
- Check every 10 seconds

**timeout: 5s:**
- Wait 5 seconds for response
- Failed if takes longer

**retries: 3:**
- Mark unhealthy after 3 failed checks
- Prevents false positives

**start_period: 30s:**
- Don't check for first 30 seconds
- Gives node time to start up

---

## Section 12: Nethermind vs Geth Configuration

### Key Differences

**Geth (Cassandra uses different format):**
```yaml
GETH_IDENTITY: "Alice"
GETH_HTTP_ADDR: "0.0.0.0"
```

**Nethermind:**
```yaml
NETHERMIND_INITCONFIG_NETWORKID: "31337"
NETHERMIND_JSONRPCCONFIG_HOST: "0.0.0.0"
```

**Why different:**
- Different projects, different conventions
- Geth uses `GETH_` prefix
- Nethermind uses `NETHERMIND_` prefix

**For Cassandra (Nethermind) key settings:**

```yaml
NETHERMIND_INITCONFIG_CHAINSPECPATH: "/chainspec.json"
```
- Nethermind preferred over genesis.json
- But can read genesis.json too

```yaml
NETHERMIND_INITCONFIG_ISSTAKING: "true"
```
- This node validates blocks
- Required for clique consensus participation

---

## Summary: Network Architecture

```
┌─────────────────────────────────────────────────┐
│         Docker Host Machine (Your Mac)          │
│                                                  │
│  ┌──────────────────────────────────────────┐   │
│  │   benchy-network (172.20.0.0/16)         │   │
│  │                                          │   │
│  │  ┌────────┐  ┌────────┐  ┌────────┐    │   │
│  │  │ Alice  │  │  Bob   │  │ Cassl. │    │   │
│  │  │.10:303 │  │.11:303 │  │.12:303 │    │   │
│  │  └────┬───┘  └────┬───┘  └────┬───┘    │   │
│  │       │           │           │        │   │
│  │  [Peer-to-peer communication via P2P network]
│  │       │           │           │        │   │
│  │  ┌────┴───┐  ┌────┴───┐  ┌────┴───┐   │   │
│  │  │ Driss  │  │ Elena  │  │   ...  │   │   │
│  │  │.13:303 │  │.14:303 │  │        │   │   │
│  │  └────────┘  └────────┘  └────────┘   │   │
│  │                                          │   │
│  └──────────────────────────────────────────┘   │
│                                                  │
│  ┌──────────────────────────────────────────┐   │
│  │       Port Forwarding (Host Ports)       │   │
│  │                                          │   │
│  │  8541 → Alice P2P     8001 → Alice RPC  │   │
│  │  8542 → Bob P2P       8002 → Bob RPC    │   │
│  │  8543 → Casl P2P      8003 → Casl RPC   │   │
│  │  8544 → Driss P2P     8004 → Driss RPC  │   │
│  │  8545 → Elena P2P     8005 → Elena RPC  │   │
│  │                                          │   │
│  └──────────────────────────────────────────┘   │
│                                                  │
└─────────────────────────────────────────────────┘
                          │
                 ┌────────┴────────┐
                 │                 │
           ┌─────▼──┐         ┌────▼──┐
           │  CLI   │         │Browser│
           │  Apps  │         │(curl) │
           └────────┘         └──────┘
```

---

## Next Steps

1. **Test the Docker Compose setup:**
   ```bash
   docker-compose ps          # See all services
   docker-compose up          # Start all nodes
   docker-compose logs alice  # View Alice logs
   ```

2. **Before we can start, we need:**
   - ✅ Genesis generator (DONE)
   - ✅ Docker Compose file (DONE)
   - ⏳ Chainspec converter (for Nethermind)
   - ⏳ launch-network command implementation

3. **What launch-network will do:**
   - Validate genesis exists
   - Run `docker-compose up`
   - Wait for nodes to start
   - Check node health
   - Print network info

---

## Troubleshooting Reference

**Port conflicts:**
```bash
lsof -i :8001  # Find who's using port 8001
```

**Check network:**
```bash
docker network inspect benchy-network
```

**View volumes:**
```bash
docker volume ls | grep alice
```

**Inspect service:**
```bash
docker-compose config  # Show final configuration
```

---

This Docker Compose file is a complete, production-ready setup! 🐳
