import React, { useEffect, useRef, useMemo, useCallback } from 'react';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom, ZoomBehavior, zoomIdentity as d3ZoomIdentity } from 'd3-zoom';
import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCollide,
  forceX,
  forceY,
  Simulation,
  ForceLink,
} from 'd3-force';
import { drag, D3DragEvent } from 'd3-drag';
import { GraphNode, GraphEdge, SelectionType } from '../types';
import { getNodeColor } from '../constants';

interface GraphViewProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  focusedNodeId?: string | null;
  onNodeClick: (node: GraphNode, intent?: 'view_attributes') => void;
  onEdgeClick: (edge: GraphEdge, intent?: 'view_attributes') => void;
  onCanvasClick: () => void;
  updateNodePosition: (
    nodeId: string,
    x: number,
    y: number,
    fx: number | null,
    fy: number | null,
  ) => void;
  selectedItem: SelectionType;
  isAddingEdge: boolean;
  edgeSourceNodeId?: string | null;
  highlightedPath?: { nodes: string[]; edges: string[] } | null;
}

interface D3ProcessedEdge extends Omit<GraphEdge, 'source' | 'target'> {
  source: GraphNode & { dynamicRadius: number };
  target: GraphNode & { dynamicRadius: number };
}

// --- Style & Physics Constants ---
// Sizing
const BASE_NODE_RADIUS = 15;
const MAX_ADDITIONAL_RADIUS_PER_DEGREE = 2.5; // Increased from 1.2
const MAX_DEGREE_EFFECT_COUNT = 15; // Increased from 8
const ABSOLUTE_MAX_RADIUS_FACTOR = 3.0; // Increased from 2.0
const ATTRIBUTE_INDICATOR_RADIUS = 3.5;
const MAX_VISUAL_PROPS = 5;
const INDICATOR_OFFSET_FROM_NODE_EDGE = ATTRIBUTE_INDICATOR_RADIUS * 0.25;

// Arrowheads
const ARROWHEAD_MARKER_REFX = 8;
const ARROWHEAD_GAP_FROM_NODE = 2;

// Animation & Simulation
const TRANSITION_DURATION = 300;
const SIMULATION_REHEAT_ALPHA = 0.4;
const SIMULATION_VELOCITY_DECAY = 0.55; // Increased friction for faster settling (default is 0.4)
const DRAG_ALPHA_TARGET = 0.1; // Reduced from 0.3 to make dragging less disruptive

// D3 Forces - Tuned for a calmer, less jittery simulation
const CHARGE_STRENGTH = -450; // Increased repulsion for more spacing
const CHARGE_MAX_DISTANCE = 600;
const LINK_BASE_DISTANCE = 160; // Increased from 100 for more space
const LINK_STRENGTH = 0.1; // Reduced from 0.6 to make links more flexible
const COLLISION_STRENGTH = 0.7; // Reduced from 0.8 for softer collisions
const COLLISION_PADDING = 12; // Increased padding
const CENTER_FORCE_STRENGTH = 0.05;
const SAME_TYPE_REPULSION_STRENGTH = 150; // Extra repulsion for nodes of the same type
const SAME_TYPE_REPULSION_MAX_DISTANCE = 400;

// --- Custom Forces ---
function forceSameTypeRepulsion() {
  let nodes: (GraphNode & {
    dynamicRadius: number;
    x?: number;
    y?: number;
    vx?: number;
    vy?: number;
  })[];

  function force(alpha: number) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        if (a.type === b.type) {
          const dx = (a.x || 0) - (b.x || 0);
          const dy = (a.y || 0) - (b.y || 0);
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance > 0 && distance < SAME_TYPE_REPULSION_MAX_DISTANCE) {
            const f = (SAME_TYPE_REPULSION_STRENGTH * alpha) / Math.max(distance, 10);
            const fx = (dx / distance) * f;
            const fy = (dy / distance) * f;
            a.vx = (a.vx || 0) + fx;
            a.vy = (a.vy || 0) + fy;
            b.vx = (b.vx || 0) - fx;
            b.vy = (b.vy || 0) - fy;
          }
        }
      }
    }
  }

  force.initialize = function (_nodes: any) {
    nodes = _nodes;
  };

  return force;
}

// --- Helper Functions ---
function calculateIndicatorPositions(
  propIndex: number,
  totalPropsToShow: number,
  currentNodeRadius: number,
  indicatorRadius: number,
): { cx: number; cy: number } {
  if (totalPropsToShow === 0) return { cx: 0, cy: 0 };
  const placementActualRadius =
    currentNodeRadius + INDICATOR_OFFSET_FROM_NODE_EDGE + indicatorRadius;
  const baseStartAngleDeg = -70;
  const baseEndAngleDeg = -20;
  let angleDeg: number;
  if (totalPropsToShow === 1) {
    angleDeg = -45;
  } else {
    const totalAngleSpanDeg = baseEndAngleDeg - baseStartAngleDeg;
    const angleStepDeg = totalAngleSpanDeg / (totalPropsToShow - 1);
    angleDeg = baseStartAngleDeg + propIndex * angleStepDeg;
  }
  const angleRad = angleDeg * (Math.PI / 180);
  const cx = placementActualRadius * Math.cos(angleRad);
  const cy = placementActualRadius * Math.sin(angleRad);
  return { cx, cy };
}

const GraphView: React.FC<GraphViewProps> = ({
  nodes: rawNodes,
  edges,
  focusedNodeId,
  onNodeClick,
  onEdgeClick,
  onCanvasClick,
  updateNodePosition,
  selectedItem,
  isAddingEdge,
  edgeSourceNodeId,
  highlightedPath,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const simulationRef = useRef<Simulation<
    GraphNode & { dynamicRadius: number },
    D3ProcessedEdge
  > | null>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const gRef = useRef<SVGGElement | null>(null);

  // This effect is dedicated to cleaning up the D3 simulation when the component unmounts.
  // The empty dependency array `[]` ensures this runs only once on mount and its cleanup function on unmount.
  useEffect(() => {
    // The return function is the cleanup function. It runs when GraphView is unmounted.
    return () => {
      const currentSimulation = simulationRef.current;
      if (currentSimulation) {
        // Stop the simulation to prevent it from running in the background after the component is gone.
        currentSimulation.stop();
      }
    };
  }, []);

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

  const nodesWithDynamicRadius = useMemo(() => {
    if (!rawNodes.length) return [];
    const degreeMap = new Map<string, number>();
    rawNodes.forEach(n => degreeMap.set(n.id, 0));
    edges.forEach(edge => {
      const sourceId =
        typeof edge.source === 'string' ? edge.source : (edge.source as GraphNode).id;
      const targetId =
        typeof edge.target === 'string' ? edge.target : (edge.target as GraphNode).id;
      if (degreeMap.has(sourceId)) degreeMap.set(sourceId, (degreeMap.get(sourceId) || 0) + 1);
      if (degreeMap.has(targetId)) degreeMap.set(targetId, (degreeMap.get(targetId) || 0) + 1);
    });
    return rawNodes.map(node => {
      const degree = degreeMap.get(node.id) || 0;
      const effectiveDegree = Math.min(degree, MAX_DEGREE_EFFECT_COUNT);
      const calculatedRadius =
        BASE_NODE_RADIUS + effectiveDegree * MAX_ADDITIONAL_RADIUS_PER_DEGREE;
      const dynamicRadius = Math.min(
        calculatedRadius,
        BASE_NODE_RADIUS * ABSOLUTE_MAX_RADIUS_FACTOR,
      );
      return { ...node, dynamicRadius };
    });
  }, [rawNodes, edges]);

  const resolveNodeWithRadius = useCallback(
    (ref: string | GraphNode): (GraphNode & { dynamicRadius: number }) | undefined => {
      const nodeId = typeof ref === 'string' ? ref : ref.id;
      return nodesWithDynamicRadius.find(n => n.id === nodeId);
    },
    [nodesWithDynamicRadius],
  );

  const hasProperties = useCallback((item: GraphNode | GraphEdge): boolean => {
    return !!(item.properties && Object.keys(item.properties).length > 0);
  }, []);

  // --- Simulation Initialization (Run once) ---
  useEffect(() => {
    if (!svgRef.current) return;
    const width = svgRef.current.parentElement?.clientWidth || 800;
    const height = svgRef.current.parentElement?.clientHeight || 600;

    if (!simulationRef.current) {
      simulationRef.current = forceSimulation<
        GraphNode & { dynamicRadius: number },
        D3ProcessedEdge
      >()
        .force(
          'link',
          forceLink<GraphNode & { dynamicRadius: number }, D3ProcessedEdge>()
            .id(d => d.id)
            .strength(LINK_STRENGTH),
        )
        .force(
          'charge',
          forceManyBody().strength(CHARGE_STRENGTH).distanceMax(CHARGE_MAX_DISTANCE).theta(0.8),
        )
        .force('sameType', forceSameTypeRepulsion())
        .force(
          'collision',
          forceCollide<GraphNode & { dynamicRadius: number }>()
            .strength(COLLISION_STRENGTH)
            .radius((d: any) => d.dynamicRadius + COLLISION_PADDING),
        )
        // Removed 'center' force to prevent whole-graph shifting during drag
        .force('x', forceX(width / 2).strength(CENTER_FORCE_STRENGTH))
        .force('y', forceY(height / 2).strength(CENTER_FORCE_STRENGTH))
        .velocityDecay(SIMULATION_VELOCITY_DECAY);
    }

    return () => {
      simulationRef.current?.stop();
    };
  }, []);

  // --- Data Update & Simulation Sync ---
  useEffect(() => {
    if (!svgRef.current || !gRef.current || !simulationRef.current) return;

    const svg = select(svgRef.current);
    const width = svgRef.current.parentElement?.clientWidth || 800;
    const height = svgRef.current.parentElement?.clientHeight || 600;

    svg.attr('width', width).attr('height', height);

    const g = select(gRef.current as SVGGElement);
    const simulation = simulationRef.current;

    // Update forces with current constants/dimensions
    // Removed 'center' force update
    (simulation.force('x') as any).x(width / 2);
    (simulation.force('y') as any).y(height / 2);
    (simulation.force('collision') as any).radius((d: any) => d.dynamicRadius + COLLISION_PADDING);

    const linkForce = simulation.force('link') as ForceLink<
      GraphNode & { dynamicRadius: number },
      D3ProcessedEdge
    >;
    linkForce.distance(
      (d: any) => d.source.dynamicRadius + d.target.dynamicRadius + LINK_BASE_DISTANCE,
    );

    // Prepare edges with object references
    const edgesForSimulation: D3ProcessedEdge[] = [];
    const nodeIdsInCurrentSim = new Set(nodesWithDynamicRadius.map(n => n.id));

    // Preserve velocity and position from previous simulation tick to prevent jitter
    const currentSimNodes = simulation.nodes();
    const simNodeMap = new Map(currentSimNodes.map(n => [n.id, n]));

    let existingNodesCount = 0;
    let sumX = 0;
    let sumY = 0;

    // First pass: gather stats from existing nodes
    currentSimNodes.forEach(n => {
      if (n.x !== undefined && n.y !== undefined) {
        sumX += n.x;
        sumY += n.y;
        existingNodesCount++;
      }
    });

    const centerX = existingNodesCount > 0 ? sumX / existingNodesCount : width / 2;
    const centerY = existingNodesCount > 0 ? sumY / existingNodesCount : height / 2;

    nodesWithDynamicRadius.forEach(newNode => {
      const oldNode = simNodeMap.get(newNode.id);
      if (oldNode) {
        newNode.x = oldNode.x;
        newNode.y = oldNode.y;
        newNode.vx = oldNode.vx;
        newNode.vy = oldNode.vy;
      } else {
        // New node: initialize near the center of mass or screen center
        // Add slight random jitter to prevent stacking
        newNode.x = centerX + (Math.random() - 0.5) * 50;
        newNode.y = centerY + (Math.random() - 0.5) * 50;
      }
    });

    for (const edge of edges) {
      const sourceNode = resolveNodeWithRadius(edge.source);
      const targetNode = resolveNodeWithRadius(edge.target);
      if (
        sourceNode &&
        targetNode &&
        nodeIdsInCurrentSim.has(sourceNode.id) &&
        nodeIdsInCurrentSim.has(targetNode.id)
      ) {
        edgesForSimulation.push({ ...edge, source: sourceNode, target: targetNode });
      }
    }

    simulation.nodes(nodesWithDynamicRadius).on('tick', ticked);
    linkForce.links(edgesForSimulation);

    // Gentle restart to settle new nodes without exploding the graph
    simulation.alpha(0.1).restart();

    // --- Rendering ---
    const originalEdgesMap = new Map(edges.map(e => [e.id, e]));

    // Links
    const linkPaths = g
      .selectAll<SVGPathElement, D3ProcessedEdge>('path.link')
      .data(edgesForSimulation, d => d.id)
      .join(
        enter =>
          enter
            .append('path')
            .attr('class', 'link')
            .attr('id', d => `link-path-${d.id}`)
            .attr('opacity', 0)
            .call(enter => enter.transition().duration(TRANSITION_DURATION).attr('opacity', 1)),
        update => update,
        exit => exit.remove(),
      );

    // Link Labels
    const linkLabels = g
      .selectAll<SVGTextElement, D3ProcessedEdge>('text.link-label')
      .data(edgesForSimulation, d => d.id)
      .join(
        enter => {
          const textEnter = enter
            .append('text')
            .attr('class', 'link-label')
            .attr('font-size', '10px')
            .attr('dy', -5)
            .attr('opacity', 0);
          textEnter
            .append('textPath')
            .attr('xlink:href', d => `#link-path-${d.id}`)
            .attr('startOffset', '50%')
            .style('text-anchor', 'middle');
          textEnter.transition().duration(TRANSITION_DURATION).attr('opacity', 1);
          return textEnter;
        },
        update => update,
        exit => exit.remove(),
      );

    linkLabels.select('textPath').text(d => {
      const originalEdge = originalEdgesMap.get(d.id);
      return originalEdge ? `${d.label}${hasProperties(originalEdge) ? ' *' : ''}` : d.label;
    });

    // Nodes
    const nodeGroups = g
      .selectAll<SVGGElement, GraphNode & { dynamicRadius: number }>('g.node-group')
      .data(nodesWithDynamicRadius, d => d.id)
      .join(
        enter => {
          const nodeEnter = enter
            .append('g')
            .attr('class', 'node-group')
            .style('cursor', 'pointer')
            .attr('opacity', 0)
            .call(
              drag<SVGGElement, GraphNode & { dynamicRadius: number }>()
                .on('start', dragstarted)
                .on('drag', dragged)
                .on('end', dragended),
            );

          nodeEnter.append('circle').attr('class', 'node-circle').attr('r', 0);
          nodeEnter.append('g').attr('class', 'attribute-indicators-container');
          nodeEnter
            .append('text')
            .attr('class', 'node-label')
            .attr('text-anchor', 'middle')
            .attr('fill', '#e5e7eb');

          nodeEnter.transition().duration(TRANSITION_DURATION).delay(50).attr('opacity', 1);
          return nodeEnter;
        },
        update => update,
        exit => exit.remove(),
      );

    // Update Node Visuals (Radius, Color)
    nodeGroups
      .select('circle.node-circle')
      .transition()
      .duration(TRANSITION_DURATION)
      .attr('r', d => d.dynamicRadius)
      .attr('fill', d => getNodeColor(d.type))
      .attr('stroke', '#fff')
      .attr('stroke-width', 1.5);

    // Update Node Content (Labels, Indicators) - Static visual props
    nodeGroups
      .select('text.node-label')
      .text(d => d.label)
      .attr('dy', d => d.dynamicRadius + 12);

    nodeGroups.each(function (d_node) {
      const nodeGroupSelection = select(this);
      const propertiesArray = Object.entries(d_node.properties || {});
      const numProps = propertiesArray.length;
      const numVisibleIndicators = Math.min(numProps, MAX_VISUAL_PROPS);
      const indicatorsContainer = nodeGroupSelection.select<SVGGElement>(
        'g.attribute-indicators-container',
      );

      indicatorsContainer
        .selectAll<SVGCircleElement, [string, string]>('circle.node-attribute-indicator')
        .data(propertiesArray.slice(0, numVisibleIndicators), propEntry => propEntry[0])
        .join('circle')
        .attr('class', 'node-attribute-indicator')
        .on('click', event => {
          event.stopPropagation();
          onNodeClick(d_node, 'view_attributes');
        })
        .transition()
        .duration(TRANSITION_DURATION)
        .attr('r', ATTRIBUTE_INDICATOR_RADIUS)
        .attr('fill', '#14b8a6')
        .attr(
          'cx',
          (_, i) =>
            calculateIndicatorPositions(
              i,
              numVisibleIndicators,
              d_node.dynamicRadius,
              ATTRIBUTE_INDICATOR_RADIUS,
            ).cx,
        )
        .attr(
          'cy',
          (_, i) =>
            calculateIndicatorPositions(
              i,
              numVisibleIndicators,
              d_node.dynamicRadius,
              ATTRIBUTE_INDICATOR_RADIUS,
            ).cy,
        );
    });

    // Event Listeners
    linkPaths.on('click', (event, d) => {
      event.stopPropagation();
      const originalEdge = originalEdgesMap.get(d.id);
      if (originalEdge) onEdgeClick(originalEdge);
    });

    nodeGroups.on('click', (event, d) => {
      event.stopPropagation();
      onNodeClick(d);
    });

    nodeGroups.on('dblclick', (event, d) => {
      event.stopPropagation();
      const isFixed = d.fx != null;
      if (isFixed) {
        d.fx = null;
        d.fy = null;
        simulation.alphaTarget(0.3).restart();
      } else {
        d.fx = d.x;
        d.fy = d.y;
        simulation.alphaTarget(0);
      }
      updateNodePosition(d.id, d.x ?? 0, d.y ?? 0, d.fx ?? null, d.fy ?? null);
    });

    // Ticked Function
    function ticked() {
      linkPaths.attr('d', d => {
        const source = d.source;
        const target = d.target;
        if (
          typeof source.x !== 'number' ||
          typeof target.x !== 'number' ||
          typeof source.y !== 'number' ||
          typeof target.y !== 'number'
        )
          return null;

        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const dr = Math.sqrt(dx * dx + dy * dy) || 1;

        const targetPadding =
          target.dynamicRadius + ARROWHEAD_GAP_FROM_NODE + ARROWHEAD_MARKER_REFX;
        const sourcePadding = source.dynamicRadius + ARROWHEAD_GAP_FROM_NODE;

        const targetX = target.x - (dx / dr) * targetPadding;
        const targetY = target.y - (dy / dr) * targetPadding;
        const sourceX = source.x + (dx / dr) * sourcePadding;
        const sourceY = source.y + (dy / dr) * sourcePadding;

        return `M${sourceX},${sourceY}L${targetX},${targetY}`;
      });

      nodeGroups.attr('transform', d => `translate(${d.x || 0},${d.y || 0})`);
    }

    // Drag Functions
    function dragstarted(
      event: D3DragEvent<SVGGElement, GraphNode & { dynamicRadius: number }, any>,
      d: GraphNode & { dynamicRadius: number },
    ) {
      if (!event.active) simulation.alphaTarget(DRAG_ALPHA_TARGET).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(
      event: D3DragEvent<SVGGElement, GraphNode & { dynamicRadius: number }, any>,
      d: GraphNode & { dynamicRadius: number },
    ) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(
      event: D3DragEvent<SVGGElement, GraphNode & { dynamicRadius: number }, any>,
      d: GraphNode & { dynamicRadius: number },
    ) {
      if (!event.active) simulation.alphaTarget(0);
      if (d.fx === null || d.fx === undefined) {
        updateNodePosition(d.id, d.x ?? 0, d.y ?? 0, null, null);
      } else {
        updateNodePosition(d.id, d.fx, d.fy ?? 0, d.fx, d.fy ?? null);
      }
    }

    // Restart simulation gently
    simulation.alpha(SIMULATION_REHEAT_ALPHA).restart();
  }, [
    nodesWithDynamicRadius,
    edges,
    resolveNodeWithRadius,
    hasProperties,
    onNodeClick,
    onEdgeClick,
    updateNodePosition,
  ]);

  // --- Visual Updates (Selection/Highlighting) ---
  useEffect(() => {
    if (!gRef.current) return;
    const g = select(gRef.current as SVGGElement);
    const originalEdgesMap = new Map(edges.map(e => [e.id, e]));

    const hasHighlight = highlightedNodes.size > 0 || highlightedEdges.size > 0;

    // Update Links Visuals
    g.selectAll<SVGPathElement, D3ProcessedEdge>('path.link')
      .attr('stroke-dasharray', d =>
        originalEdgesMap.get(d.id)?.properties?.inferred === 'true' ? '5,5' : 'none',
      )
      .attr('marker-end', d =>
        highlightedEdges.has(d.id) ? 'url(#arrowhead-selected)' : 'url(#arrowhead-default)',
      )
      .transition()
      .duration(TRANSITION_DURATION)
      .attr('stroke', d => (highlightedEdges.has(d.id) ? '#a78bfa' : '#6b7280'))
      .attr('stroke-width', d => (highlightedEdges.has(d.id) ? 2.5 : 1.5))
      .attr('opacity', d => {
        if (hasHighlight) return highlightedEdges.has(d.id) ? 1.0 : 0.2;
        return selectedItem && !highlightedEdges.has(d.id) ? 0.2 : 1.0;
      });

    // Update Link Labels Visuals
    g.selectAll<SVGTextElement, D3ProcessedEdge>('text.link-label')
      .transition()
      .duration(TRANSITION_DURATION)
      .attr('opacity', d => {
        if (hasHighlight) return highlightedEdges.has(d.id) ? 1.0 : 0.2;
        return selectedItem && !highlightedEdges.has(d.id) ? 0.2 : 1.0;
      })
      .attr('fill', d => (highlightedEdges.has(d.id) ? '#e5e7eb' : '#9ca3af'));

    // Update Nodes Visuals
    const nodeGroups = g.selectAll<SVGGElement, GraphNode & { dynamicRadius: number }>(
      'g.node-group',
    );

    nodeGroups
      .transition()
      .duration(TRANSITION_DURATION)
      .attr('opacity', d => {
        if (hasHighlight) return highlightedNodes.has(d.id) ? 1.0 : 0.25;
        return selectedItem && !highlightedNodes.has(d.id) ? 0.25 : 1.0;
      });

    nodeGroups
      .select('circle.node-circle')
      .transition()
      .duration(TRANSITION_DURATION)
      .attr('r', d => d.dynamicRadius)
      .attr('fill', d => {
        if (isAddingEdge && edgeSourceNodeId === d.id) return '#fbbf24';
        return getNodeColor(d.type);
      })
      .attr('stroke', d =>
        d.fx != null ? '#f59e0b' : highlightedNodes.has(d.id) ? '#a78bfa' : '#4f46e5',
      )
      .attr('stroke-width', d =>
        d.fx != null || (selectedItem?.type === 'node' && selectedItem.item.id === d.id)
          ? 3
          : highlightedNodes.has(d.id)
            ? 2.5
            : 1.5,
      );

    nodeGroups
      .select('text.node-label')
      .transition()
      .duration(TRANSITION_DURATION)
      .attr('font-size', d => (highlightedNodes.has(d.id) ? '11px' : '10px'))
      .attr('opacity', d => {
        if (hasHighlight) return highlightedNodes.has(d.id) ? 1.0 : 0.4;
        return selectedItem && !highlightedNodes.has(d.id) ? 0.4 : 1.0;
      });
  }, [selectedItem, highlightedNodes, highlightedEdges, isAddingEdge, edgeSourceNodeId, edges]);

  // --- Resize Observer ---
  useEffect(() => {
    if (!svgRef.current || !simulationRef.current) return;
    const parentElement = svgRef.current.parentElement;
    if (!parentElement) return;

    const resizeObserver = new ResizeObserver(() => {
      const newWidth = parentElement.clientWidth;
      const newHeight = parentElement.clientHeight;
      const svg = select(svgRef.current);
      svg.attr('width', newWidth).attr('height', newHeight);

      const simulation = simulationRef.current;
      if (simulation) {
        // Removed 'center' force update
        (simulation.force('x') as any).x(newWidth / 2);
        (simulation.force('y') as any).y(newHeight / 2);
        simulation.alpha(0.3).restart();
      }
    });
    resizeObserver.observe(parentElement);

    return () => resizeObserver.disconnect();
  }, []);

  // --- Initial Setup (Zoom, Defs) ---
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = select(svgRef.current);

    if (!gRef.current) {
      gRef.current = svg.append('g').attr('class', 'zoomable-group').node();
    }
    const g = select(gRef.current as SVGGElement);

    svg.on('click', (event: MouseEvent) => {
      if (event.target === svg.node() || event.target === g.node()) {
        onCanvasClick();
      }
    });

    if (!zoomRef.current) {
      zoomRef.current = zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on('zoom', event => g.attr('transform', event.transform.toString()));
      svg.call(zoomRef.current);
    }

    svg.select('defs').remove();
    const defs = svg.append('defs');
    defs
      .append('marker')
      .attr('id', 'arrowhead-default')
      .attr('viewBox', '-0 -5 10 10')
      .attr('refX', ARROWHEAD_MARKER_REFX)
      .attr('refY', 0)
      .attr('orient', 'auto')
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .append('svg:path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#6b7280');
    defs
      .append('marker')
      .attr('id', 'arrowhead-selected')
      .attr('viewBox', '-0 -5 10 10')
      .attr('refX', ARROWHEAD_MARKER_REFX)
      .attr('refY', 0)
      .attr('orient', 'auto')
      .attr('markerWidth', 7)
      .attr('markerHeight', 7)
      .append('svg:path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#a78bfa');
  }, [onCanvasClick]);

  // Effect to handle focusing/zooming to a specific node
  useEffect(() => {
    if (focusedNodeId && svgRef.current && zoomRef.current) {
      const node = rawNodes.find(n => n.id === focusedNodeId);
      if (node && node.x != null && node.y != null) {
        const svg = select(svgRef.current);
        const width = svgRef.current.clientWidth;
        const height = svgRef.current.clientHeight;
        const scale = 1.5; // Zoom level

        // Calculate the transform to center the node
        const transform = d3ZoomIdentity
          .translate(width / 2, height / 2)
          .scale(scale)
          .translate(-node.x, -node.y);

        // Apply the transform with a smooth transition
        svg.transition().duration(750).call(zoomRef.current.transform, transform);
      }
    }
  }, [focusedNodeId, rawNodes]);

  return <svg ref={svgRef} className="w-full h-full" aria-hidden="true"></svg>;
};

export default GraphView;
