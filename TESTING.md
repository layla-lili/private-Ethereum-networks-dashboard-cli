# Testing & Validation Guide

This guide provides step-by-step instructions for validating Benchy functionality as each feature is implemented.

---

## Quick Validation Checklist

**After Phase 1 (Core Infrastructure)**:
```bash
npm run build
npm run start:cli -- launch-network
# Verify 5 nodes start
docker ps | grep benchy
# Verify consensus
npm run start:cli -- infos
# Verify balances are 50 ETH each
```

**After Phase 2 (Monitoring)**:
```bash
npm run start:cli -- infos -u 5
# Verify real-time updates every 5 seconds
npm run start:cli -- logs Alice
# Verify logs appear
```

**After Phase 3 (Scenarios)**:
```bash
npm run start:cli -- scenario 1
npm run start:cli -- scenario 2
npm run start:cli -- scenario 3
npm run start:cli -- scenario 4
# All should pass
```

**After Phase 4 (Failure)**:
```bash
npm run start:cli -- temporary-failure Alice
# Verify Alice stops, restarts, and re-syncs
```

---

## Phase 1: Core Infrastructure Testing

### Test 1.1: Project Builds

**Command**:
```bash
npm install
npm run build
```

**Expected**:
- ✅ No TypeScript errors
- ✅ `dist/` folder created
- ✅ JavaScript files compiled from TypeScript

**Verification**:
```bash
ls dist/cli/index.js
# Should exist
```

---

### Test 1.2: CLI Help Works

**Command**:
```bash
npm run start:cli -- --help
```

**Expected Output**:
```
Usage: benchy [options] [command]

Ethereum network dashboard and benchmarking tool

Options:
  -v, --version            output the version number
  -h, --help              display help for command

Commands:
  launch-network          Launch a 5-node Ethereum network
  infos                  Display node information
  scenario <number>      Run test scenario
  temporary-failure <n>  Stop node for 40 seconds
  stop                   Shutdown network
  logs <node>            View node logs
  help [command]         display help for command
```

---

### Test 1.3: Network Launch

**Prerequisites**:
- Docker is running
- Port 8001-8005 are free
- Port 8541-8545 are free
- ~2GB disk space available

**Command**:
```bash
npm run start:cli -- launch-network
```

**Timeline**:
- 0-5s: Creating network
- 5-10s: Generating genesis
- 10-45s: Starting containers
- 45-60s: Waiting for peer discovery

**Expected Output**:
```
✓ Creating network 'benchy-network'...
✓ Generating genesis.json...
✓ Starting Alice (Geth, Validator)...
✓ Starting Bob (Geth, Validator)...
✓ Starting Cassandra (Nethermind, Validator)...
✓ Starting Driss (Geth, Non-validator)...
✓ Starting Elena (Geth, Non-validator)...
✓ Waiting for nodes to sync...
✓ Verifying peer discovery...
✓ Network ready!

5 nodes running:
  Alice     (Validator) - RPC: http://localhost:8001
  Bob       (Validator) - RPC: http://localhost:8002
  Cassandra (Validator) - RPC: http://localhost:8003
  Driss     (Non-Val)   - RPC: http://localhost:8004
  Elena     (Non-Val)   - RPC: http://localhost:8005
```

**Manual Verification**:

1. **Check Docker containers**:
   ```bash
   docker ps | grep benchy
   # Should show 5 containers running
   ```

2. **Check RPC endpoints**:
   ```bash
   curl -s http://localhost:8001 \
     -H "Content-Type: application/json" \
     -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
     | jq .result
   # Should show hex block number like "0x1"
   ```

3. **Check all nodes responding**:
   ```bash
   for port in 8001 8002 8003 8004 8005; do
     echo "Port $port:"
     curl -s http://localhost:$port \
       -H "Content-Type: application/json" \
       -d '{"jsonrpc":"2.0","method":"net_version","params":[],"id":1}' \
       | jq .result
   done
   # All should return network ID "31337"
   ```

4. **Check peer count**:
   ```bash
   curl -s http://localhost:8001 \
     -H "Content-Type: application/json" \
     -d '{"jsonrpc":"2.0","method":"net_peerCount","params":[],"id":1}' \
     | jq .result
   # Should be "0x4" (4 peers for 5-node network)
   ```

5. **Check initial balances**:
   ```bash
   # Get Alice's address from config
   ALICE_ADDRESS="0x1234..." # from config/nodes-config.json
   
   curl -s http://localhost:8001 \
     -H "Content-Type: application/json" \
     -d "{\"jsonrpc\":\"2.0\",\"method\":\"eth_getBalance\",\"params\":[\"$ALICE_ADDRESS\",\"latest\"],\"id\":1}" \
     | jq .result
   # Should return 50 ETH in wei (0x2b5e3af0f2f28c6894c0000)
   ```

---

### Test 1.4: Network Stop

**Command**:
```bash
npm run start:cli -- stop
```

**Expected**:
```
✓ Stopping containers...
✓ Removing containers...
✓ Removing network...
✓ Network stopped
```

**Verification**:
```bash
docker ps | grep benchy
# Should show nothing (containers stopped)

docker network ls | grep benchy
# Should show nothing (network removed)
```

---

## Phase 2: Monitoring Testing

### Test 2.1: Single Infos Snapshot

**Setup**:
```bash
npm run start:cli -- launch-network
# Wait for network ready
```

**Command**:
```bash
npm run start:cli -- infos
```

**Expected Output** (example):
```
╔══════════════════════════════════════════════════════════════╗
║                 ETHEREUM NETWORK STATUS                      ║
╚══════════════════════════════════════════════════════════════╝

NODE: Alice (Validator)
  Block Height:        5
  Block Hash:          0x3f2a...8e9b
  Block Timestamp:     1709635200
  Peers Connected:     4
  Peer List:           [Bob, Cassandra, Driss, Elena]
  Mempool (pending):   0 transactions
  ETH Balance:         50.0 ETH
  Address:             0x1234...5678
  CPU Usage:           8.2%
  Memory Usage:        340 MB

NODE: Bob (Validator)
  Block Height:        5
  Block Hash:          0x3f2a...8e9b
  ...

[Cassandra, Driss, Elena...]

NETWORK HEALTH:
  Total Peers:     20 (fully connected)
  Network Status:  ✓ HEALTHY
  Consensus:       ✓ ALL SYNCED
  Block Time:      ~11.3 seconds
```

**Validations**:
- [ ] All 5 nodes listed
- [ ] All at same block height
- [ ] All have same block hash
- [ ] 4 peers each (fully connected)
- [ ] 50 ETH balance on each
- [ ] CPU/Memory values reasonable
- [ ] Network shows HEALTHY
- [ ] Consensus shows ALL SYNCED

---

### Test 2.2: Continuous Monitoring

**Command**:
```bash
npm run start:cli -- infos -u 5
```

**Expected**:
- Initial output same as Test 2.1
- Every 5 seconds, screen updates
- Block height incrementing
- New block hashes as blocks are mined
- Same data continuously updating

**Validation** (watch for 30 seconds):
- [ ] Block height increases every ~12 seconds
- [ ] All nodes stay in sync (same height + hash)
- [ ] Peer count stable at 4
- [ ] Balances unchanged (no transactions)
- [ ] CPU/Memory stable

**Stop with**: `Ctrl+C`

---

### Test 2.3: Logs Command

**Command**:
```bash
npm run start:cli -- logs Alice
```

**Expected Output** (Geth logs):
```
INFO [03-05|14:23:45.123] Started P2P networking                   instance=Geth/v...
INFO [03-05|14:23:46.234] Importing new chain segment              blocks=1 txs=0 mgas=0.000
INFO [03-05|14:23:48.345] Sealing block                            number=1 sealer=...
INFO [03-05|14:23:49.456] Successfully sealed new block            number=1 hash=0x3f2...
```

**Validations**:
- [ ] Output shows node logs
- [ ] P2P networking messages visible
- [ ] Block sealing messages appear
- [ ] No error messages
- [ ] Formatting is readable

**Try other nodes**:
```bash
npm run start:cli -- logs Bob
npm run start:cli -- logs Cassandra   # Nethermind format different
npm run start:cli -- logs Driss
npm run start:cli -- logs Elena
```

---

## Phase 3: Scenario Testing

### Test 3.1: Scenario 1 - Network Initialization

**Setup**:
```bash
npm run start:cli -- launch-network
# Wait ~60 seconds for network stabilization
```

**Command**:
```bash
npm run start:cli -- scenario 1
```

**Expected Output**:
```
Running Scenario 1: Network Initialization
  ✓ All 5 nodes responding
  ✓ Consensus verified (all at block X)
  ✓ Waiting 3 blocks for validator rewards...
  
  Block 1 sealed by: Alice
  Block 2 sealed by: Bob
  Block 3 sealed by: Cassandra

  VALIDATOR REWARDS:
    Alice:     50.0 ETH → 51.5 ETH (block reward)
    Bob:       50.0 ETH → 51.5 ETH
    Cassandra: 50.0 ETH → 51.5 ETH
    Driss:     50.0 ETH (no reward, not validator)
    Elena:     50.0 ETH (no reward, not validator)

Scenario 1: PASSED ✓
```

**Manual Verification**:
```bash
# Check balances increased
npm run start:cli -- infos | grep "ETH Balance"
# Should show ~51.5 ETH for validators, 50 for non-validators
```

---

### Test 3.2: Scenario 2 - Continuous Transfers

**Setup**:
```bash
npm run start:cli -- launch-network
# Wait for network ready
npm run start:cli -- scenario 1   # Do initialization first
```

**Command**:
```bash
npm run start:cli -- scenario 2
```

**Expected Output**:
```
Running Scenario 2: Continuous Transfers
  Alice → Bob: 0.1 ETH every 10 seconds (60 seconds)

  Transfer 1/6...
    TX Hash:  0x9f2e...7a1c
    Block:    12 (confirmed in 11.5 sec)
    Alice:    51.5 ETH → 51.399 ETH
    Bob:      51.5 ETH → 51.600 ETH

  Transfer 2/6...
    TX Hash:  0x2f3a...8b2d
    Block:    23
    Alice:    51.399 ETH → 51.298 ETH
    Bob:      51.600 ETH → 51.700 ETH

  [... transfers 3-6 ...]

FINAL BALANCES:
  Alice:  51.0 ETH (sent 0.6 ETH + paid ~0.01 ETH gas)
  Bob:    52.1 ETH (received 0.6 ETH)

Scenario 2: PASSED ✓
```

**Timing**:
- Should take ~60 seconds total
- 6 transfers × 10 seconds = 60 seconds

**Manual Verification**:
```bash
# Query final balances using RPC
curl -s http://localhost:8001 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0x<alice_addr>","latest"],"id":1}' \
  | jq '.result' | numfmt --to=iec-i --suffix=B
# Should be ~1 ETH less than before
```

---

### Test 3.3: Scenario 3 - ERC20 Deployment

**Setup**:
```bash
npm run start:cli -- launch-network
npm run start:cli -- scenario 1  # Initialize first
```

**Command**:
```bash
npm run start:cli -- scenario 3
```

**Expected Output**:
```
Running Scenario 3: ERC20 Smart Contract
  Deploying ERC20 contract (BY token, 3000 supply)...
    TX Hash:      0x4c6f...9e3b
    Contract:     0xabcd...ef01
    Deployed in:  Block 15
    Gas used:     856,000

  Transferring 1000 BY tokens to Driss...
    TX Hash: 0x5d7g...0f4c
    Mined in block 26

  Transferring 1000 BY tokens to Elena...
    TX Hash: 0x6e8h...1g5d
    Mined in block 37

  FINAL TOKEN BALANCES:
    Cassandra: 1000 BY (treasury)
    Driss:     1000 BY
    Elena:     1000 BY
    Total:     3000 BY ✓

  Contract verified at: 0xabcd...ef01

Scenario 3: PASSED ✓
```

**Timing**:
- Should take ~60-90 seconds
- Contract deployment: ~12 sec
- Transfer 1: ~12 sec
- Transfer 2: ~12 sec

**Manual Verification**:
```bash
# Call balanceOf on contract
ETH_ADDRESS="0xabcd...ef01"  # From output
DRISS_ADDR="0x..."           # From config

# Get Driss balance via eth_call (read-only)
curl -s http://localhost:8001 \
  -H "Content-Type: application/json" \
  -d "{
    \"jsonrpc\":\"2.0\",
    \"method\":\"eth_call\",
    \"params\":[{
      \"to\":\"$ETH_ADDRESS\",
      \"data\":\"0x70a08231000000000000000000000000$DRISS_ADDR\"
    }, \"latest\"],
    \"id\":1
  }" | jq '.result' | python3 -c "import sys; print(int(sys.stdin.read().strip(), 16))"
# Should output 1000
```

---

### Test 3.4: Scenario 4 - Transaction Race

**Setup**:
```bash
npm run start:cli -- launch-network
npm run start:cli -- scenario 1  # Initialize
```

**Command**:
```bash
npm run start:cli -- scenario 4
```

**Expected Output**:
```
Running Scenario 4: Transaction Race
  Cassandra's balance: 52.5 ETH

  Sending TX1: 1.0 ETH to Driss
    Hash:     0x7f9i...2h6e
    Nonce:    5
    GasPrice: 20 Gwei

  Sending TX2: 1.0 ETH to Elena (with priority)
    Hash:     0x8g0j...3i7f
    Nonce:    6
    GasPrice: 35 Gwei (higher)

  [Monitoring blocks...]

  BLOCK 20:
    ✓ TX2 mined first (higher gas price won!)
    Elena: 51.5 ETH → 52.5 ETH

  BLOCK 31:
    ✓ TX1 mined after
    Driss: 51.5 ETH → 52.5 ETH

  ANALYSIS:
    - TX Ordering: Fee-based (higher gas first)
    - Race Winner: TX2 (35 Gwei > 20 Gwei)
    - Both confirmed: ✓
    - Final balance check: Cassandra 50.5 ETH ✓

Scenario 4: PASSED ✓
```

**Analysis**:
- [ ] TX2 mined before TX1 (higher gas price)
- [ ] Both transactions eventually included
- [ ] No double spending
- [ ] Final balances correct

---

## Phase 4: Failure Injection Testing

### Test 4.1: Temporary Failure - Alice

**Setup**:
```bash
npm run start:cli -- launch-network
npm run start:cli -- scenario 1
```

**Command**:
```bash
npm run start:cli -- temporary-failure Alice
```

**Timeline**:

**T=0-2s**: Stopping Alice
```
Stopping Alice container...
```

**T=2-5s**: Offline
```
Alice is OFFLINE
```

**T=5-40s**: Running scenarios without Alice
```
Monitoring network without Alice:
  Block 20: Bob sealing
  Block 31: Cassandra sealing
  Alice: OFFLINE
  Peer count on Bob: 3 (Cassandra, Driss, Elena)
```

**T=40s+**: Restarting Alice
```
Restarting Alice container...
```

**T=42-60s**: Re-syncing
```
Alice is coming back online...
Alice syncing: block 20/35 (57%)
Alice syncing: block 25/35 (71%)
Alice syncing: block 30/35 (86%)
Alice syncing: block 35/35 (100%) ✓
Alice is back in sync!
✓ Peer reconnected: Bob, Cassandra, Driss, Elena
✓ Alice is SYNCED
```

**Expected Output**:
```
Starting temporary failure: Alice
  • Stopping Alice (40 second outage)...        ✓
  • Alice is offline
  • Waiting 40 seconds...                        (time progressing)
  • Restarting Alice...                          ✓
  • Waiting for re-sync...
  • Alice is synced and healthy
  ✓ Temporary failure completed

Node Alice recovery:
  Offline duration: 40 seconds
  Re-sync time: ~15 seconds
  Final state: SYNCED ✓
```

**Manual Verification**:
```bash
# Before failure
npm run start:cli -- infos | grep "Alice"
# Shows: Alice at block 35, 4 peers

# During failure (run in separate terminal)
npm run start:cli -- infos | grep "Alice"
# Shows: Alice unreachable or offline

# After recovery
npm run start:cli -- infos | grep "Alice"
# Shows: Alice back at same block as others, 4 peers
```

---

### Test 4.2: Multiple Failures

**Command** (run sequentially):
```bash
npm run start:cli -- temporary-failure Bob
# Wait for recovery
npm run start:cli -- temporary-failure Cassandra
# Wait for recovery
npm run start:cli -- temporary-failure Driss
```

**Expected**:
- Each node recovers independently
- Network continues consensusing
- No data corruption

---

## End-to-End Workflow Test

### Complete Test Sequence (30 minutes)

```bash
# 1. Start fresh
docker ps | grep benchy
# Should be empty

# 2. Launch network
npm run start:cli -- launch-network
# Wait until "Network ready"
# Check: docker ps | grep benchy (5 running)

# 3. Initial monitoring
npm run start:cli -- infos
# Verify: 5 nodes, 4 peers each, 50 ETH each, HEALTHY

# 4. Run scenario 1
npm run start:cli -- scenario 1
# Verify: PASSED, validator rewards distributed

# 5. Run scenario 2
npm run start:cli -- scenario 2
# Verify: PASSED, 6 transfers completed

# 6. Run scenario 3
npm run start:cli -- scenario 3
# Verify: PASSED, ERC20 deployed and distributed

# 7. Run scenario 4
npm run start:cli -- scenario 4
# Verify: PASSED, transaction race analyzed

# 8. Continuous monitoring
npm run start:cli -- infos -u 10
# Watch for 30 seconds
# Verify: Block height increasing, no consensus divergence

# 9. Failure injection
npm run start:cli -- temporary-failure Alice
# Wait for recovery
# Verify: Alice syncs successfully

# 10. Final status
npm run start:cli -- infos
# Verify: All nodes synced, network healthy, no data loss

# 11. Cleanup
npm run start:cli -- stop
# Verify: All containers stopped, network removed
```

**Success Criteria**:
- ✅ All commands completed without errors
- ✅ All scenarios passed
- ✅ Network recovered from failure
- ✅ No data corruption
- ✅ Clean shutdown

---

## Regression Testing

After any code changes, run this quick test:

```bash
npm test                    # Unit tests
npm run test:integration   # Integration tests
npm run test:docker        # Docker tests

# Then manual:
npm run build
npm run start:cli -- launch-network
npm run start:cli -- infos
npm run start:cli -- scenario 1
npm run start:cli -- stop
```

---

## Known Issues & Workarounds

### Issue: Port Already in Use

**Symptom**: `Error: listen EADDRINUSE :::8001`

**Workaround**:
```bash
lsof -i :8001
kill -9 <PID>
npm run start:cli -- launch-network
```

### Issue: Docker Image Not Found

**Symptom**: `Error response from daemon: image not found`

**Workaround**:
```bash
docker pull ethereum/client-go:latest
docker pull nethermind/nethermind:latest
npm run start:cli -- launch-network
```

### Issue: Nodes Not Peering

**Symptom**: `Peer count: 0` on all nodes

**Workaround**:
```bash
npm run start:cli -- stop
npm run start:cli -- launch-network
# Wait longer for peering (~60 seconds)
```

---

This testing guide ensures comprehensive validation of Benchy at each development stage.
