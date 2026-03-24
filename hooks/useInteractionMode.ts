import { useState, useCallback, useEffect } from 'react';
import { GraphNode, GraphEdge, SelectionType } from '../types';
import { findShortestPath } from '../pathfinding';

interface UseInteractionModeParams {
  nodes: GraphNode[];
  edges: GraphEdge[];
  edgeTypes: string[];
  setEdges: React.Dispatch<React.SetStateAction<GraphEdge[]>>;
  selectedItem: SelectionType;
  setSelectedItem: React.Dispatch<React.SetStateAction<SelectionType>>;
}

export function useInteractionMode({
  nodes,
  edges,
  edgeTypes,
  setEdges,
  setSelectedItem,
}: UseInteractionModeParams) {
  const [isAddingEdge, setIsAddingEdge] = useState<boolean>(false);
  const [edgeSourceNode, setEdgeSourceNode] = useState<GraphNode | null>(null);
  const [isFindingPath, setIsFindingPath] = useState<boolean>(false);
  const [pathStartNode, setPathStartNode] = useState<GraphNode | null>(null);
  const [highlightedPath, setHighlightedPath] = useState<{
    nodes: string[];
    edges: string[];
  } | null>(null);
  const [is3DMode, setIs3DMode] = useState<boolean>(false);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);

  const clearSelection = useCallback(() => {
    setSelectedItem(null);
    setEdgeSourceNode(null);
    setPathStartNode(null);
    setHighlightedPath(null);
  }, [setSelectedItem]);

  const handleNodeFocus = useCallback(
    (nodeId: string | null) => {
      setFocusedNodeId(nodeId);
      if (nodeId) {
        const node = nodes.find(n => n.id === nodeId);
        if (node) {
          setSelectedItem({ type: 'node', item: node });
        }
      }
    },
    [nodes, setSelectedItem],
  );

  const handleNodeClick = useCallback(
    (clickedNode: GraphNode, intent?: 'view_attributes') => {
      if (!clickedNode || typeof clickedNode.id !== 'string') {
        console.error(`[useInteractionMode.handleNodeClick] Aborting: Invalid node object.`, {
          received: clickedNode,
        });
        if (isAddingEdge) {
          setIsAddingEdge(false);
          setEdgeSourceNode(null);
        }
        if (isFindingPath) {
          setIsFindingPath(false);
          setPathStartNode(null);
        }
        setSelectedItem(null);
        return;
      }

      if (isAddingEdge) {
        if (!edgeSourceNode) {
          const cleanSourceNode: GraphNode = {
            id: clickedNode.id,
            label: clickedNode.label,
            type: clickedNode.type,
            properties: clickedNode.properties || {},
          };
          setEdgeSourceNode(cleanSourceNode);
          setSelectedItem({ type: 'node', item: clickedNode, intent });
        } else {
          const currentNodeIds = new Set(nodes.map(n => n.id));
          if (!edgeSourceNode.id || !currentNodeIds.has(edgeSourceNode.id)) {
            alert(`Critical error: Source node invalid or removed. Please restart edge creation.`);
            setIsAddingEdge(false);
            setEdgeSourceNode(null);
            setSelectedItem(null);
            return;
          }
          if (!currentNodeIds.has(clickedNode.id)) {
            alert(
              `Target node invalid or removed. Please select another target or restart edge creation.`,
            );
            setSelectedItem({ type: 'node', item: edgeSourceNode });
            return;
          }
          if (edgeSourceNode.id === clickedNode.id) {
            alert(`Cannot connect a node to itself. Select a different target.`);
            setSelectedItem({ type: 'node', item: edgeSourceNode });
            return;
          }
          const newEdge: GraphEdge = {
            id: crypto.randomUUID(),
            source: edgeSourceNode.id,
            target: clickedNode.id,
            label: edgeTypes[0] || 'related_to',
            properties: {},
          };
          setEdges(prevEdges => [...prevEdges, newEdge]);
          setSelectedItem({ type: 'edge', item: newEdge });
          setIsAddingEdge(false);
          setEdgeSourceNode(null);
        }
      } else if (isFindingPath) {
        if (!pathStartNode) {
          const cleanSourceNode: GraphNode = {
            id: clickedNode.id,
            label: clickedNode.label,
            type: clickedNode.type,
            properties: clickedNode.properties || {},
          };
          setPathStartNode(cleanSourceNode);
          setSelectedItem({ type: 'node', item: clickedNode, intent });
        } else {
          if (pathStartNode.id !== clickedNode.id) {
            const path = findShortestPath(pathStartNode.id, clickedNode.id, nodes, edges);
            if (path) {
              setHighlightedPath(path);
            } else {
              alert('No path found between these nodes.');
              setHighlightedPath(null);
            }
          } else {
            setHighlightedPath(null);
          }
          setIsFindingPath(false);
          setPathStartNode(null);
          setSelectedItem(null);
        }
      } else {
        setSelectedItem({ type: 'node', item: clickedNode, intent });
      }
    },
    [
      isAddingEdge,
      isFindingPath,
      edgeSourceNode,
      pathStartNode,
      edgeTypes,
      nodes,
      edges,
      setEdges,
      setSelectedItem,
    ],
  );

  const handleEdgeClick = useCallback(
    (edge: GraphEdge, intent?: 'view_attributes') => {
      if (isAddingEdge || isFindingPath) {
        setSelectedItem(null);
        setEdgeSourceNode(null);
        setIsAddingEdge(false);
        setPathStartNode(null);
        setIsFindingPath(false);
        return;
      }
      setSelectedItem({ type: 'edge', item: edge, intent });
    },
    [isAddingEdge, isFindingPath, setSelectedItem],
  );

  const handleCanvasClick = useCallback(() => {
    if (isAddingEdge) {
      if (edgeSourceNode) {
        setEdgeSourceNode(null);
        setSelectedItem(null);
      } else {
        setSelectedItem(null);
      }
      setIsAddingEdge(false);
    } else if (isFindingPath) {
      if (pathStartNode) {
        setPathStartNode(null);
        setSelectedItem(null);
      } else {
        setSelectedItem(null);
      }
      setIsFindingPath(false);
      setHighlightedPath(null);
    } else {
      clearSelection();
    }
  }, [isAddingEdge, isFindingPath, edgeSourceNode, pathStartNode, clearSelection, setSelectedItem]);

  const toggleAddEdgeMode = useCallback(() => {
    setIsAddingEdge(current => {
      const next = !current;
      if (next) {
        setEdgeSourceNode(null);
        setIsFindingPath(false);
        setPathStartNode(null);
        setHighlightedPath(null);
      }
      return next;
    });
    setSelectedItem(null);
  }, [setSelectedItem]);

  const toggleFindPathMode = useCallback(() => {
    setIsFindingPath(current => {
      const next = !current;
      if (next) {
        setPathStartNode(null);
        setHighlightedPath(null);
        setIsAddingEdge(false);
        setEdgeSourceNode(null);
      }
      return next;
    });
    setSelectedItem(null);
  }, [setSelectedItem]);

  /** Called when a node is deleted — cleans up edge source if it matches */
  const onNodeDeleted = useCallback((nodeId: string) => {
    setEdgeSourceNode(prev => {
      if (prev?.id === nodeId) {
        setIsAddingEdge(false);
        return null;
      }
      return prev;
    });
  }, []);

  // Cursor effect for edge mode
  useEffect(() => {
    document.body.style.cursor = isAddingEdge ? 'crosshair' : 'default';
    return () => {
      document.body.style.cursor = 'default';
    };
  }, [isAddingEdge]);

  return {
    isAddingEdge,
    edgeSourceNode,
    isFindingPath,
    pathStartNode,
    highlightedPath,
    setHighlightedPath,
    is3DMode,
    setIs3DMode,
    focusedNodeId,
    clearSelection,
    handleNodeFocus,
    handleNodeClick,
    handleEdgeClick,
    handleCanvasClick,
    toggleAddEdgeMode,
    toggleFindPathMode,
    onNodeDeleted,
  };
}
