import { useCallback, useRef } from 'react';
import { GraphNode, GraphEdge, SavedGraphFile } from '../types';
import { parseExcelToGraph, ParsedExcelData } from '../services/excelProcessor';

interface UseFileImportParams {
  nodes: GraphNode[];
  edges: GraphEdge[];
  setNodes: React.Dispatch<React.SetStateAction<GraphNode[]>>;
  setEdges: React.Dispatch<React.SetStateAction<GraphEdge[]>>;
  setNodeTypes: React.Dispatch<React.SetStateAction<string[]>>;
  setEdgeTypes: React.Dispatch<React.SetStateAction<string[]>>;
  setAttributeKeys: React.Dispatch<React.SetStateAction<string[]>>;
  clearSelection: () => void;
  isAnyLoading: boolean;
  // Shared processing state (owned by gemini interaction but needed for Excel import UI)
  setIsProcessingDocument: React.Dispatch<React.SetStateAction<boolean>>;
  setGeminiProgressMessage: React.Dispatch<React.SetStateAction<string>>;
  isCancelledRef: React.MutableRefObject<boolean>;
}

export function useFileImport({
  nodes,
  edges,
  setNodes,
  setEdges,
  setNodeTypes,
  setEdgeTypes,
  setAttributeKeys,
  clearSelection,
  isAnyLoading,
  setIsProcessingDocument,
  setGeminiProgressMessage,
  isCancelledRef,
}: UseFileImportParams) {
  const loadGraphInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);

  // --- JSON Import ---

  const handleImportJsonClick = useCallback(() => {
    if (isAnyLoading) return;
    loadGraphInputRef.current?.click();
  }, [isAnyLoading]);

  const handleLoadGraphFile = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      if (
        !window.confirm(
          'This will merge the loaded graph with your current graph. Do you want to continue?',
        )
      ) {
        if (loadGraphInputRef.current) loadGraphInputRef.current.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = e => {
        try {
          const text = e.target?.result;
          if (typeof text !== 'string') throw new Error('Failed to read file content.');

          const parsedData = JSON.parse(text) as SavedGraphFile;
          if (!parsedData || !Array.isArray(parsedData.nodes) || !Array.isArray(parsedData.edges)) {
            throw new Error(
              'Invalid graph file format. Essential keys (nodes, edges) are missing.',
            );
          }

          const currentNodesMap = new Map(nodes.map(n => [n.id, n]));
          const currentEdgesMap = new Map(edges.map(e => [e.id, e]));

          const nodesToMerge = parsedData.nodes.map(n => ({
            ...n,
            properties: n.properties || {},
            x: n.x,
            y: n.y,
            fx: n.fx ?? null,
            fy: n.fy ?? null,
          }));

          const loadedNodesMap = new Map(nodesToMerge.map(n => [n.id, n]));

          const mergedNodes: GraphNode[] = nodes.map(existingNode => {
            const loadedNode = loadedNodesMap.get(existingNode.id);
            if (loadedNode) return { ...existingNode, ...loadedNode } as GraphNode;
            return existingNode;
          });

          nodesToMerge.forEach(loadedNode => {
            if (!currentNodesMap.has(loadedNode.id)) {
              mergedNodes.push(loadedNode as GraphNode);
            }
          });

          const mergedEdges: GraphEdge[] = [...edges];
          parsedData.edges.forEach(loadedEdge => {
            if (!currentEdgesMap.has(loadedEdge.id)) {
              mergedEdges.push(loadedEdge);
            }
          });

          setNodes(mergedNodes);
          setEdges(mergedEdges);
          setNodeTypes(prev => Array.from(new Set([...prev, ...(parsedData.nodeTypes || [])])));
          setEdgeTypes(prev => Array.from(new Set([...prev, ...(parsedData.edgeTypes || [])])));
          setAttributeKeys(prev =>
            Array.from(new Set([...prev, ...(parsedData.attributeKeys || [])])),
          );

          clearSelection();
          alert('Graph merged successfully from JSON!');
        } catch (error) {
          console.error('Error loading graph file:', error);
          alert(
            `Failed to load graph: ${error instanceof Error ? error.message : 'An unknown error occurred.'}`,
          );
        } finally {
          if (loadGraphInputRef.current) loadGraphInputRef.current.value = '';
        }
      };
      reader.onerror = () => alert('Error reading file.');
      reader.readAsText(file);
    },
    [
      nodes,
      edges,
      setNodes,
      setEdges,
      setNodeTypes,
      setEdgeTypes,
      setAttributeKeys,
      clearSelection,
    ],
  );

  // --- Excel Import ---

  const handleImportExcelClick = useCallback(() => {
    if (isAnyLoading) return;
    excelInputRef.current?.click();
  }, [isAnyLoading]);

  const handleExcelFileUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setIsProcessingDocument(true);
      setGeminiProgressMessage('Processing Excel file...');
      isCancelledRef.current = false;

      try {
        const parsedData: ParsedExcelData = await parseExcelToGraph(file);
        if (isCancelledRef.current) throw new Error('Processing cancelled by user.');

        const loadedNodes = parsedData.nodes.map(n => ({
          ...n,
          properties: n.properties || {},
        }));

        const loadedNodesMap = new Map(loadedNodes.map(n => [n.id, n]));
        const currentNodesMap = new Map(nodes.map(n => [n.id, n]));

        const mergedNodesList: GraphNode[] = nodes.map(existingNode => {
          const loadedNode = loadedNodesMap.get(existingNode.id);
          if (loadedNode) {
            return {
              ...existingNode,
              ...loadedNode,
              properties: { ...existingNode.properties, ...loadedNode.properties },
            } as GraphNode;
          }
          return existingNode;
        });

        loadedNodes.forEach(loadedNode => {
          if (!currentNodesMap.has(loadedNode.id)) {
            mergedNodesList.push(loadedNode as GraphNode);
          }
        });

        const currentEdgesMap = new Map(edges.map(e => [e.id, e]));
        const mergedEdgesList = [...edges];
        parsedData.edges.forEach(loadedEdge => {
          if (!currentEdgesMap.has(loadedEdge.id)) {
            mergedEdgesList.push(loadedEdge);
          }
        });

        setNodes(mergedNodesList);
        setEdges(mergedEdgesList);
        setNodeTypes(prev => Array.from(new Set([...prev, ...parsedData.nodeTypes])));
        setEdgeTypes(prev => Array.from(new Set([...prev, ...parsedData.edgeTypes])));
        setAttributeKeys(prev => Array.from(new Set([...prev, ...parsedData.attributeKeys])));

        clearSelection();
        alert('Graph data from Excel merged successfully!');
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
        if (errorMessage.includes('Processing cancelled by user.')) {
          console.log('[useFileImport.handleExcelFileUpload] Excel processing cancelled.');
        } else {
          console.error('Error loading graph from Excel file:', error);
          alert(`Failed to load graph from Excel: ${errorMessage}`);
        }
      } finally {
        if (excelInputRef.current) excelInputRef.current.value = '';
        setIsProcessingDocument(false);
        if (!isCancelledRef.current) setGeminiProgressMessage('');
      }
    },
    [
      nodes,
      edges,
      setNodes,
      setEdges,
      setNodeTypes,
      setEdgeTypes,
      setAttributeKeys,
      clearSelection,
      setIsProcessingDocument,
      setGeminiProgressMessage,
      isCancelledRef,
    ],
  );

  return {
    loadGraphInputRef,
    excelInputRef,
    handleImportJsonClick,
    handleLoadGraphFile,
    handleImportExcelClick,
    handleExcelFileUpload,
  };
}
