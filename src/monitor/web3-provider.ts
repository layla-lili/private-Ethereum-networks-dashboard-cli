/**
 * Web3 Provider - Handles ethers.js setup and RPC calls
 */

import { JsonRpcProvider } from "ethers";

const providers = new Map<string, JsonRpcProvider>();

export function getProvider(rpcUrl: string): JsonRpcProvider {
  if (!providers.has(rpcUrl)) {
    providers.set(rpcUrl, new JsonRpcProvider(rpcUrl));
  }
  return providers.get(rpcUrl)!;
}

export async function rpcCall(
  rpcUrl: string,
  method: string,
  params: any[] = [],
): Promise<any> {
  const provider = getProvider(rpcUrl);
  return provider.send(method, params);
}
