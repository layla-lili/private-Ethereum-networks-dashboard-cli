/**
 * Type definitions for monitoring
 */

export interface BlockInfo {
  height: number;
  hash: string;
  timestamp: number;
  miner: string;
  gasUsed: string;
  txCount: number;
}

export type SyncStatus = "SYNCED" | "SYNCING" | "OUT_OF_SYNC";

export interface PeerInfo {
  nodeId: string;
  name: string;
  remoteAddress: string;
  ethVersion: string;
  latency: number;
}

export interface PeerGraph {
  [nodeName: string]: string[];
}

export interface BalanceInfo {
  address: string;
  balanceWei: string;
  balanceEth: string;
  transactions: number;
  lastUpdate: number;
}

export interface MempoolStats {
  pending: number;
  queued: number;
  totalGasPending: string;
  avgGasPrice: string;
}

export interface TransactionInfo {
  hash: string;
  status: "PENDING" | "MINED" | "FAILED";
  from: string;
  to: string;
  value: string;
  gasPrice: string;
  block: number | null;
  confirmations: number;
}

export interface ResourceMetrics {
  cpuUsage: number;
  memoryUsage: number;
  memoryLimit: number;
  diskUsage: number;
  networkIn: number;
  networkOut: number;
}

export interface MetricsTimeseries {
  [nodeName: string]: Array<
    {
      timestamp: number;
    } & ResourceMetrics
  >;
}

export interface NodeData {
  name: string;
  blocks: BlockInfo;
  peers: PeerInfo[];
  balance: BalanceInfo;
  mempool: MempoolStats;
  resources: ResourceMetrics;
}

export interface NetworkData {
  nodes: NodeData[];
  timestamp: number;
}
