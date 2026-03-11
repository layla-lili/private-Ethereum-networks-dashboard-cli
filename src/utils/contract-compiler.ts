/**
 * Contract Compiler Utility
 * Compiles Solidity contracts using solc
 */

import fs from "fs";
import path from "path";
import solc from "solc";

export interface CompiledContract {
  abi: any[];
  bytecode: string;
  name: string;
}

export async function compileContract(
  contractName: string,
): Promise<CompiledContract> {
  try {
    // Read contract file (from src/contracts, not dist/contracts)
    const contractPath = path.join(
      __dirname,
      "..",
      "..",
      "src",
      "contracts",
      `${contractName}.sol`,
    );
    const source = fs.readFileSync(contractPath, "utf-8");

    // Prepare input
    const input = {
      language: "Solidity",
      sources: {
        [`${contractName}.sol`]: {
          content: source,
        },
      },
      settings: {
        evmVersion: "paris",
        outputSelection: {
          "*": {
            "*": ["abi", "evm.bytecode"],
          },
        },
      },
    };

    // Compile
    const output = JSON.parse(solc.compile(JSON.stringify(input)) || "{}");

    // Check for compilation errors
    if (
      output.errors &&
      output.errors.some((e: any) => e.severity === "error")
    ) {
      const errors = output.errors
        .filter((e: any) => e.severity === "error")
        .map((e: any) => e.message)
        .join("\n");
      throw new Error(`Compilation failed:\n${errors}`);
    }

    // Extract compiled contract
    const contract = output.contracts[`${contractName}.sol`][contractName];

    if (!contract) {
      throw new Error(
        `Contract ${contractName} not found in compilation output`,
      );
    }

    const bytecode = contract.evm.bytecode.object;
    const abi = contract.abi;

    if (!bytecode) {
      throw new Error(`No bytecode generated for ${contractName}`);
    }

    return {
      name: contractName,
      abi,
      bytecode,
    };
  } catch (error) {
    throw new Error(
      `Failed to compile contract ${contractName}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export function encodeConstructorParams(abi: any[], params: any[]): string {
  // Find constructor in ABI
  const constructor = abi.find((item) => item.type === "constructor");

  if (!constructor) {
    return ""; // No constructor params
  }

  // Simple encoding for uint256 params
  // For now, just handle uint256 (common case)
  let encoded = "";
  for (const param of params) {
    let value = param;
    if (typeof param === "string" && !param.startsWith("0x")) {
      value = parseInt(param, 10);
    }
    // Pad to 32 bytes (64 hex chars)
    encoded += value.toString(16).padStart(64, "0");
  }

  return encoded;
}
