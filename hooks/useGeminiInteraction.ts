import { useState, useCallback, useEffect, useRef } from 'react';
import { SuggestedGraph } from '../types';
import {
  processGraphFromGemini,
  initializeGeminiClient,
  extractCoreStructure,
} from '../services/geminiService';
import { extractTextFromFile } from '../services/documentProcessor';

interface UseGeminiInteractionParams {
  nodeTypes: string[];
  edgeTypes: string[];
  applyMergedGraph: (suggestedGraph: SuggestedGraph | null) => {
    suggestedGraph: SuggestedGraph | null;
  };
}

export function useGeminiInteraction({
  nodeTypes,
  edgeTypes,
  applyMergedGraph,
}: UseGeminiInteractionParams) {
  const [geminiClientReady, setGeminiClientReady] = useState<boolean>(false);
  const [isLoadingGemini, setIsLoadingGemini] = useState<boolean>(false);
  const [geminiProgressMessage, setGeminiProgressMessage] = useState<string>('');
  const [isProcessingDocument, setIsProcessingDocument] = useState<boolean>(false);
  const [geminiRequestSource, setGeminiRequestSource] = useState<
    'modal' | 'document_core_extraction' | 'document_full_after_cancel' | null
  >(null);
  const [showGeminiModal, setShowGeminiModal] = useState<boolean>(false);
  const [showPostCancelDialog, setShowPostCancelDialog] = useState<boolean>(false);
  const [textForPostCancelAISuggestion, setTextForPostCancelAISuggestion] = useState<string | null>(
    null,
  );
  const [showKnowledgeGraphInfoModal, setShowKnowledgeGraphInfoModal] = useState<boolean>(false);
  const [geminiModalInitialText, setGeminiModalInitialText] = useState<string>('');
  const [showApiKeyModal, setShowApiKeyModal] = useState<boolean>(false);

  const isCancelledRef = useRef<boolean>(false);
  const lastExtractedDocumentTextRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAnyLoading = isLoadingGemini || isProcessingDocument;

  // Initialize Gemini client on mount
  useEffect(() => {
    const storedApiKey = localStorage.getItem('gemini_api_key') || undefined;
    const initResult = initializeGeminiClient(storedApiKey);
    if (initResult.success) {
      setGeminiClientReady(true);
    } else {
      setGeminiClientReady(false);
      console.error('Failed to initialize Gemini Client on startup:', initResult.error);
    }
  }, []);

  const handleSaveApiKey = useCallback((newKey: string) => {
    if (newKey) {
      localStorage.setItem('gemini_api_key', newKey);
    } else {
      localStorage.removeItem('gemini_api_key');
    }
    const initResult = initializeGeminiClient(newKey || undefined);
    setGeminiClientReady(initResult.success);
    if (!initResult.success && newKey) {
      alert(initResult.error || 'Failed to initialize AI Client with the provided key.');
    }
  }, []);

  const handleCancelProcessing = useCallback(() => {
    isCancelledRef.current = true;
    setIsLoadingGemini(false);
    setIsProcessingDocument(false);
    setGeminiProgressMessage('AI processing cancelled by user.');

    if (
      lastExtractedDocumentTextRef.current &&
      (geminiRequestSource === 'document_core_extraction' ||
        geminiRequestSource === 'document_full_after_cancel')
    ) {
      setTextForPostCancelAISuggestion(lastExtractedDocumentTextRef.current);
      setShowPostCancelDialog(true);
    } else {
      setGeminiRequestSource(null);
    }
  }, [geminiRequestSource]);

  const cancelProcessing = useCallback(() => {
    isCancelledRef.current = true;
  }, []);

  const clearModalInitialText = useCallback(() => {
    setGeminiModalInitialText('');
  }, []);

  const clearExtractedDocumentText = useCallback(() => {
    lastExtractedDocumentTextRef.current = null;
  }, []);

  const handleToolbarGeminiClick = useCallback(() => {
    if (isAnyLoading) return;
    if (geminiClientReady) {
      setShowGeminiModal(true);
    } else {
      alert(
        'AI features are unavailable. Please ensure the API_KEY is correctly configured in the environment and the application is reloaded.',
      );
    }
  }, [isAnyLoading, geminiClientReady]);

  const handleConfirmProcessAfterCancel = useCallback(() => {
    if (textForPostCancelAISuggestion) {
      setGeminiModalInitialText(textForPostCancelAISuggestion);
      setGeminiRequestSource('document_full_after_cancel');
      // Open the gemini modal
      if (geminiClientReady) {
        setShowGeminiModal(true);
      }
    }
    setShowPostCancelDialog(false);
    setTextForPostCancelAISuggestion(null);
  }, [textForPostCancelAISuggestion, geminiClientReady]);

  const handleGeminiSuggest = useCallback(
    async (
      text: string,
      requestOrigin: 'modal' | 'document_core_extraction' | 'document_full_after_cancel' = 'modal',
    ) => {
      if (!geminiClientReady) {
        alert(
          'AI features are unavailable. Please ensure the API_KEY is correctly configured in the environment and the application is reloaded.',
        );
        return;
      }

      console.log(
        `[useGeminiInteraction.handleGeminiSuggest] Requesting. Origin: ${requestOrigin}. Text length:`,
        text.length,
      );
      setIsLoadingGemini(true);
      if (requestOrigin === 'modal') setGeminiRequestSource('modal');
      isCancelledRef.current = false;

      let processingMode: 'ontology' | 'extraction' = 'extraction';
      if (requestOrigin === 'modal') {
        setGeminiProgressMessage('AI is Generating Ontology...');
        processingMode = 'ontology';
      } else if (requestOrigin === 'document_full_after_cancel') {
        setGeminiProgressMessage('AI Analyzing Full Document...');
        processingMode = 'extraction';
      }

      try {
        const suggestedGraph = await processGraphFromGemini(
          text,
          processingMode,
          nodeTypes,
          edgeTypes,
        );
        if (isCancelledRef.current) throw new Error('Processing cancelled by user.');

        applyMergedGraph(suggestedGraph);

        if (
          requestOrigin !== 'document_core_extraction' &&
          !isCancelledRef.current &&
          suggestedGraph
        ) {
          alert('AI suggestions processed and merged into graph.');
        } else if (!isCancelledRef.current && !suggestedGraph) {
          alert('AI did not suggest any graph elements based on your input.');
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (errorMessage.includes('Processing cancelled by user.')) {
          console.log('[useGeminiInteraction.handleGeminiSuggest] Processing was cancelled.');
        } else {
          console.error('Error processing Gemini suggestion:', error);
          alert(`Failed to get suggestions from Gemini: ${errorMessage}`);
          if (
            errorMessage.toLowerCase().includes('api key') ||
            errorMessage.toLowerCase().includes('permission_denied') ||
            errorMessage.toLowerCase().includes('unauthorized') ||
            errorMessage.toLowerCase().includes('forbidden')
          ) {
            setGeminiClientReady(false);
            alert('AI features are now unavailable due to an API Key or permission issue.');
          }
        }
      } finally {
        setIsLoadingGemini(false);
        if (requestOrigin === 'modal' && !isCancelledRef.current) setShowGeminiModal(false);
        if (!isCancelledRef.current || (isCancelledRef.current && !showPostCancelDialog)) {
          setGeminiProgressMessage('');
          setGeminiRequestSource(null);
        }
        console.log(
          '[useGeminiInteraction.handleGeminiSuggest] Finished Gemini suggestion process.',
        );
      }
    },
    [geminiClientReady, nodeTypes, edgeTypes, applyMergedGraph, showPostCancelDialog],
  );

  // --- Document Import (AI-driven) ---

  const handleImportDocumentClick = useCallback(() => {
    if (!geminiClientReady) {
      alert(
        'AI features for document import are unavailable. Please ensure the API_KEY is correctly configured in the environment and the application is reloaded.',
      );
      return;
    }
    fileInputRef.current?.click();
  }, [geminiClientReady]);

  const handleFileUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (!geminiClientReady) {
        alert('AI features for document processing are unavailable.');
        return;
      }

      setIsProcessingDocument(true);
      setIsLoadingGemini(true);
      setGeminiRequestSource('document_core_extraction');
      setGeminiProgressMessage('Extracting text from document...');
      lastExtractedDocumentTextRef.current = null;
      isCancelledRef.current = false;

      try {
        const extractedText = await extractTextFromFile(file);
        lastExtractedDocumentTextRef.current = extractedText;

        if (isCancelledRef.current) {
          handleCancelProcessing();
          return;
        }
        if (!extractedText.trim()) {
          alert('No text could be extracted from the document.');
          setIsProcessingDocument(false);
          setIsLoadingGemini(false);
          setGeminiProgressMessage('');
          setGeminiRequestSource(null);
          lastExtractedDocumentTextRef.current = null;
          return;
        }

        setGeminiProgressMessage('AI Identifying Core Structure...');
        const suggestedGraph = await extractCoreStructure(extractedText, nodeTypes, edgeTypes);
        if (isCancelledRef.current) throw new Error('Processing cancelled by user.');

        applyMergedGraph(suggestedGraph);

        if (!isCancelledRef.current) {
          if (suggestedGraph) {
            alert('Core structure extracted from document and merged into graph.');
          } else {
            alert('AI could not identify a core structure from the document.');
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (errorMessage.includes('Processing cancelled by user.')) {
          console.log('[useGeminiInteraction.handleFileUpload] Core extraction cancelled.');
          if (isCancelledRef.current) handleCancelProcessing();
        } else {
          console.error('Error processing document (core extraction):', error);
          alert(`Failed to process document: ${errorMessage}`);
          if (
            errorMessage.toLowerCase().includes('api key') ||
            errorMessage.toLowerCase().includes('permission_denied') ||
            errorMessage.toLowerCase().includes('unauthorized') ||
            errorMessage.toLowerCase().includes('forbidden')
          ) {
            setGeminiClientReady(false);
            alert('AI features are now unavailable due to an API Key or permission issue.');
          }
        }
      } finally {
        setIsProcessingDocument(false);
        setIsLoadingGemini(false);
        if (!isCancelledRef.current || (isCancelledRef.current && !showPostCancelDialog)) {
          setGeminiProgressMessage('');
          setGeminiRequestSource(null);
        }
      }
    },
    [
      geminiClientReady,
      nodeTypes,
      edgeTypes,
      applyMergedGraph,
      handleCancelProcessing,
      showPostCancelDialog,
    ],
  );

  const handleKnowledgeGraphInfoClick = useCallback(() => {
    if (isAnyLoading) return;
    setShowKnowledgeGraphInfoModal(true);
  }, [isAnyLoading]);

  return {
    geminiClientReady,
    setGeminiClientReady,
    showApiKeyModal,
    setShowApiKeyModal,
    handleSaveApiKey,
    isLoadingGemini,
    isProcessingDocument,
    setIsProcessingDocument,
    geminiProgressMessage,
    geminiRequestSource,
    showGeminiModal,
    setShowGeminiModal,
    showPostCancelDialog,
    setShowPostCancelDialog,
    showKnowledgeGraphInfoModal,
    setShowKnowledgeGraphInfoModal,
    textForPostCancelAISuggestion,
    setTextForPostCancelAISuggestion,
    isAnyLoading,
    isCancelledRef,
    lastExtractedDocumentTextRef,
    geminiModalInitialText,
    fileInputRef,
    handleGeminiSuggest,
    handleCancelProcessing,
    handleConfirmProcessAfterCancel,
    handleToolbarGeminiClick,
    handleKnowledgeGraphInfoClick,
    handleImportDocumentClick,
    handleFileUpload,
    setGeminiRequestSource,
    setGeminiProgressMessage,
    cancelProcessing,
    clearModalInitialText,
    clearExtractedDocumentText,
  };
}
