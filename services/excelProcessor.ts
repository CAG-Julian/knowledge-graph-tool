import * as XLSX from 'xlsx';
import { GraphNode, GraphEdge } from '../types';
import { DEFAULT_ATTRIBUTE_KEYS, DEFAULT_EDGE_TYPES, DEFAULT_NODE_TYPES } from '../constants';

// Defines the structure for data returned by parsing an Excel file, similar to SavedGraphFile
export interface ParsedExcelData {
  nodes: Omit<GraphNode, 'index' | 'x' | 'y' | 'vx' | 'vy' | 'fx' | 'fy' | 'dynamicRadius'>[];
  edges: GraphEdge[]; // source/target will be string IDs
  nodeTypes: string[];
  edgeTypes: string[];
  attributeKeys: string[];
}

const NODES_SHEET_NAME = 'Nodes';
const EDGES_SHEET_NAME = 'Edges';
const NODE_TYPES_SHEET_NAME = 'NodeTypes';
const EDGE_TYPES_SHEET_NAME = 'EdgeTypes';
const ATTRIBUTE_KEYS_SHEET_NAME = 'AttributeKeys';

const RESERVED_NODE_COLUMNS = ['id', 'label', 'type'];
const RESERVED_EDGE_COLUMNS = ['id', 'source_node_id', 'target_node_id', 'label'];

export const parseExcelToGraph = async (file: File): Promise<ParsedExcelData> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = event => {
      try {
        const arrayBuffer = event.target?.result;
        if (!arrayBuffer) {
          throw new Error('Failed to read file array buffer.');
        }
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });

        // --- Process Nodes Sheet ---
        const nodesSheet = workbook.Sheets[NODES_SHEET_NAME];
        if (!nodesSheet) {
          throw new Error(`Sheet "${NODES_SHEET_NAME}" not found in the Excel file.`);
        }
        const rawNodes = XLSX.utils.sheet_to_json<any>(nodesSheet, { defval: '' });

        const importedNodes: ParsedExcelData['nodes'] = [];
        const foundNodeTypes = new Set<string>();
        const foundAttributeKeys = new Set<string>();

        for (const rawNode of rawNodes) {
          if (!rawNode.id || typeof rawNode.id !== 'string' || !rawNode.id.trim()) {
            console.warn('Skipping node due to missing or invalid ID:', rawNode);
            continue;
          }
          if (!rawNode.label || typeof rawNode.label !== 'string' || !rawNode.label.trim()) {
            console.warn(`Skipping node ID "${rawNode.id}" due to missing or invalid label.`);
            continue;
          }
          if (!rawNode.type || typeof rawNode.type !== 'string' || !rawNode.type.trim()) {
            console.warn(`Skipping node ID "${rawNode.id}" due to missing or invalid type.`);
            continue;
          }

          const properties: Record<string, string> = {};
          for (const key in rawNode) {
            if (rawNode.hasOwnProperty(key) && !RESERVED_NODE_COLUMNS.includes(key.toLowerCase())) {
              const propValue = String(rawNode[key]).trim();
              if (propValue) {
                // Only add property if it has a value
                properties[key.trim()] = propValue;
                foundAttributeKeys.add(key.trim());
              }
            }
          }

          importedNodes.push({
            id: String(rawNode.id).trim(),
            label: String(rawNode.label).trim(),
            type: String(rawNode.type).trim(),
            properties,
          });
          foundNodeTypes.add(String(rawNode.type).trim());
        }

        // --- Process Edges Sheet ---
        const edgesSheet = workbook.Sheets[EDGES_SHEET_NAME];
        if (!edgesSheet) {
          throw new Error(`Sheet "${EDGES_SHEET_NAME}" not found in the Excel file.`);
        }
        const rawEdges = XLSX.utils.sheet_to_json<any>(edgesSheet, { defval: '' });
        const importedEdges: ParsedExcelData['edges'] = [];
        const foundEdgeTypes = new Set<string>();
        const nodeIds = new Set(importedNodes.map(n => n.id));

        for (const rawEdge of rawEdges) {
          if (!rawEdge.id || typeof rawEdge.id !== 'string' || !rawEdge.id.trim()) {
            console.warn('Skipping edge due to missing or invalid ID:', rawEdge);
            continue;
          }
          const sourceId = String(rawEdge.source_node_id).trim();
          const targetId = String(rawEdge.target_node_id).trim();

          if (!sourceId || !nodeIds.has(sourceId)) {
            console.warn(
              `Skipping edge ID "${rawEdge.id}" due to missing or invalid source_node_id: "${sourceId}".`,
            );
            continue;
          }
          if (!targetId || !nodeIds.has(targetId)) {
            console.warn(
              `Skipping edge ID "${rawEdge.id}" due to missing or invalid target_node_id: "${targetId}".`,
            );
            continue;
          }
          if (!rawEdge.label || typeof rawEdge.label !== 'string' || !rawEdge.label.trim()) {
            console.warn(`Skipping edge ID "${rawEdge.id}" due to missing or invalid label.`);
            continue;
          }

          const properties: Record<string, string> = {};
          for (const key in rawEdge) {
            if (rawEdge.hasOwnProperty(key) && !RESERVED_EDGE_COLUMNS.includes(key.toLowerCase())) {
              const propValue = String(rawEdge[key]).trim();
              if (propValue) {
                properties[key.trim()] = propValue;
                foundAttributeKeys.add(key.trim());
              }
            }
          }

          importedEdges.push({
            id: String(rawEdge.id).trim(),
            source: sourceId,
            target: targetId,
            label: String(rawEdge.label).trim(),
            properties,
          });
          foundEdgeTypes.add(String(rawEdge.label).trim());
        }

        // --- Process Optional Sheets (NodeTypes, EdgeTypes, AttributeKeys) ---
        // These are primarily for completeness if present, but data from Nodes/Edges sheets takes precedence for discovery.
        const nodeTypesSheet = workbook.Sheets[NODE_TYPES_SHEET_NAME];
        if (nodeTypesSheet) {
          const rawNodeTypes = XLSX.utils.sheet_to_json<any>(nodeTypesSheet, {
            header: 1,
            defval: '',
          });
          rawNodeTypes.slice(1).forEach(row => {
            // Skip header row
            if (row[0] && String(row[0]).trim()) foundNodeTypes.add(String(row[0]).trim());
          });
        }

        const edgeTypesSheet = workbook.Sheets[EDGE_TYPES_SHEET_NAME];
        if (edgeTypesSheet) {
          const rawEdgeTypes = XLSX.utils.sheet_to_json<any>(edgeTypesSheet, {
            header: 1,
            defval: '',
          });
          rawEdgeTypes.slice(1).forEach(row => {
            // Skip header row
            if (row[0] && String(row[0]).trim()) foundEdgeTypes.add(String(row[0]).trim());
          });
        }

        const attributeKeysSheet = workbook.Sheets[ATTRIBUTE_KEYS_SHEET_NAME];
        if (attributeKeysSheet) {
          const rawAttributeKeys = XLSX.utils.sheet_to_json<any>(attributeKeysSheet, {
            header: 1,
            defval: '',
          });
          rawAttributeKeys.slice(1).forEach(row => {
            // Skip header row
            if (row[0] && String(row[0]).trim()) foundAttributeKeys.add(String(row[0]).trim());
          });
        }

        resolve({
          nodes: importedNodes,
          edges: importedEdges,
          nodeTypes: foundNodeTypes.size > 0 ? Array.from(foundNodeTypes) : DEFAULT_NODE_TYPES,
          edgeTypes: foundEdgeTypes.size > 0 ? Array.from(foundEdgeTypes) : DEFAULT_EDGE_TYPES,
          attributeKeys:
            foundAttributeKeys.size > 0 ? Array.from(foundAttributeKeys) : DEFAULT_ATTRIBUTE_KEYS,
        });
      } catch (error) {
        console.error('Error parsing Excel file:', error);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    };
    reader.onerror = error => {
      console.error('FileReader error:', error);
      reject(new Error('Failed to read the Excel file.'));
    };
    reader.readAsArrayBuffer(file);
  });
};

export const exportGraphToExcel = (
  nodes: GraphNode[],
  edges: GraphEdge[],
  nodeTypes: string[],
  edgeTypes: string[],
  attributeKeys: string[],
): void => {
  try {
    const workbook = XLSX.utils.book_new();

    // --- Prepare Nodes Sheet ---
    const nodesForSheet = nodes.map(node => {
      const { index, x, y, vx, vy, fx, fy, dynamicRadius, properties, ...coreNodeData } = node;
      const flatNode: any = { ...coreNodeData };
      if (properties) {
        for (const key in properties) {
          flatNode[key] = properties[key];
        }
      }
      return flatNode;
    });
    const nodesSheet = XLSX.utils.json_to_sheet(nodesForSheet);
    XLSX.utils.book_append_sheet(workbook, nodesSheet, NODES_SHEET_NAME);

    // --- Prepare Edges Sheet ---
    const edgesForSheet = edges.map(edge => {
      const { index, source, target, properties, ...coreEdgeData } = edge;
      const flatEdge: any = {
        ...coreEdgeData,
        source_node_id: typeof source === 'string' ? source : (source as GraphNode).id,
        target_node_id: typeof target === 'string' ? target : (target as GraphNode).id,
      };
      if (properties) {
        for (const key in properties) {
          flatEdge[key] = properties[key];
        }
      }
      return flatEdge;
    });
    const edgesSheet = XLSX.utils.json_to_sheet(edgesForSheet);
    XLSX.utils.book_append_sheet(workbook, edgesSheet, EDGES_SHEET_NAME);

    // --- Prepare NodeTypes Sheet ---
    const nodeTypesForSheet = nodeTypes.map(nt => ({ NodeType: nt }));
    const nodeTypesSheet = XLSX.utils.json_to_sheet(nodeTypesForSheet);
    XLSX.utils.book_append_sheet(workbook, nodeTypesSheet, NODE_TYPES_SHEET_NAME);

    // --- Prepare EdgeTypes Sheet ---
    const edgeTypesForSheet = edgeTypes.map(et => ({ EdgeType: et }));
    const edgeTypesSheet = XLSX.utils.json_to_sheet(edgeTypesForSheet);
    XLSX.utils.book_append_sheet(workbook, edgeTypesSheet, EDGE_TYPES_SHEET_NAME);

    // --- Prepare AttributeKeys Sheet ---
    const attributeKeysForSheet = attributeKeys.map(ak => ({ AttributeKey: ak }));
    const attributeKeysSheet = XLSX.utils.json_to_sheet(attributeKeysForSheet);
    XLSX.utils.book_append_sheet(workbook, attributeKeysSheet, ATTRIBUTE_KEYS_SHEET_NAME);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    XLSX.writeFile(workbook, `knowledge_graph_${timestamp}.xlsx`);
  } catch (error) {
    console.error('Error exporting graph to Excel:', error);
    throw new Error('Failed to export graph to Excel.');
  }
};
