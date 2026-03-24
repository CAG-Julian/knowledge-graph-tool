import { useCallback } from 'react';
import { GraphNode, GraphEdge } from '../types';
import { exportGraphToExcel } from '../services/excelProcessor';
import { exportToCypher, exportToOwl } from '../services/exportService';

// Helper to trigger file download
const downloadFile = (filename: string, content: string, mimeType: string) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

interface UseFileExportParams {
  nodes: GraphNode[];
  edges: GraphEdge[];
  nodeTypes: string[];
  edgeTypes: string[];
  attributeKeys: string[];
  isAnyLoading: boolean;
}

export function useFileExport({
  nodes,
  edges,
  nodeTypes,
  edgeTypes,
  attributeKeys,
  isAnyLoading,
}: UseFileExportParams) {
  const handleExportJson = useCallback(() => {
    if (isAnyLoading) return;
    const nodesToSave = nodes.map(node => {
      const { index, vx, vy, dynamicRadius, ...rest } = node;
      return rest;
    });
    const graphData = {
      nodes: nodesToSave,
      edges,
      nodeTypes,
      edgeTypes,
      attributeKeys,
      metadata: { savedAt: new Date().toISOString(), appVersion: '0.2.0' },
    };
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    downloadFile(
      `knowledge_graph_${timestamp}.json`,
      JSON.stringify(graphData, null, 2),
      'application/json',
    );
    alert('Graph saved to JSON successfully!');
  }, [nodes, edges, nodeTypes, edgeTypes, attributeKeys, isAnyLoading]);

  const handleExportExcel = useCallback(() => {
    if (isAnyLoading) return;
    try {
      exportGraphToExcel(nodes, edges, nodeTypes, edgeTypes, attributeKeys);
      alert('Graph exported to Excel successfully!');
    } catch (error) {
      console.error('Error exporting graph to Excel:', error);
      alert(
        `Failed to export graph to Excel: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }, [nodes, edges, nodeTypes, edgeTypes, attributeKeys, isAnyLoading]);

  const handleExportCypher = useCallback(() => {
    if (isAnyLoading) return;
    try {
      const cypherScript = exportToCypher(nodes, edges, nodeTypes);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      downloadFile(
        `knowledge_graph_${timestamp}.cypher`,
        cypherScript,
        'application/x-cypher-query',
      );
      alert('Graph exported to Cypher successfully!');
    } catch (error) {
      console.error('Error exporting to Cypher:', error);
      alert(
        `Failed to export to Cypher: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }, [nodes, edges, nodeTypes, isAnyLoading]);

  const handleExportOwl = useCallback(() => {
    if (isAnyLoading) return;
    try {
      const owlXml = exportToOwl(nodes, edges, nodeTypes, edgeTypes);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      downloadFile(`knowledge_graph_${timestamp}.owl`, owlXml, 'application/rdf+xml');
      alert('Graph exported to OWL (RDF/XML) successfully!');
    } catch (error) {
      console.error('Error exporting to OWL:', error);
      alert(`Failed to export to OWL: ${error instanceof Error ? error.message : String(error)}`);
    }
  }, [nodes, edges, nodeTypes, edgeTypes, isAnyLoading]);

  return { handleExportJson, handleExportExcel, handleExportCypher, handleExportOwl };
}
