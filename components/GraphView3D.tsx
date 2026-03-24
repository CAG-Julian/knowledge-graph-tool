import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import ForceGraph3D, { ForceGraphMethods } from 'react-force-graph-3d';
import SpriteText from 'three-spritetext';
import { GraphNode, GraphEdge, SelectionType } from '../types';
import { getNodeColor } from '../constants';

interface GraphView3DProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  focusedNodeId?: string | null;
  onNodeClick: (node: GraphNode, intent?: 'view_attributes') => void;
  onEdgeClick: (edge: GraphEdge, intent?: 'view_attributes') => void;
  onCanvasClick: () => void;
  selectedItem: SelectionType;
  highlightedPath?: { nodes: string[]; edges: string[] } | null;
}

const GraphView3D: React.FC<GraphView3DProps> = ({
  nodes,
  edges,
  focusedNodeId,
  onNodeClick,
  onEdgeClick,
  onCanvasClick,
  selectedItem,
  highlightedPath,
}) => {
  const fgRef = useRef<ForceGraphMethods>();
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const containerRef = useRef<HTMLDivElement>(null);
  const fixedPositions3D = useRef<Map<string, { fx?: number; fy?: number; fz?: number }>>(
    new Map(),
  );

  useEffect(() => {
    const observeTarget = containerRef.current;
    if (!observeTarget) return;

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });

    resizeObserver.observe(observeTarget);
    return () => {
      resizeObserver.unobserve(observeTarget);
    };
  }, []);

  // Deep clone nodes and edges to prevent 3D force graph from mutating the 2D graph's state
  const graphData = useMemo(() => {
    const degreeMap = new Map<string, number>();
    nodes.forEach(n => degreeMap.set(n.id, 0));
    edges.forEach(edge => {
      const sourceId =
        typeof edge.source === 'string' ? edge.source : (edge.source as GraphNode).id;
      const targetId =
        typeof edge.target === 'string' ? edge.target : (edge.target as GraphNode).id;
      if (degreeMap.has(sourceId)) degreeMap.set(sourceId, (degreeMap.get(sourceId) || 0) + 1);
      if (degreeMap.has(targetId)) degreeMap.set(targetId, (degreeMap.get(targetId) || 0) + 1);
    });

    const clonedNodes = nodes.map(n => {
      const fixed = fixedPositions3D.current.get(n.id);
      const degree = degreeMap.get(n.id) || 0;

      // nodeVal in ForceGraph3D represents volume.
      // To scale radius linearly, we cube the desired radius factor.
      const effectiveDegree = Math.min(degree, 15); // Cap scaling at 15 edges
      const radiusFactor = 1 + effectiveDegree * 0.15; // Radius scales from 1x to 3.25x
      const val = Math.pow(radiusFactor, 3); // Volume = r^3

      return {
        ...n,
        fx: fixed?.fx,
        fy: fixed?.fy,
        fz: fixed?.fz,
        val: val,
      };
    });
    const clonedEdges = edges.map(e => ({
      ...e,
      source: typeof e.source === 'string' ? e.source : (e.source as GraphNode).id,
      target: typeof e.target === 'string' ? e.target : (e.target as GraphNode).id,
    }));
    return { nodes: clonedNodes, links: clonedEdges };
  }, [nodes, edges]);

  // Adjust forces to give nodes more space
  useEffect(() => {
    if (fgRef.current) {
      fgRef.current.d3Force('charge')?.strength(-120);
      fgRef.current.d3Force('link')?.distance(45);

      // Custom force to repulse nodes of the same type
      const forceSameTypeRepulsion3D = () => {
        let nodes: any[];
        const strength = 60;
        const distanceMax = 150;

        function force(alpha: number) {
          for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
              const a = nodes[i];
              const b = nodes[j];
              if (a.type === b.type) {
                const dx = (a.x || 0) - (b.x || 0);
                const dy = (a.y || 0) - (b.y || 0);
                const dz = (a.z || 0) - (b.z || 0);
                const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
                if (distance > 0 && distance < distanceMax) {
                  const f = (strength * alpha) / Math.max(distance, 5);
                  const fx = (dx / distance) * f;
                  const fy = (dy / distance) * f;
                  const fz = (dz / distance) * f;
                  a.vx = (a.vx || 0) + fx;
                  a.vy = (a.vy || 0) + fy;
                  a.vz = (a.vz || 0) + fz;
                  b.vx = (b.vx || 0) - fx;
                  b.vy = (b.vy || 0) - fy;
                  b.vz = (b.vz || 0) - fz;
                }
              }
            }
          }
        }

        force.initialize = function (_nodes: any) {
          nodes = _nodes;
        };

        return force;
      };

      fgRef.current.d3Force('sameType', forceSameTypeRepulsion3D());
    }
  }, [graphData]);

  const { highlightedNodes, highlightedEdges } = useMemo(() => {
    const hNodes = new Set<string>();
    const hEdges = new Set<string>();

    if (highlightedPath) {
      highlightedPath.nodes.forEach(n => hNodes.add(n));
      highlightedPath.edges.forEach(e => hEdges.add(e));
      return { highlightedNodes: hNodes, highlightedEdges: hEdges };
    }

    if (!selectedItem) {
      return { highlightedNodes: hNodes, highlightedEdges: hEdges };
    }

    if (selectedItem.type === 'node') {
      const selectedId = selectedItem.item.id;
      hNodes.add(selectedId);
      edges.forEach(edge => {
        const sourceId =
          typeof edge.source === 'string' ? edge.source : (edge.source as GraphNode).id;
        const targetId =
          typeof edge.target === 'string' ? edge.target : (edge.target as GraphNode).id;
        if (sourceId === selectedId) {
          hNodes.add(targetId);
          hEdges.add(edge.id);
        } else if (targetId === selectedId) {
          hNodes.add(sourceId);
          hEdges.add(edge.id);
        }
      });
    } else if (selectedItem.type === 'edge') {
      hEdges.add(selectedItem.item.id);
      const sourceId =
        typeof selectedItem.item.source === 'string'
          ? selectedItem.item.source
          : (selectedItem.item.source as GraphNode).id;
      const targetId =
        typeof selectedItem.item.target === 'string'
          ? selectedItem.item.target
          : (selectedItem.item.target as GraphNode).id;
      hNodes.add(sourceId);
      hNodes.add(targetId);
    }
    return { highlightedNodes: hNodes, highlightedEdges: hEdges };
  }, [selectedItem, edges, highlightedPath]);

  // Handle focusing on a node
  useEffect(() => {
    if (focusedNodeId && fgRef.current) {
      const node = graphData.nodes.find(n => n.id === focusedNodeId);
      if (node) {
        // Aim at node from outside it
        const distance = 150;
        const distRatio =
          1 +
          distance / Math.hypot((node as any).x || 0, (node as any).y || 0, (node as any).z || 0);

        fgRef.current.cameraPosition(
          {
            x: (node as any).x * distRatio,
            y: (node as any).y * distRatio,
            z: (node as any).z * distRatio,
          }, // new position
          node as any, // lookAt ({ x, y, z })
          3000, // ms transition duration
        );
      }
    }
  }, [focusedNodeId, graphData.nodes]);

  const getNodeColorValue = useCallback(
    (node: any) => {
      const isHighlighted = highlightedNodes.has(node.id);
      const isSelected = selectedItem?.type === 'node' && selectedItem.item.id === node.id;
      const hasHighlight = highlightedNodes.size > 0 || highlightedEdges.size > 0;
      const isFaded = hasHighlight && !isHighlighted;

      if (isSelected) return '#ffffff'; // White for selected

      const baseColor = getNodeColor(node.type);
      if (isFaded) {
        // Convert hex to rgba for reliable opacity in three.js
        const r = parseInt(baseColor.slice(1, 3), 16);
        const g = parseInt(baseColor.slice(3, 5), 16);
        const b = parseInt(baseColor.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, 0.15)`; // 15% opacity
      }
      return baseColor;
    },
    [highlightedNodes, highlightedEdges, selectedItem],
  );

  const getLinkColorValue = useCallback(
    (link: any) => {
      const isHighlighted = highlightedEdges.has(link.id);
      const isSelected = selectedItem?.type === 'edge' && selectedItem.item.id === link.id;
      const hasHighlight = highlightedNodes.size > 0 || highlightedEdges.size > 0;
      const isFaded = hasHighlight && !isHighlighted;

      if (isSelected) return '#ffffff';
      if (isHighlighted) return '#818cf8'; // Indigo-400
      if (isFaded) return 'rgba(156, 163, 175, 0.05)'; // Very faint gray
      return 'rgba(156, 163, 175, 0.6)'; // Default gray-400 with opacity
    },
    [highlightedEdges, highlightedNodes, selectedItem],
  );

  return (
    <div ref={containerRef} className="w-full h-full bg-gray-900 absolute inset-0">
      <ForceGraph3D
        ref={fgRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={graphData}
        nodeLabel="label"
        nodeVal="val"
        nodeColor={getNodeColorValue}
        nodeOpacity={1}
        nodeRelSize={6}
        nodeResolution={32}
        nodeThreeObjectExtend={true}
        nodeThreeObject={(node: any) => {
          const sprite = new SpriteText(node.label);
          sprite.color = '#ffffff';
          sprite.textHeight = 5;
          sprite.fontWeight = 'bold';
          sprite.strokeWidth = 0.5;
          sprite.strokeColor = '#000000';
          // Calculate radius: nodeRelSize * cbrt(val)
          const radius = 6 * Math.cbrt(node.val || 1);
          sprite.position.y = radius + 6;
          return sprite;
        }}
        linkColor={getLinkColorValue}
        linkOpacity={1}
        linkWidth={link => (highlightedEdges.has((link as any).id) ? 2 : 1)}
        linkDirectionalArrowLength={4.5}
        linkDirectionalArrowRelPos={1}
        linkThreeObjectExtend={true}
        linkThreeObject={(link: any) => {
          const sprite = new SpriteText(link.label);
          sprite.color = '#d1d5db';
          sprite.textHeight = 4.5;
          sprite.strokeWidth = 0.5;
          sprite.strokeColor = '#000000';
          return sprite;
        }}
        linkPositionUpdate={(sprite, { start, end }) => {
          const middlePos = Object.assign(
            {},
            ...['x', 'y', 'z'].map(c => ({
              [c]:
                start[c as 'x' | 'y' | 'z'] +
                (end[c as 'x' | 'y' | 'z'] - start[c as 'x' | 'y' | 'z']) / 2,
            })),
          );
          Object.assign(sprite.position, middlePos);
        }}
        enableNodeDrag={true}
        onNodeDragEnd={node => {
          node.fx = node.x;
          node.fy = node.y;
          node.fz = node.z;
          fixedPositions3D.current.set(node.id as string, {
            fx: node.x,
            fy: node.y,
            fz: node.z,
          });
        }}
        onNodeRightClick={node => {
          node.fx = undefined;
          node.fy = undefined;
          node.fz = undefined;
          fixedPositions3D.current.delete(node.id as string);
        }}
        onNodeClick={node => {
          // Find original node to pass to handler
          const originalNode = nodes.find(n => n.id === node.id);
          if (originalNode) onNodeClick(originalNode);
        }}
        onLinkClick={link => {
          const originalEdge = edges.find(e => e.id === (link as any).id);
          if (originalEdge) onEdgeClick(originalEdge);
        }}
        onBackgroundClick={onCanvasClick}
        backgroundColor="#111827" // gray-900
      />
    </div>
  );
};

export default GraphView3D;
