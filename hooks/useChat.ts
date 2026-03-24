import { useState, useCallback } from 'react';
import { GraphNode, GraphEdge } from '../types';
import { queryGraphWithGemini } from '../services/geminiService';

interface UseChatParams {
  nodes: GraphNode[];
  edges: GraphEdge[];
  setNodes: React.Dispatch<React.SetStateAction<GraphNode[]>>;
  setEdges: React.Dispatch<React.SetStateAction<GraphEdge[]>>;
  setNodeTypes: React.Dispatch<React.SetStateAction<string[]>>;
  setEdgeTypes: React.Dispatch<React.SetStateAction<string[]>>;
  setAttributeKeys: React.Dispatch<React.SetStateAction<string[]>>;
  setHighlightedPath: React.Dispatch<
    React.SetStateAction<{ nodes: string[]; edges: string[] } | null>
  >;
}

export function useChat({
  nodes,
  edges,
  setNodes,
  setEdges,
  setNodeTypes,
  setEdgeTypes,
  setAttributeKeys,
  setHighlightedPath,
}: UseChatParams) {
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<
    { id: string; role: 'user' | 'model'; content: string }[]
  >([]);
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);

  const handleSendMessage = useCallback(
    async (message: string, mode: 'query' | 'build') => {
      if (!message.trim() || isChatLoading) return;

      const newUserMessage = { id: Date.now().toString(), role: 'user' as const, content: message };
      setChatMessages(prev => [...prev, newUserMessage]);
      setIsChatLoading(true);

      try {
        const history = chatMessages.map(msg => ({
          role: msg.role,
          parts: [{ text: msg.content }],
        }));

        const response = await queryGraphWithGemini({ nodes, edges }, message, history, mode);
        const newModelMessage = {
          id: (Date.now() + 1).toString(),
          role: 'model' as const,
          content: response.answer,
        };
        setChatMessages(prev => [...prev, newModelMessage]);

        if (
          response.highlight &&
          (response.highlight.nodes.length > 0 || response.highlight.edges.length > 0)
        ) {
          setHighlightedPath(response.highlight);
        } else {
          setHighlightedPath(null);
        }

        if (response.graphUpdates) {
          const { nodesToAdd, edgesToAdd } = response.graphUpdates;

          const allNodes = [
            ...nodes.map(n => ({ ...n, id: String(n.id).trim(), label: String(n.label).trim() })),
            ...(nodesToAdd || []).map(n => ({
              ...n,
              id: String(n.id).trim(),
              label: String(n.label).trim(),
            })),
          ];
          const nodeLabelToId = new Map(allNodes.map(n => [n.label.toLowerCase(), n.id]));
          const nodeIdToLowerToId = new Map(allNodes.map(n => [n.id.toLowerCase(), n.id]));
          const nodeIdSet = new Set(allNodes.map(n => n.id));

          if (nodesToAdd && nodesToAdd.length > 0) {
            setNodes(prev => {
              const existingIds = new Set(prev.map(n => String(n.id).trim()));
              const uniqueNewNodes: GraphNode[] = [];
              for (const n of nodesToAdd) {
                const strId = String(n.id).trim();
                if (!existingIds.has(strId)) {
                  existingIds.add(strId);
                  uniqueNewNodes.push({
                    ...n,
                    id: strId,
                    label: String(n.label).trim(),
                    type: String(n.type || 'Concept').trim(),
                    index: prev.length + uniqueNewNodes.length,
                    vx: 0,
                    vy: 0,
                    dynamicRadius: 15,
                  });
                }
              }
              return [...prev, ...uniqueNewNodes];
            });
            setNodeTypes(prev => {
              const types = new Set(prev);
              nodesToAdd.forEach(n => types.add(n.type));
              return Array.from(types);
            });
          }

          if (edgesToAdd && edgesToAdd.length > 0) {
            setEdges(prev => {
              const existingIds = new Set(prev.map(e => String(e.id)));
              const newEdges = edgesToAdd
                .map((e, i) => {
                  let newId = e.id
                    ? String(e.id)
                    : `e_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 5)}`;
                  if (existingIds.has(newId)) {
                    newId = `e_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 5)}`;
                  }
                  existingIds.add(newId);

                  let source =
                    typeof e.source === 'object'
                      ? (e.source as any).id || (e.source as any).label
                      : String(e.source);
                  let target =
                    typeof e.target === 'object'
                      ? (e.target as any).id || (e.target as any).label
                      : String(e.target);
                  source = source.trim();
                  target = target.trim();

                  if (!nodeIdSet.has(source)) {
                    if (nodeIdToLowerToId.has(source.toLowerCase())) {
                      source = nodeIdToLowerToId.get(source.toLowerCase())!;
                    } else if (nodeLabelToId.has(source.toLowerCase())) {
                      source = nodeLabelToId.get(source.toLowerCase())!;
                    } else {
                      const match = allNodes.find(
                        n =>
                          n.label.toLowerCase().includes(source.toLowerCase()) ||
                          source.toLowerCase().includes(n.label.toLowerCase()),
                      );
                      if (match) source = match.id;
                    }
                  }

                  if (!nodeIdSet.has(target)) {
                    if (nodeIdToLowerToId.has(target.toLowerCase())) {
                      target = nodeIdToLowerToId.get(target.toLowerCase())!;
                    } else if (nodeLabelToId.has(target.toLowerCase())) {
                      target = nodeLabelToId.get(target.toLowerCase())!;
                    } else {
                      const match = allNodes.find(
                        n =>
                          n.label.toLowerCase().includes(target.toLowerCase()) ||
                          target.toLowerCase().includes(n.label.toLowerCase()),
                      );
                      if (match) target = match.id;
                    }
                  }

                  return { ...e, id: newId, source, target, label: String(e.label) };
                })
                .filter(e => nodeIdSet.has(e.source) && nodeIdSet.has(e.target));

              return [...prev, ...newEdges];
            });
            setEdgeTypes(prev => {
              const types = new Set(prev);
              edgesToAdd.forEach(e => types.add(e.label));
              return Array.from(types);
            });
          }

          if ((nodesToAdd && nodesToAdd.length > 0) || (edgesToAdd && edgesToAdd.length > 0)) {
            setAttributeKeys(prev => {
              const keys = new Set(prev);
              if (nodesToAdd)
                nodesToAdd.forEach(n => {
                  if (n.properties) Object.keys(n.properties).forEach(k => keys.add(k));
                });
              if (edgesToAdd)
                edgesToAdd.forEach(e => {
                  if (e.properties) Object.keys(e.properties).forEach(k => keys.add(k));
                });
              return Array.from(keys);
            });
          }
        }
      } catch (error) {
        console.error('Chat error:', error);
        const errorMessage = {
          id: (Date.now() + 1).toString(),
          role: 'model' as const,
          content: 'Sorry, I encountered an error while processing your request.',
        };
        setChatMessages(prev => [...prev, errorMessage]);
      } finally {
        setIsChatLoading(false);
      }
    },
    [
      chatMessages,
      nodes,
      edges,
      setNodes,
      setEdges,
      setNodeTypes,
      setEdgeTypes,
      setAttributeKeys,
      setHighlightedPath,
      isChatLoading,
    ],
  );

  return {
    isChatOpen,
    setIsChatOpen,
    chatMessages,
    isChatLoading,
    handleSendMessage,
  };
}
