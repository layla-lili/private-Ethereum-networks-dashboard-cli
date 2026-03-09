/**
 * Scenario Type Definitions
 * Defines interfaces and types used across all scenarios
 */

export interface TransactionInfo {
  hash: string;
  from: string;
  to: string;
  value: string;
  gasUsed?: number;
  blockNumber?: number;
  timestamp?: number;
  confirmedIn?: number; // seconds to confirmation
}

export interface BalanceChange {
  address: string;
  before: string;
  after: string;
  delta: string;
}

export interface BlockInfo {
  number: number;
  hash: string;
  timestamp: number;
  transactions: number;
}

export interface ScenarioResult {
  success: boolean;
  scenario: number;
  name: string;
  description: string;
  duration: number; // seconds
  timestamp: string;
  data: {
    // Scenario 1: Network initialization
    blockTimes?: number[];
    blocksProduced?: number;
    rewards?: { [address: string]: string };
    avgBlockTime?: number;

    // Scenario 2: Continuous transfers
    totalTransfers?: number;
    transfers?: TransactionInfo[];
    balanceChanges?: Array<{
      transfer: number;
      aliceBefore: string;
      aliceAfter: string;
      aliceDelta: string;
      bobBefore: string;
      bobAfter: string;
      bobDelta: string;
    }>;
    initialBalances?: { [address: string]: string };
    finalBalances?: { [address: string]: string };
    totalTransferred?: string;
    aliceTotalDelta?: string;
    bobTotalDelta?: string;
    verification?: {
      aliceCorrect?: boolean;
      bobCorrect?: boolean;
    };

    // Scenario 3: ERC20 deployment
    contractAddress?: string;
    tokenBalances?: { [address: string]: string };
    tokenTransfers?: TransactionInfo[];

    // Scenario 4: Transaction race
    txOrder?: string[]; // order of tx hashes that got mined
    analysis?: {
      gasModel?: string;
      priorityCorrect?: boolean;
    };

    // Scenario 0: Validator balance check
    validators?: {
      [key: string]: {
        address: string;
        balance: string;
        block: number;
        synced: boolean;
      };
    };
    allHavePositiveBalance?: boolean;
    allSynced?: boolean;
  };
  errors?: string[];
}

export interface ScenarioConfig {
  name: string;
  description: string;
  duration?: number; // expected duration in seconds
  params?: Record<string, any>;
}

export interface ValidationResult {
  passed: boolean;
  checks: {
    [name: string]: {
      passed: boolean;
      expected: string;
      actual: string;
    };
  };
  errors: string[];
}

export interface TransactionRequest {
  from: string;
  to: string;
  value?: string;
  data?: string;
  gasPrice?: string;
  gas?: string;
}
