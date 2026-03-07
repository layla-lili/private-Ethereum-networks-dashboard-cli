/**
 * Peer Monitor - Tracks peer connections and network topology
 */

import { rpcCall } from "./web3-provider";
import { PeerInfo, PeerGraph } from "./types";

export class PeerMonitor {
  async getPeers(nodeRpc: string): Promise<PeerInfo[]> {
    try {
      // RPC Call: admin_peers (requires admin API enabled)
      const peers = await rpcCall(nodeRpc, "admin_peers");

      if (!Array.isArray(peers)) {
        return [];
      }

      return peers.map((p: any) => ({
        nodeId: p.id || "unknown",
        name: p.name || "unknown",
        remoteAddress: p.network?.remoteAddress || "unknown",
        ethVersion: p.protocols?.eth?.version || "unknown",
        latency: 0,
      }));
    } catch (error) {
      // admin_peers not available, return empty
      return [];
    }
  }

  // Build connectivity graph
  async buildTopology(
    nodeList: Array<{ name: string; rpc: string }>,
  ): Promise<PeerGraph> {
    const graph: PeerGraph = {};

    for (const node of nodeList) {
      try {
        const peers = await this.getPeers(node.rpc);
        graph[node.name] = peers.map((p) => p.name);
      } catch (error) {
        graph[node.name] = [];
      }
    }

    return graph;
  }

  // Visualize as ASCII graph
  visualize(graph: PeerGraph): string {
    let output = "\nNetwork Topology:\n";

    for (const [node, peers] of Object.entries(graph)) {
      output += `  ${node} ── [${peers.join(", ")}]\n`;
    }

    // Check if fully connected
    const nodeNames = Object.keys(graph);
    const expectedPeerCount = nodeNames.length - 1;
    const isFullyConnected = Object.values(graph).every(
      (peers) => peers.length === expectedPeerCount,
    );

    output += `\nNetwork Fully Connected: ${isFullyConnected ? "✓" : "✗"}\n`;
    return output;
  }
}
