import { useState, useCallback } from 'react';
import { GraphNode, GraphEdge, SelectionType } from './types';
import GraphView from './components/GraphView';
import GraphView3D from './components/GraphView3D';
import SidePanel from './components/SidePanel';
import Toolbar from './components/Toolbar';
import GeminiInteractionModal from './components/GeminiInteractionModal';
import PostCancellationDialog from './components/PostCancellationDialog';
import KnowledgeGraphInfoModal from './components/KnowledgeGraphInfoModal';
import ChatPanel from './components/ChatPanel';
import ConfirmModal from './components/ConfirmModal';
import ApiKeyModal from './components/ApiKeyModal';

import { useGraphState } from './hooks/useGraphState';
import { useInteractionMode } from './hooks/useInteractionMode';
import { useGeminiInteraction } from './hooks/useGeminiInteraction';
import { useFileImport } from './hooks/useFileImport';
import { useFileExport } from './hooks/useFileExport';
import { useChat } from './hooks/useChat';

const App = () => {
  // Shared selection state — used by both graph operations and interaction modes
  const [selectedItem, setSelectedItem] = useState<SelectionType>(null);

  // --- Hook Composition ---

  const graph = useGraphState();

  const interaction = useInteractionMode({
    nodes: graph.nodes,
    edges: graph.edges,
    edgeTypes: graph.edgeTypes,
    setEdges: graph.setEdges,
    selectedItem,
    setSelectedItem,
  });

  const { fileInputRef, isCancelledRef, lastExtractedDocumentTextRef, ...gemini } =
    useGeminiInteraction({
      nodeTypes: graph.nodeTypes,
      edgeTypes: graph.edgeTypes,
      applyMergedGraph: graph.applyMergedGraph,
    });

  const { loadGraphInputRef, excelInputRef, ...fileImport } = useFileImport({
    nodes: graph.nodes,
    edges: graph.edges,
    setNodes: graph.setNodes,
    setEdges: graph.setEdges,
    setNodeTypes: graph.setNodeTypes,
    setEdgeTypes: graph.setEdgeTypes,
    setAttributeKeys: graph.setAttributeKeys,
    clearSelection: interaction.clearSelection,
    isAnyLoading: gemini.isAnyLoading,
    setIsProcessingDocument: gemini.setIsProcessingDocument,
    setGeminiProgressMessage: gemini.setGeminiProgressMessage,
    isCancelledRef: isCancelledRef,
  });

  const fileExport = useFileExport({
    nodes: graph.nodes,
    edges: graph.edges,
    nodeTypes: graph.nodeTypes,
    edgeTypes: graph.edgeTypes,
    attributeKeys: graph.attributeKeys,
    isAnyLoading: gemini.isAnyLoading,
  });

  const chat = useChat({
    nodes: graph.nodes,
    edges: graph.edges,
    setNodes: graph.setNodes,
    setEdges: graph.setEdges,
    setNodeTypes: graph.setNodeTypes,
    setEdgeTypes: graph.setEdgeTypes,
    setAttributeKeys: graph.setAttributeKeys,
    setHighlightedPath: interaction.setHighlightedPath,
  });

  // --- Wiring: CRUD + Selection ---

  const handleAddNode = useCallback(
    (label: string, type: string) => {
      const result = graph.addNode(label, type);
      if (result?.isExisting) {
        setSelectedItem({ type: 'node', item: result.node });
      }
    },
    [graph.addNode],
  );

  const handleUpdateNode = useCallback(
    (updatedNode: GraphNode) => {
      const result = graph.updateNode(updatedNode, selectedItem);
      if (result) {
        setSelectedItem({ type: 'node', item: result, intent: selectedItem?.intent });
      } else if (selectedItem?.type === 'node') {
        // Force re-render to reset form on validation failure
        setSelectedItem({ type: 'node', item: selectedItem.item, intent: selectedItem?.intent });
      }
    },
    [graph.updateNode, selectedItem],
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      graph.deleteNode(nodeId);
      setSelectedItem(prev => (prev?.item.id === nodeId ? null : prev));
      interaction.onNodeDeleted(nodeId);
    },
    [graph.deleteNode, interaction.onNodeDeleted],
  );

  const handleAddEdge = useCallback(
    (sourceId: string, targetId: string, label: string) => {
      const result = graph.addEdge(sourceId, targetId, label);
      if (result) {
        setSelectedItem({ type: 'edge', item: result });
      }
    },
    [graph.addEdge],
  );

  const handleUpdateEdge = useCallback(
    (updatedEdge: GraphEdge) => {
      const result = graph.updateEdge(updatedEdge, selectedItem);
      if (result) {
        setSelectedItem({ type: 'edge', item: result, intent: selectedItem?.intent });
      } else if (selectedItem?.type === 'edge') {
        setSelectedItem({
          type: 'edge',
          item: selectedItem.item as GraphEdge,
          intent: selectedItem?.intent,
        });
      }
    },
    [graph.updateEdge, selectedItem],
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      graph.deleteEdge(edgeId);
      setSelectedItem(prev => (prev?.item.id === edgeId ? null : prev));
    },
    [graph.deleteEdge],
  );

  const updateNodePosition = useCallback(
    (nodeId: string, x: number, y: number, fx: number | null, fy: number | null) => {
      graph.setNodes(prev => prev.map(n => (n.id === nodeId ? { ...n, x, y, fx, fy } : n)));
    },
    [graph.setNodes],
  );

  // --- Render ---

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-gray-100 overflow-hidden">
      <input
        type="file"
        ref={fileInputRef}
        onChange={gemini.handleFileUpload}
        style={{ display: 'none' }}
        accept=".pdf,.docx"
        disabled={gemini.isAnyLoading || !gemini.geminiClientReady}
      />
      <input
        type="file"
        ref={loadGraphInputRef}
        onChange={fileImport.handleLoadGraphFile}
        style={{ display: 'none' }}
        accept=".json"
        disabled={gemini.isAnyLoading}
      />
      <input
        type="file"
        ref={excelInputRef}
        onChange={fileImport.handleExcelFileUpload}
        style={{ display: 'none' }}
        accept=".xlsx,.xls"
        disabled={gemini.isAnyLoading}
      />

      <Toolbar
        nodes={graph.nodes}
        onNodeFocus={interaction.handleNodeFocus}
        onAddNodeClick={() => {
          if (gemini.isAnyLoading) return;
          interaction.clearSelection();
        }}
        isAddingEdge={interaction.isAddingEdge}
        onToggleAddEdgeMode={() => {
          if (gemini.isAnyLoading) return;
          interaction.toggleAddEdgeMode();
        }}
        isFindingPath={interaction.isFindingPath}
        onToggleFindPathMode={() => {
          if (gemini.isAnyLoading) return;
          interaction.toggleFindPathMode();
        }}
        is3DMode={interaction.is3DMode}
        onToggle3DMode={() => {
          if (gemini.isAnyLoading) return;
          interaction.setIs3DMode(!interaction.is3DMode);
        }}
        onGeminiClick={gemini.handleToolbarGeminiClick}
        onClearGraphClick={() => {
          if (gemini.isAnyLoading) return;
          graph.handleClearGraph();
        }}
        edgeSourceNodeSelected={!!interaction.edgeSourceNode}
        pathStartNodeSelected={!!interaction.pathStartNode}
        onImportDocumentClick={gemini.handleImportDocumentClick}
        onImportJsonClick={fileImport.handleImportJsonClick}
        onImportExcelClick={fileImport.handleImportExcelClick}
        onExportJsonClick={fileExport.handleExportJson}
        onExportExcelClick={fileExport.handleExportExcel}
        onExportCypherClick={fileExport.handleExportCypher}
        onExportOwlClick={fileExport.handleExportOwl}
        onApiKeySettingsClick={() => gemini.setShowApiKeyModal(true)}
        onKnowledgeGraphInfoClick={gemini.handleKnowledgeGraphInfoClick}
        onChatClick={() => chat.setIsChatOpen(prev => !prev)}
        isProcessingDocument={gemini.isProcessingDocument}
        isGeminiLoadingForImport={
          gemini.isLoadingGemini &&
          (gemini.geminiRequestSource === 'document_core_extraction' ||
            gemini.geminiRequestSource === 'document_full_after_cancel')
        }
        isAnyLoading={gemini.isAnyLoading}
        geminiClientReady={gemini.geminiClientReady}
      />

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 relative bg-gray-800 border-r border-gray-700">
          {interaction.is3DMode ? (
            <GraphView3D
              nodes={graph.visibleNodes}
              edges={graph.visibleEdges}
              focusedNodeId={interaction.focusedNodeId}
              onNodeClick={gemini.isAnyLoading ? () => { } : interaction.handleNodeClick}
              onEdgeClick={gemini.isAnyLoading ? () => { } : interaction.handleEdgeClick}
              onCanvasClick={gemini.isAnyLoading ? () => { } : interaction.handleCanvasClick}
              selectedItem={selectedItem}
              highlightedPath={interaction.highlightedPath}
            />
          ) : (
            <GraphView
              key={graph.graphKey}
              nodes={graph.visibleNodes}
              edges={graph.visibleEdges}
              focusedNodeId={interaction.focusedNodeId}
              onNodeClick={gemini.isAnyLoading ? () => { } : interaction.handleNodeClick}
              onEdgeClick={gemini.isAnyLoading ? () => { } : interaction.handleEdgeClick}
              onCanvasClick={gemini.isAnyLoading ? () => { } : interaction.handleCanvasClick}
              updateNodePosition={updateNodePosition}
              selectedItem={selectedItem}
              isAddingEdge={interaction.isAddingEdge}
              edgeSourceNodeId={interaction.edgeSourceNode?.id}
              highlightedPath={interaction.highlightedPath}
            />
          )}

          {interaction.isAddingEdge && (
            <div
              className="absolute top-2 left-2 bg-blue-600 text-white px-3 py-1 rounded-md text-sm shadow-lg"
              aria-live="polite"
            >
              {interaction.edgeSourceNode
                ? `Adding edge from "${interaction.edgeSourceNode.label}". Click target node.`
                : 'Click source node to start an edge.'}
            </div>
          )}
          {interaction.isFindingPath && (
            <div
              className="absolute top-2 left-2 bg-orange-600 text-white px-3 py-1 rounded-md text-sm shadow-lg"
              aria-live="polite"
            >
              {interaction.pathStartNode
                ? `Finding path from "${interaction.pathStartNode.label}". Click end node.`
                : 'Click start node to find a path.'}
            </div>
          )}

          {(gemini.isLoadingGemini || gemini.isProcessingDocument) && (
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-gray-900 bg-opacity-80 p-6 rounded-lg shadow-xl flex flex-col items-center z-20">
              <svg
                className="animate-spin h-10 w-10 text-indigo-400 mb-3"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              <p className="text-lg font-semibold text-gray-200">
                {gemini.isProcessingDocument &&
                  !gemini.isLoadingGemini &&
                  gemini.geminiRequestSource !== 'document_core_extraction'
                  ? gemini.geminiProgressMessage || 'Processing File...'
                  : gemini.isLoadingGemini
                    ? gemini.geminiProgressMessage || 'AI is Thinking...'
                    : 'Loading...'}
              </p>
              <p className="text-sm text-gray-400 mt-1">Please wait.</p>
              {gemini.isLoadingGemini &&
                (gemini.geminiRequestSource === 'document_core_extraction' ||
                  gemini.geminiRequestSource === 'document_full_after_cancel' ||
                  gemini.geminiRequestSource === 'modal') ? (
                <button
                  onClick={gemini.handleCancelProcessing}
                  className="mt-4 bg-red-600 hover:bg-red-500 text-white font-semibold py-2 px-4 rounded-md text-sm"
                  aria-label="Cancel AI processing"
                >
                  Cancel
                </button>
              ) : null}
              {gemini.isProcessingDocument &&
                !gemini.isLoadingGemini &&
                gemini.geminiRequestSource !== 'document_core_extraction' &&
                gemini.geminiRequestSource !== 'document_full_after_cancel' &&
                gemini.geminiRequestSource !== 'modal' && (
                  <button
                    onClick={() => {
                      gemini.cancelProcessing();
                      gemini.setIsProcessingDocument(false);
                      gemini.setGeminiProgressMessage('File processing cancelled.');
                    }}
                    className="mt-4 bg-red-600 hover:bg-red-500 text-white font-semibold py-2 px-4 rounded-md text-sm"
                    aria-label="Cancel file processing"
                  >
                    Cancel
                  </button>
                )}
            </div>
          )}
        </div>

        <SidePanel
          selectedItem={selectedItem}
          nodes={graph.nodes}
          edges={graph.edges}
          nodeTypes={graph.nodeTypes}
          edgeTypes={graph.edgeTypes}
          attributeKeys={graph.attributeKeys}
          hiddenNodeTypes={graph.hiddenNodeTypes}
          hiddenEdgeTypes={graph.hiddenEdgeTypes}
          onToggleNodeType={graph.toggleNodeType}
          onToggleEdgeType={graph.toggleEdgeType}
          onAddNode={handleAddNode}
          onUpdateNode={handleUpdateNode}
          onDeleteNode={handleDeleteNode}
          onAddEdge={handleAddEdge}
          onUpdateEdge={handleUpdateEdge}
          onDeleteEdge={handleDeleteEdge}
          onClearSelection={interaction.clearSelection}
          onAddNewNodeType={graph.handleAddNewNodeType}
          onAddNewEdgeType={graph.handleAddNewEdgeType}
          onAddNewAttributeKey={graph.handleAddNewAttributeKey}
          disabled={gemini.isAnyLoading}
          geminiClientReady={gemini.geminiClientReady}
        />
      </div>

      <ChatPanel
        isOpen={chat.isChatOpen}
        onClose={() => chat.setIsChatOpen(false)}
        messages={chat.chatMessages}
        onSendMessage={chat.handleSendMessage}
        isLoading={chat.isChatLoading}
      />

      {gemini.showGeminiModal && gemini.geminiClientReady && (
        <GeminiInteractionModal
          isOpen={gemini.showGeminiModal}
          onClose={() => {
            if (
              gemini.isLoadingGemini &&
              (gemini.geminiRequestSource === 'modal' ||
                gemini.geminiRequestSource === 'document_full_after_cancel')
            ) {
              gemini.handleCancelProcessing();
            }
            gemini.setShowGeminiModal(false);
            gemini.clearModalInitialText();
            if (
              gemini.geminiRequestSource === 'document_full_after_cancel' &&
              !gemini.isLoadingGemini
            ) {
              gemini.setGeminiRequestSource(null);
              gemini.setGeminiProgressMessage('');
            }
          }}
          onSubmit={text =>
            gemini.handleGeminiSuggest(
              text,
              gemini.geminiRequestSource === 'document_full_after_cancel'
                ? 'document_full_after_cancel'
                : 'modal',
            )
          }
          isLoading={
            gemini.isLoadingGemini &&
            (gemini.geminiRequestSource === 'modal' ||
              gemini.geminiRequestSource === 'document_full_after_cancel')
          }
          initialText={gemini.geminiModalInitialText}
        />
      )}

      {gemini.showPostCancelDialog && (
        <PostCancellationDialog
          isOpen={gemini.showPostCancelDialog}
          onClose={() => {
            gemini.setShowPostCancelDialog(false);
            gemini.setTextForPostCancelAISuggestion(null);
            gemini.clearExtractedDocumentText();
            gemini.setGeminiRequestSource(null);
            gemini.setGeminiProgressMessage('');
          }}
          onProcessWithAI={gemini.handleConfirmProcessAfterCancel}
        />
      )}

      {gemini.showKnowledgeGraphInfoModal && (
        <KnowledgeGraphInfoModal
          isOpen={gemini.showKnowledgeGraphInfoModal}
          onClose={() => gemini.setShowKnowledgeGraphInfoModal(false)}
        />
      )}

      <ApiKeyModal
        isOpen={gemini.showApiKeyModal}
        onClose={() => gemini.setShowApiKeyModal(false)}
        onSave={gemini.handleSaveApiKey}
        initialApiKey={localStorage.getItem('gemini_api_key') || ''}
      />

      <ConfirmModal
        isOpen={graph.showClearConfirm}
        title="Clear Graph"
        message="Are you sure you want to clear the entire graph? This action cannot be undone."
        onConfirm={() => graph.confirmClearGraph(interaction.clearSelection)}
        onCancel={graph.cancelClearGraph}
      />
    </div>
  );
};

export default App;
