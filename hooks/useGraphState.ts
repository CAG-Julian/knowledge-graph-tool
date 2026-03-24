import { useState, useCallback, useMemo } from 'react';
import { GraphNode, GraphEdge, SelectionType, SuggestedGraph } from '../types';
import { DEFAULT_NODE_TYPES, DEFAULT_EDGE_TYPES, DEFAULT_ATTRIBUTE_KEYS } from '../constants';

export function useGraphState() {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [nodeTypes, setNodeTypes] = useState<string[]>(DEFAULT_NODE_TYPES);
  const [edgeTypes, setEdgeTypes] = useState<string[]>(DEFAULT_EDGE_TYPES);
  const [attributeKeys, setAttributeKeys] = useState<string[]>(DEFAULT_ATTRIBUTE_KEYS);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [graphKey, setGraphKey] = useState(0);
  const [hiddenNodeTypes, setHiddenNodeTypes] = useState<Set<string>>(new Set());
  const [hiddenEdgeTypes, setHiddenEdgeTypes] = useState<Set<string>>(new Set());

  // --- CRUD Operations ---
  // These return results so the caller (App.tsx) can manage selection state.

  const addNode = useCallback(
    (label: string, type: string): { node: GraphNode; isExisting: boolean } | null => {
      const existingNodeByLabel = nodes.find(
        n => n.label.toLowerCase() === label.trim().toLowerCase(),
      );
      if (existingNodeByLabel) {
        alert(
          `A node with the label "${label.trim()}" already exists. Please use a unique label or edit the existing node.`,
        );
        return { node: existingNodeByLabel, isExisting: true };
      }
      const newNode: GraphNode = {
        id: crypto.randomUUID(),
        label: label.trim(),
        type,
        properties: {},
      };
      setNodes(prev => [...prev, newNode]);
      return { node: newNode, isExisting: false };
    },
    [nodes],
  );

  const updateNode = useCallback(
    (updatedNode: GraphNode, currentSelectedItem?: SelectionType): GraphNode | null => {
      if (!updatedNode || !updatedNode.id) {
        alert('Error: Invalid node data for update.');
        return null;
      }
      if (
        currentSelectedItem?.type === 'node' &&
        currentSelectedItem.item.label.toLowerCase() !== updatedNode.label.trim().toLowerCase()
      ) {
        const otherNodeWithNewLabel = nodes.find(
          n =>
            n.id !== updatedNode.id &&
            n.label.toLowerCase() === updatedNode.label.trim().toLowerCase(),
        );
        if (otherNodeWithNewLabel) {
          alert(
            `Cannot update: Another node with the label "${updatedNode.label.trim()}" already exists.`,
          );
          return null;
        }
      }
      setNodes(prev => prev.map(n => (n.id === updatedNode.id ? updatedNode : n)));
      return updatedNode;
    },
    [nodes],
  );

  const deleteNode = useCallback((nodeId: string) => {
    console.log('Deleting node:', nodeId);
    setNodes(prev => prev.filter(n => n.id !== nodeId));
    setEdges(prev => {
      const newEdges = prev.filter(e => {
        const sourceId = typeof e.source === 'string' ? e.source : (e.source as any).id;
        const targetId = typeof e.target === 'string' ? e.target : (e.target as any).id;
        return sourceId !== nodeId && targetId !== nodeId;
      });
      console.log(`Edges before: ${prev.length}, after: ${newEdges.length}`);
      return newEdges;
    });
  }, []);

  const addEdge = useCallback(
    (sourceId: string, targetId: string, label: string): GraphEdge | null => {
      if (sourceId === targetId) {
        alert('Self-loops via form not allowed.');
        return null;
      }
      const currentNodeIds = new Set(nodes.map(n => n.id));
      if (!currentNodeIds.has(sourceId) || !currentNodeIds.has(targetId)) {
        alert('Error: One or both nodes for edge creation no longer exist.');
        return null;
      }
      const existingEdge = edges.find(
        e =>
          (e.source === sourceId && e.target === targetId && e.label === label.trim()) ||
          (e.source === targetId && e.target === sourceId && e.label === label.trim()),
      );
      if (existingEdge) {
        alert(`An edge with the label "${label.trim()}" already exists between these nodes.`);
        return existingEdge;
      }
      const newEdge: GraphEdge = {
        id: crypto.randomUUID(),
        source: sourceId,
        target: targetId,
        label: label.trim(),
        properties: {},
      };
      setEdges(prev => [...prev, newEdge]);
      return newEdge;
    },
    [nodes, edges],
  );

  const updateEdge = useCallback(
    (updatedEdge: GraphEdge, currentSelectedItem?: SelectionType): GraphEdge | null => {
      if (!updatedEdge || !updatedEdge.id || !updatedEdge.source || !updatedEdge.target) {
        alert('Error: Invalid edge data for update.');
        return null;
      }
      if (updatedEdge.source === updatedEdge.target) {
        alert('Source and Target nodes cannot be the same.');
        return null;
      }
      const currentNodeIds = new Set(nodes.map(n => n.id));
      if (
        !currentNodeIds.has(updatedEdge.source as string) ||
        !currentNodeIds.has(updatedEdge.target as string)
      ) {
        alert('Error: Edge update failed. Referenced node(s) no longer exist.');
        return null;
      }
      if (currentSelectedItem?.type === 'edge') {
        const originalEdge = currentSelectedItem.item as GraphEdge;
        const sourceChanged = (originalEdge.source as string) !== (updatedEdge.source as string);
        const targetChanged = (originalEdge.target as string) !== (updatedEdge.target as string);
        const labelChanged = originalEdge.label !== updatedEdge.label;
        if (sourceChanged || targetChanged || labelChanged) {
          const otherEdgeWithSameSignature = edges.find(
            e =>
              e.id !== updatedEdge.id &&
              e.source === updatedEdge.source &&
              e.target === updatedEdge.target &&
              e.label === updatedEdge.label,
          );
          if (otherEdgeWithSameSignature) {
            alert(
              `Cannot update: Another edge with the same source, target, and label already exists.`,
            );
            return null;
          }
        }
      }
      setEdges(prev => prev.map(e => (e.id === updatedEdge.id ? updatedEdge : e)));
      return updatedEdge;
    },
    [nodes, edges],
  );

  const deleteEdge = useCallback((edgeId: string) => {
    console.log('Deleting edge:', edgeId);
    setEdges(prev => prev.filter(e => e.id !== edgeId));
  }, []);

  // --- Type Management ---

  const handleAddNewNodeType = useCallback(
    (newType: string) => {
      if (newType && !nodeTypes.includes(newType)) setNodeTypes(prev => [...prev, newType]);
    },
    [nodeTypes],
  );

  const handleAddNewEdgeType = useCallback(
    (newType: string) => {
      if (newType && !edgeTypes.includes(newType)) setEdgeTypes(prev => [...prev, newType]);
    },
    [edgeTypes],
  );

  const handleAddNewAttributeKey = useCallback(
    (newKey: string) => {
      if (newKey && !attributeKeys.includes(newKey)) setAttributeKeys(prev => [...prev, newKey]);
    },
    [attributeKeys],
  );

  // --- Graph Merge (used by Gemini and document import flows) ---

  const mergeSuggestedGraph = useCallback(
    (
      suggestedGraph: SuggestedGraph | null,
      currentNodes: GraphNode[],
      currentEdges: GraphEdge[],
    ): {
      updatedNodes: GraphNode[];
      updatedEdges: GraphEdge[];
      newDiscoveredNodeTypes: Set<string>;
      newDiscoveredEdgeTypes: Set<string>;
    } => {
      if (!suggestedGraph) {
        return {
          updatedNodes: currentNodes,
          updatedEdges: currentEdges,
          newDiscoveredNodeTypes: new Set<string>(),
          newDiscoveredEdgeTypes: new Set<string>(),
        };
      }

      const nodeById = new Map<string, GraphNode>(currentNodes.map(n => [n.id, n]));
      const nodeByLabel = new Map<string, GraphNode>(
        currentNodes.map(n => [n.label.toLowerCase(), n]),
      );
      const newDiscoveredNodeTypes = new Set<string>();
      const newDiscoveredEdgeTypes = new Set<string>();
      const originalIdToFinalIdMap = new Map<string, string>();

      suggestedGraph.nodes.forEach(geminiNode => {
        if (!geminiNode.label || !geminiNode.id) {
          console.warn('Skipping suggested node due to missing label or ID:', geminiNode);
          return;
        }
        const geminiNodeLabelLower = geminiNode.label.toLowerCase();
        const existingNode = nodeByLabel.get(geminiNodeLabelLower);
        let finalId: string;

        if (existingNode) {
          finalId = existingNode.id;
          const updatedProperties = {
            ...(existingNode.properties || {}),
            ...(geminiNode.properties || {}),
          };
          const updatedType =
            geminiNode.type && geminiNode.type !== existingNode.type
              ? geminiNode.type
              : existingNode.type;
          if (updatedType !== existingNode.type) {
            newDiscoveredNodeTypes.add(updatedType);
          }
          const updatedNode = { ...existingNode, type: updatedType, properties: updatedProperties };
          nodeById.set(finalId, updatedNode);
          nodeByLabel.set(geminiNodeLabelLower, updatedNode);
        } else {
          finalId = crypto.randomUUID();
          const newNode: GraphNode = {
            ...geminiNode,
            id: finalId,
            properties: geminiNode.properties || {},
          };
          nodeById.set(finalId, newNode);
          nodeByLabel.set(geminiNodeLabelLower, newNode);
          if (geminiNode.type) newDiscoveredNodeTypes.add(geminiNode.type);
        }
        originalIdToFinalIdMap.set(geminiNode.id, finalId);
      });

      const edgeKey = (s: string, t: string, l: string) => `${s}|${t}|${l}`;
      const edgeMap = new Map<string, GraphEdge>();
      currentEdges.forEach(e => {
        const s = typeof e.source === 'string' ? e.source : (e.source as GraphNode).id;
        const t = typeof e.target === 'string' ? e.target : (e.target as GraphNode).id;
        edgeMap.set(edgeKey(s, t, e.label), e);
      });

      suggestedGraph.edges.forEach(geminiEdge => {
        if (!geminiEdge.id || !geminiEdge.source || !geminiEdge.target || !geminiEdge.label) {
          console.warn(
            'Skipping suggested edge due to missing ID, source, target, or label:',
            geminiEdge,
          );
          return;
        }
        const finalSourceId = originalIdToFinalIdMap.get(geminiEdge.source as string);
        const finalTargetId = originalIdToFinalIdMap.get(geminiEdge.target as string);
        if (finalSourceId && finalTargetId && finalSourceId !== finalTargetId) {
          if (nodeById.has(finalSourceId) && nodeById.has(finalTargetId)) {
            const key = edgeKey(finalSourceId, finalTargetId, geminiEdge.label);
            const existingEdge = edgeMap.get(key);
            if (existingEdge) {
              const updatedProperties = {
                ...(existingEdge.properties || {}),
                ...(geminiEdge.properties || {}),
              };
              edgeMap.set(key, { ...existingEdge, properties: updatedProperties });
            } else {
              const newEdge: GraphEdge = {
                id: crypto.randomUUID(),
                source: finalSourceId,
                target: finalTargetId,
                label: geminiEdge.label,
                properties: geminiEdge.properties || {},
              };
              edgeMap.set(key, newEdge);
              newDiscoveredEdgeTypes.add(geminiEdge.label);
            }
          }
        }
      });

      return {
        updatedNodes: Array.from(nodeById.values()),
        updatedEdges: Array.from(edgeMap.values()),
        newDiscoveredNodeTypes,
        newDiscoveredEdgeTypes,
      };
    },
    [],
  );

  /** Merges a suggested graph and applies results to state (nodes, edges, types, attributeKeys). */
  const applyMergedGraph = useCallback(
    (suggestedGraph: SuggestedGraph | null) => {
      const { updatedNodes, updatedEdges, newDiscoveredNodeTypes, newDiscoveredEdgeTypes } =
        mergeSuggestedGraph(suggestedGraph, nodes, edges);
      setNodes(updatedNodes);
      setEdges(updatedEdges);

      newDiscoveredNodeTypes.forEach(nt => {
        if (nt && !nodeTypes.includes(nt)) setNodeTypes(prev => [...prev, nt]);
      });
      newDiscoveredEdgeTypes.forEach(et => {
        if (et && !edgeTypes.includes(et)) setEdgeTypes(prev => [...prev, et]);
      });

      const allProps = [
        ...updatedNodes.flatMap(n => Object.keys(n.properties || {})),
        ...updatedEdges.flatMap(e => Object.keys(e.properties || {})),
      ];
      const uniqueNewKeys = new Set(allProps);
      uniqueNewKeys.forEach(key => {
        if (key && !attributeKeys.includes(key)) setAttributeKeys(prev => [...prev, key]);
      });

      return { updatedNodes, updatedEdges, suggestedGraph };
    },
    [mergeSuggestedGraph, nodes, edges, nodeTypes, edgeTypes, attributeKeys],
  );

  // --- Clear / Reset ---

  const handleClearGraph = useCallback(() => {
    setShowClearConfirm(true);
  }, []);

  const confirmClearGraph = useCallback((afterClear?: () => void) => {
    console.log('Clearing entire graph');
    setNodes([]);
    setEdges([]);
    setNodeTypes(DEFAULT_NODE_TYPES);
    setEdgeTypes(DEFAULT_EDGE_TYPES);
    setAttributeKeys(DEFAULT_ATTRIBUTE_KEYS);
    setGraphKey(prev => prev + 1);
    setShowClearConfirm(false);
    afterClear?.();
  }, []);

  const cancelClearGraph = useCallback(() => {
    setShowClearConfirm(false);
  }, []);

  // --- Visibility Filters ---

  const toggleNodeType = useCallback((type: string) => {
    setHiddenNodeTypes(prev => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }, []);

  const toggleEdgeType = useCallback((type: string) => {
    setHiddenEdgeTypes(prev => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }, []);

  const visibleNodes = useMemo(() => {
    return nodes.filter(n => !hiddenNodeTypes.has(n.type));
  }, [nodes, hiddenNodeTypes]);

  const visibleEdges = useMemo(() => {
    return edges.filter(e => {
      if (hiddenEdgeTypes.has(e.label)) return false;
      const sourceNode = nodes.find(n => n.id === e.source);
      const targetNode = nodes.find(n => n.id === e.target);
      if (sourceNode && hiddenNodeTypes.has(sourceNode.type)) return false;
      if (targetNode && hiddenNodeTypes.has(targetNode.type)) return false;
      return true;
    });
  }, [edges, nodes, hiddenEdgeTypes, hiddenNodeTypes]);

  return {
    // State
    nodes,
    setNodes,
    edges,
    setEdges,
    nodeTypes,
    setNodeTypes,
    edgeTypes,
    setEdgeTypes,
    attributeKeys,
    setAttributeKeys,
    graphKey,
    showClearConfirm,
    hiddenNodeTypes,
    hiddenEdgeTypes,
    visibleNodes,
    visibleEdges,

    // CRUD
    addNode,
    updateNode,
    deleteNode,
    addEdge,
    updateEdge,
    deleteEdge,

    // Type management
    handleAddNewNodeType,
    handleAddNewEdgeType,
    handleAddNewAttributeKey,

    // Merge
    mergeSuggestedGraph,
    applyMergedGraph,

    // Clear
    handleClearGraph,
    confirmClearGraph,
    cancelClearGraph,

    // Filters
    toggleNodeType,
    toggleEdgeType,
  };
}
