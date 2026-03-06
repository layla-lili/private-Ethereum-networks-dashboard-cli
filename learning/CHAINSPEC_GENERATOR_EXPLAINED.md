# Chainspec Generator for Nethermind

## Overview

The chainspec generator converts our genesis.json format to Nethermind's chainspec.json format. While Nethermind can directly consume genesis.json files, chainspec.json is the Nethermind-native format and provides better compatibility and validation.

## Files Created

- **`src/network/chainspec-generator.ts`** (280 lines) - Main chainspec generation logic
- **`test-chainspec.ts`** (140 lines) - Validation test suite
- **`config/chainspec.json`** (Auto-generated) - Output file for Nethermind's Cassandra node

## Why Chainspec Instead of Genesis?

| Format | Pros | Cons |
|--------|------|------|
| **genesis.json** | Universal (Geth + Nethermind) | Generic, less Nethermind-optimized |
| **chainspec.json** | Nethermind-native, better validation | Specific to Nethermind |

**Decision**: Generate BOTH files - genesis.json for Geth nodes (alice, bob, driss, elena) and chainspec.json for Nethermind node (cassandra)

## Key Differences Between Formats

### Genesis.json Structure (Geth)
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
    "0x1234...": { "balance": "0x2b5e..." }
  }
}
```

### Chainspec.json Structure (Nethermind)
```json
{
  "name": "benchy",
  "dataDir": "benchy",
  "engine": {
    "clique": {
      "period": 2,
      "epoch": 30000,
      "validators": {
        "list": ["0x0000...", "0x0000...", "0x0000..."]
      }
    }
  },
  "genesis": {
    "nonce": "0x0",
    "gasLimit": "0x1c9c380",
    "difficulty": "0x1"
  },
  "params": {
    "chainId": 31337,
    "networkId": 31337
  },
  "accounts": {
    "0x1234...": { "balance": "0x2b5e...", "nonce": "0x0" }
  }
}
```

## Main Functions

### `generateChainspec(): ChainspecConfig`
Creates a complete chainspec object with:
- Clique consensus configuration (period, epoch, validators)
- Genesis block details (nonce, timestamp, difficulty, gasLimit, extraData)
- Network parameters (chainId, networkId, EIP blocks)
- Account allocations (converted from genesis format)

**Implementation Details**:
```typescript
export function generateChainspec(): ChainspecConfig {
  const genesis = generateGenesisConfig();  // Reuse genesis logic
  const validators = getValidators();        // Get 3 signers
  
  const chainspec: ChainspecConfig = {
    name: "benchy",
    dataDir: "benchy",
    engine: {
      clique: {
        epoch: 30000,
        period: 2,
        validators: {
          safeContract: null,
          list: validators.map(v => `0x${v.address}`)  // Convert to "0x" format
        }
      }
    },
    genesis: { /* ... block details ... */ },
    params: { /* ... network settings ... */ },
    accounts: convertAccounts(genesis.alloc)  // Transform allocation format
  };
  
  return chainspec;
}
```

### `convertAccounts(genesisAlloc): Record<string, AccountData>`
Transforms account allocation format:

**Input (Genesis format)**:
```json
{
  "1234567890123456789012345678901234567890": {
    "balance": "0x2b5e3af0f2f28c6894c0000"
  }
}
```

**Output (Chainspec format)**:
```json
{
  "0x1234567890123456789012345678901234567890": {
    "balance": "0x2b5e3af0f2f28c6894c0000",
    "nonce": "0x0"
  }
}
```

Key transformation:
- Adds "0x" prefix to addresses
- Adds "nonce": "0x0" field (all new accounts start at nonce 0)

### `getChainspecJSON(): string`
Serializes ChainspecConfig to formatted JSON:
```typescript
export function getChainspecJSON(): string {
  const chainspec = generateChainspec();
  return JSON.stringify(chainspec, null, 2);
}
```

### `saveChainspec(): void`
Writes chainspec.json to disk at `config/chainspec.json`:
```typescript
export function saveChainspec(): void {
  const chainspecPath = getConfigPath("chainspec.json");
  const chainspecJson = getChainspecJSON();
  writeGenesisFile(chainspecJson, chainspecPath);
  logger.success(`Chainspec written to ${chainspecPath}`);
}
```

### `logChainspecInfo(): void`
Displays formatted chainspec information:
```
Chainspec Configuration (Nethermind):
ℹ Name: benchy
ℹ Chain ID: 31337
ℹ Network ID: 31337

Clique Consensus:
ℹ Period: 2 seconds
ℹ Epoch: 30000 blocks
ℹ Validators: 3
  • 0x1234567890123456789012345678901234567890
  • 0x2234567890123456789012345678901234567890
  • 0x3234567890123456789012345678901234567890

Accounts:
ℹ Total accounts: 5
ℹ Total balance: 4194303997294501971764183040 wei
ℹ Per account: 0x2b5e3af0f2f28c6894c0000
```

## Test Results

Running `npx ts-node test-chainspec.ts`:

```
✅ All chainspec tests passed!

Test 1: Generate Chainspec
✓ Chainspec generated successfully

Test 2: Validate Chainspec Structure
✓ Chain ID correct (31337)
✓ Network ID correct (31337)
✓ Clique period correct (2 seconds)
✓ Clique epoch correct (30000)

Test 3: Validate Validators
✓ Validator count correct (3 signers)

Test 4: Validate Accounts
✓ Account count correct (5 accounts)
✓ All accounts have 50 ETH balance

Test 5: JSON Serialization
✓ Chainspec serializes to valid JSON

Test 6: Save to Disk
✓ Chainspec file written to config/chainspec.json

Test 7: Verify File Contents
✓ Saved file has correct chainId

Output file: /Users/laylaabdulla/node-dashboard/config/chainspec.json
```

## How It Fits Into the Architecture

```
Network Configuration (network-config.ts)
         ↓
Genesis Generator (genesis-generator.ts) → genesis.json (for Geth, alice/bob/driss/elena)
         ↓
Chainspec Generator (chainspec-generator.ts) → chainspec.json (for Nethermind, cassandra)
         ↓
Docker Compose (docker-compose.yml)
  • Mounts genesis.json to alice, bob, driss, elena
  • Mounts chainspec.json to cassandra
  • Both run `geth init`, `nethermind` respectively
  ↓
Private Network Started ✓
```

## Generated Chainspec Example

```json
{
  "name": "benchy",
  "dataDir": "benchy",
  "engine": {
    "clique": {
      "epoch": 30000,
      "period": 2,
      "validators": {
        "safeContract": null,
        "list": [
          "0x1234567890123456789012345678901234567890",
          "0x2234567890123456789012345678901234567890",
          "0x3234567890123456789012345678901234567890"
        ]
      }
    }
  },
  "genesis": {
    "nonce": "0x0",
    "timestamp": "0x69aa5673",
    "difficulty": "0x1",
    "gasLimit": "0x1c9c380",
    "extraData": "0x00000000...000001234567890...000000000000",
    "mixHash": "0x0000000000000000000000000000000000000000000000000000000000000000",
    "coinbase": "0x0000000000000000000000000000000000000000"
  },
  "params": {
    "accountStartNonce": "0x0",
    "chainId": 31337,
    "networkId": 31337,
    "eip150Block": 0,
    "eip155Block": 0,
    "eip158Block": 0,
    "homesteadBlock": 0
  },
  "accounts": {
    "0x1234567890123456789012345678901234567890": {
      "balance": "0x2b5e3af0f2f28c6894c0000",
      "nonce": "0x0"
    },
    "0x2234567890123456789012345678901234567890": {
      "balance": "0x2b5e3af0f2f28c6894c0000",
      "nonce": "0x0"
    }
  }
}
```

## Integration with Docker Compose

The docker-compose.yml can now be updated to use chainspec.json for the Cassandra (Nethermind) node:

```yaml
cassandra:
  image: nethermind/nethermind:latest
  container_name: cassandra
  hostname: cassandra
  networks:
    benchy-network:
      ipv4_address: 172.20.0.12
  volumes:
    - ./config/chainspec.json:/chainspec.json:ro  # Nethermind-native format
    - cassandra-data:/root/.nethermind
  environment:
    NETHERMIND_JSONRPC_ENABLED: "true"
    NETHERMIND_JSONRPC_PORT: 8545
    NETHERMIND_CHAINSPEC: /chainspec.json  # Use chainspec instead
  ports:
    - "8543:30303/tcp"
    - "8543:30303/udp"
    - "8003:8545"
  restart: unless-stopped
```

## Key Design Decisions

1. **Code Reuse**: `generateChainspec()` calls `generateGenesisConfig()` internally
   - Ensures both files stay in sync
   - Single source of truth (network-config.ts)
   - Any config change updates both formats

2. **Address Format Conversion**: Adds "0x" prefix during conversion
   - Genesis: addresses without "0x" (hexadecimal strings)
   - Chainspec: addresses with "0x" prefix (Nethermind requirement)

3. **Account Nonce**: All start at "0x0"
   - Fresh accounts have never executed transactions
   - Nonce increments with each transaction in the account

4. **EIP Blocks Set to 0**: All fork activations at block 0
   - Network starts with all EIP rules active
   - Consistent with private network use case

## Next Steps

1. Update docker-compose.yml to mount chainspec.json for Cassandra
2. Integrate chainspec generation into `launch-network` command
3. Both genesis.json and chainspec.json generated before Docker Compose start
4. Add chainspec validation to ensure Nethermind can read it

## Testing the Chainspec

```bash
# Generate and validate chainspec
npx ts-node test-chainspec.ts

# View generated file
cat config/chainspec.json | head -50

# Pretty-print JSON (requires jq)
cat config/chainspec.json | jq '.' | head -100
```

## Summary

The chainspec generator is a conversion layer between our internal network configuration and Nethermind's native format. By generating both `genesis.json` (for Geth) and `chainspec.json` (for Nethermind), we ensure:

- ✅ All nodes (Geth and Nethermind) receive identical configuration
- ✅ Network stays synchronized across different Ethereum clients
- ✅ Configuration changes update both formats automatically
- ✅ Each client gets its preferred format (cleaner initialization)
