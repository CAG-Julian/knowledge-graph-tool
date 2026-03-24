export interface GraphNode {
  id: string;
  label: string;
  type: string;
  properties?: Record<string, string>;

  // Explicitly defined D3 simulation properties (optional)
  index?: number;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
  dynamicRadius?: number; // For dynamic node sizing in visualization
}

export interface GraphEdge {
  id: string;
  /** Always a node ID (string) inside React state and props passed from App.tsx.
      It becomes a GraphNode object only within the D3 simulation's copy of edges in GraphView.tsx. */
  source: string | GraphNode;
  target: string | GraphNode;
  label: string;
  properties?: Record<string, string>; // Will be used for 'inferred' property, e.g. properties: { inferred: "true" }
  index?: number; // D3 might add this
}

export type SelectionType =
  | { type: 'node'; item: GraphNode; intent?: 'view_attributes' }
  | { type: 'edge'; item: GraphEdge; intent?: 'view_attributes' }
  | null;

// Interface for the structure of the saved graph file
export interface SavedGraphFile {
  nodes: Omit<GraphNode, 'index' | 'vx' | 'vy' | 'dynamicRadius'>[];
  edges: GraphEdge[];
  nodeTypes: string[];
  edgeTypes: string[];
  attributeKeys?: string[];
  metadata?: {
    savedAt?: string;
    appVersion?: string;
  };
  savedAt?: string;
  appVersion?: string;
}

// Omit the D3 specific properties for initial graph suggestion from Gemini
// as they will be initialized by the D3 simulation or frontend logic.
export interface SuggestedGraph {
  nodes: Omit<GraphNode, 'x' | 'y' | 'fx' | 'fy' | 'vx' | 'vy' | 'index' | 'dynamicRadius'>[];
  edges: GraphEdge[]; // Edges from Gemini will have string IDs for source/target
}
