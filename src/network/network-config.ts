/**
 * Network Configuration
 * Defines the 5 Ethereum nodes for the private network
 */

export interface NodeConfig {
  name: string; // Alice, Bob, Cassandra, Driss, Elena
  client: "geth" | "nethermind"; // Client implementation
  isValidator: boolean; // Validator in clique consensus
  p2pPort: number; // P2P discovery port (8541-8545)
  rpcPort: number; // HTTP RPC port (8001-8005)
  address: string; // Ethereum address (no 0x prefix in genesis)
  privateKey: string; // Private key for signing (no 0x prefix)
  rpc: string; // RPC endpoint (computed)
  containerId: string; // Docker container ID (computed)
}

/**
 * Network node definitions
 * 3 validators (Alice, Bob, Cassandra) + 2 non-validators (Driss, Elena)
 */
export const NETWORK_NODES: NodeConfig[] = [
  {
    name: "Alice",
    client: "geth",
    isValidator: true,
    p2pPort: 8541,
    rpcPort: 8001,
    // Address and private key for Alice (deterministic for testing)
    address: "0x1234567890123456789012345678901234567890",
    privateKey:
      "0x1111111111111111111111111111111111111111111111111111111111111111",
    rpc: "http://localhost:8001",
    containerId: "benchy-alice",
  },
  {
    name: "Bob",
    client: "geth",
    isValidator: true,
    p2pPort: 8542,
    rpcPort: 8002,
    address: "0x2234567890123456789012345678901234567890",
    privateKey:
      "0x2222222222222222222222222222222222222222222222222222222222222222",
    rpc: "http://localhost:8002",
    containerId: "benchy-bob",
  },
  {
    name: "Cassandra",
    client: "nethermind",
    isValidator: true,
    p2pPort: 8543,
    rpcPort: 8003,
    address: "0x3234567890123456789012345678901234567890",
    privateKey:
      "0x3333333333333333333333333333333333333333333333333333333333333333",
    rpc: "http://localhost:8003",
    containerId: "benchy-cassandra",
  },
  {
    name: "Driss",
    client: "geth",
    isValidator: false,
    p2pPort: 8544,
    rpcPort: 8004,
    address: "0x4234567890123456789012345678901234567890",
    privateKey:
      "0x4444444444444444444444444444444444444444444444444444444444444444",
    rpc: "http://localhost:8004",
    containerId: "benchy-driss",
  },
  {
    name: "Elena",
    client: "geth",
    isValidator: false,
    p2pPort: 8545,
    rpcPort: 8005,
    address: "0x5234567890123456789012345678901234567890",
    privateKey:
      "0x5555555555555555555555555555555555555555555555555555555555555555",
    rpc: "http://localhost:8005",
    containerId: "benchy-elena",
  },
];

/**
 * Network configuration parameters
 */
export const NETWORK_CONFIG = {
  chainId: 31337,
  networkId: 31337,
  // Clique consensus parameters
  clique: {
    period: 2, // Seconds between blocks
    epoch: 30000, // Epoch length (recalculate signers)
  },
  // Gas configuration
  gasLimit: "0x1c9c380", // 30,000,000 wei
  gasPrice: "0x1", // Minimum gas price
  difficulty: "0x1", // Ignored in clique, but required
  // Initial balance per account (in wei)
  // 50 ETH = 50 * 10^18 wei = 0x2b5e3af0f2f28c6894c0000
  initialBalance: "0x2b5e3af0f2f28c6894c0000",
  // Timestamp for genesis block
  timestamp: Math.floor(Date.now() / 1000),
};

/**
 * Get validator nodes (for clique signer list)
 */
export function getValidators(): NodeConfig[] {
  return NETWORK_NODES.filter((node) => node.isValidator);
}

/**
 * Get all nodes
 */
export function getAllNodes(): NodeConfig[] {
  return NETWORK_NODES;
}

/**
 * Get node by name
 */
export function getNodeByName(name: string): NodeConfig | undefined {
  return NETWORK_NODES.find((node) => node.name === name);
}

/**
 * Get node by port
 */
export function getNodeByRpcPort(port: number): NodeConfig | undefined {
  return NETWORK_NODES.find((node) => node.rpcPort === port);
}
