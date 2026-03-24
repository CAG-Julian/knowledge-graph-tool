import { GraphNode, GraphEdge } from './types';

export interface PathResult {
  nodes: string[]; // Array of node IDs in the path
  edges: string[]; // Array of edge IDs in the path
}

export function findShortestPath(
  startNodeId: string,
  endNodeId: string,
  nodes: GraphNode[],
  edges: GraphEdge[],
): PathResult | null {
  if (startNodeId === endNodeId) return { nodes: [startNodeId], edges: [] };

  // Build adjacency list
  const adjList = new Map<string, { neighborId: string; edgeId: string }[]>();

  for (const node of nodes) {
    adjList.set(node.id, []);
  }

  for (const edge of edges) {
    const sourceId = typeof edge.source === 'string' ? edge.source : edge.source.id;
    const targetId = typeof edge.target === 'string' ? edge.target : edge.target.id;

    // Assuming undirected graph for pathfinding, or directed?
    // Usually knowledge graphs are directed, but for pathfinding it's often useful to traverse both ways.
    // Let's treat it as undirected for the sake of finding connections.
    if (adjList.has(sourceId)) {
      adjList.get(sourceId)!.push({ neighborId: targetId, edgeId: edge.id });
    }
    if (adjList.has(targetId)) {
      adjList.get(targetId)!.push({ neighborId: sourceId, edgeId: edge.id });
    }
  }

  // BFS
  const queue: string[] = [startNodeId];
  const visited = new Set<string>([startNodeId]);

  // Keep track of the path: childId -> { parentId, edgeId }
  const parentMap = new Map<string, { parentId: string; edgeId: string }>();

  while (queue.length > 0) {
    const currentId = queue.shift()!;

    if (currentId === endNodeId) {
      // Reconstruct path
      const pathNodes: string[] = [endNodeId];
      const pathEdges: string[] = [];

      let curr = endNodeId;
      while (curr !== startNodeId) {
        const parentInfo = parentMap.get(curr)!;
        pathNodes.unshift(parentInfo.parentId);
        pathEdges.unshift(parentInfo.edgeId);
        curr = parentInfo.parentId;
      }

      return { nodes: pathNodes, edges: pathEdges };
    }

    const neighbors = adjList.get(currentId) || [];
    for (const { neighborId, edgeId } of neighbors) {
      if (!visited.has(neighborId)) {
        visited.add(neighborId);
        parentMap.set(neighborId, { parentId: currentId, edgeId });
        queue.push(neighborId);
      }
    }
  }

  return null; // No path found
}
