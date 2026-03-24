import React, { useState, useEffect, useRef, forwardRef, ReactNode } from 'react';
import {
  CogIcon,
  PlusIcon,
  ArrowsRightLeftIcon,
  SparklesIcon,
  TrashIcon,
  DocumentArrowUpIcon,
  ArrowPathIcon,
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  InformationCircleIcon,
  ChevronDownIcon,
  ChatBubbleLeftRightIcon,
  MagnifyingGlassIcon,
  MapIcon,
  CubeIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline';
import { GraphNode } from '../types';

interface ToolbarProps {
  nodes: GraphNode[];
  onNodeFocus: (nodeId: string | null) => void;
  onAddNodeClick: () => void;
  isAddingEdge: boolean;
  onToggleAddEdgeMode: () => void;
  isFindingPath: boolean;
  onToggleFindPathMode: () => void;
  is3DMode: boolean;
  onToggle3DMode: () => void;
  onGeminiClick: () => void;
  onClearGraphClick: () => void;
  edgeSourceNodeSelected: boolean;
  pathStartNodeSelected: boolean;
  onImportDocumentClick: () => void;

  onImportJsonClick: () => void;
  onImportExcelClick: () => void;
  onExportJsonClick: () => void;
  onExportExcelClick: () => void;
  onExportCypherClick: () => void;
  onExportOwlClick: () => void;

  onApiKeySettingsClick: () => void;
  onKnowledgeGraphInfoClick: () => void;
  onChatClick: () => void;
  isProcessingDocument: boolean;
  isGeminiLoadingForImport: boolean;
  isAnyLoading: boolean;
  geminiClientReady: boolean;
}

interface ToolbarButtonProps {
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  title?: string;
  ariaLabel?: string;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  ariaHasPopup?: boolean;
  ariaExpanded?: boolean;
}

const ToolbarButton = forwardRef<HTMLButtonElement, ToolbarButtonProps>(
  (
    {
      onClick,
      children,
      className = '',
      title,
      ariaLabel,
      disabled = false,
      type = 'button',
      ariaHasPopup,
      ariaExpanded,
    },
    ref,
  ) => (
    <button
      ref={ref}
      type={type}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel || title}
      disabled={disabled}
      aria-haspopup={ariaHasPopup}
      aria-expanded={ariaExpanded}
      className={`p-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center ${className}`}
    >
      {children}
    </button>
  ),
);
ToolbarButton.displayName = 'ToolbarButton';

const Toolbar: React.FC<ToolbarProps> = ({
  nodes,
  onNodeFocus,
  onAddNodeClick,
  isAddingEdge,
  onToggleAddEdgeMode,
  isFindingPath,
  onToggleFindPathMode,
  is3DMode,
  onToggle3DMode,
  onGeminiClick,
  onClearGraphClick,
  edgeSourceNodeSelected,
  pathStartNodeSelected,
  onImportDocumentClick,
  onImportJsonClick,
  onImportExcelClick,
  onExportJsonClick,
  onExportExcelClick,
  onExportCypherClick,
  onExportOwlClick,
  onApiKeySettingsClick,
  onKnowledgeGraphInfoClick,
  onChatClick,
  isProcessingDocument,
  isGeminiLoadingForImport,
  isAnyLoading,
  geminiClientReady,
}) => {
  const [showImportDropdown, setShowImportDropdown] = useState(false);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  const importDropdownRef = useRef<HTMLDivElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const searchDropdownRef = useRef<HTMLDivElement>(null);

  const importButtonRef = useRef<HTMLButtonElement>(null);
  const exportButtonRef = useRef<HTMLButtonElement>(null);

  const filteredNodes = nodes
    .filter(node => node.label.toLowerCase().includes(searchQuery.toLowerCase()))
    .slice(0, 10); // Limit to 10 results

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        importDropdownRef.current &&
        !importDropdownRef.current.contains(event.target as Node) &&
        importButtonRef.current &&
        !importButtonRef.current.contains(event.target as Node)
      ) {
        setShowImportDropdown(false);
      }
      if (
        exportDropdownRef.current &&
        !exportDropdownRef.current.contains(event.target as Node) &&
        exportButtonRef.current &&
        !exportButtonRef.current.contains(event.target as Node)
      ) {
        setShowExportDropdown(false);
      }
      if (searchDropdownRef.current && !searchDropdownRef.current.contains(event.target as Node)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSearchSelect = (node: GraphNode) => {
    setSearchQuery(node.label);
    setShowSearchDropdown(false);
    onNodeFocus(node.id);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setShowSearchDropdown(true);
    if (e.target.value === '') {
      onNodeFocus(null);
    }
  };

  const isImportButtonSpecificallyLoading = isProcessingDocument || isGeminiLoadingForImport;
  const aiButtonTitle = geminiClientReady
    ? 'AI Suggestions'
    : 'AI Features Unavailable (API Key Missing/Invalid)';
  const aiIconColor = geminiClientReady ? 'text-purple-400' : 'text-gray-500';
  const importDocTitle = geminiClientReady
    ? 'Import Document (PDF, DOCX)'
    : 'Document Import Unavailable (AI Not Ready)';

  return (
    <div className="bg-gray-800 p-3 shadow-md flex items-center space-x-3 border-b border-gray-700 relative">
      <h1 className="text-xl font-semibold text-indigo-400 mr-4">Knowledge Graph</h1>

      {/* Search Bar */}
      <div className="relative flex-1 max-w-xs" ref={searchDropdownRef}>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <MagnifyingGlassIcon className="h-4 w-4 text-gray-400" aria-hidden="true" />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-3 py-1.5 border border-gray-600 rounded-md leading-5 bg-gray-700 text-gray-200 placeholder-gray-400 focus:outline-none focus:bg-gray-600 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 sm:text-sm transition-colors"
            placeholder="Search nodes..."
            value={searchQuery}
            onChange={handleSearchChange}
            onFocus={() => setShowSearchDropdown(true)}
            disabled={isAnyLoading}
          />
        </div>

        {showSearchDropdown && searchQuery && (
          <div className="absolute z-10 mt-1 w-full bg-gray-700 shadow-lg max-h-60 rounded-md py-1 text-base overflow-auto focus:outline-none sm:text-sm border border-gray-600">
            {filteredNodes.length > 0 ? (
              filteredNodes.map(node => (
                <div
                  key={node.id}
                  className="cursor-pointer select-none relative py-2 pl-3 pr-9 text-gray-200 hover:bg-gray-600"
                  onClick={() => handleSearchSelect(node)}
                >
                  <span className="block truncate font-medium">{node.label}</span>
                  <span className="block truncate text-xs text-gray-400">{node.type}</span>
                </div>
              ))
            ) : (
              <div className="cursor-default select-none relative py-2 pl-3 pr-9 text-gray-400">
                No nodes found.
              </div>
            )}
          </div>
        )}
      </div>

      <span className="border-l border-gray-600 h-6 mx-1"></span>

      <ToolbarButton
        onClick={onAddNodeClick}
        title="Add Node"
        ariaLabel="Add New Node"
        disabled={isAnyLoading}
      >
        <PlusIcon className="h-6 w-6 text-green-400" />
      </ToolbarButton>
      <ToolbarButton
        onClick={onToggleAddEdgeMode}
        className={isAddingEdge ? 'bg-indigo-600 text-white' : 'text-yellow-400'}
        title={
          isAddingEdge
            ? edgeSourceNodeSelected
              ? 'Select Target Node or Cancel'
              : 'Select Source Node or Cancel'
            : 'Toggle Add Edge Mode'
        }
        ariaLabel={
          isAddingEdge
            ? edgeSourceNodeSelected
              ? 'Select Target Node or Cancel Add Edge Mode'
              : 'Select Source Node or Cancel Add Edge Mode'
            : 'Toggle Add Edge Mode'
        }
        disabled={isAnyLoading}
      >
        <ArrowsRightLeftIcon className="h-6 w-6" />
      </ToolbarButton>

      <ToolbarButton
        onClick={onToggleFindPathMode}
        className={isFindingPath ? 'bg-indigo-600 text-white' : 'text-orange-400'}
        title={
          isFindingPath
            ? pathStartNodeSelected
              ? 'Select End Node or Cancel'
              : 'Select Start Node or Cancel'
            : 'Find Path Between Nodes'
        }
        ariaLabel={
          isFindingPath
            ? pathStartNodeSelected
              ? 'Select End Node or Cancel Find Path'
              : 'Select Start Node or Cancel Find Path'
            : 'Find Path Between Nodes'
        }
        disabled={isAnyLoading}
      >
        <MapIcon className="h-6 w-6" />
      </ToolbarButton>

      <ToolbarButton
        onClick={onToggle3DMode}
        className={is3DMode ? 'bg-indigo-600 text-white' : 'text-teal-400'}
        title={is3DMode ? 'Switch to 2D View' : 'Switch to 3D View'}
        ariaLabel={is3DMode ? 'Switch to 2D View' : 'Switch to 3D View'}
        disabled={isAnyLoading}
      >
        {is3DMode ? <Squares2X2Icon className="h-6 w-6" /> : <CubeIcon className="h-6 w-6" />}
      </ToolbarButton>

      <span className="border-l border-gray-600 h-6 mx-1"></span>

      <div className="relative">
        <ToolbarButton
          ref={importButtonRef}
          onClick={() => setShowImportDropdown(prev => !prev)}
          title="Import Graph"
          ariaLabel="Import Graph from File"
          disabled={isAnyLoading}
          ariaHasPopup={true}
          ariaExpanded={showImportDropdown}
        >
          <ArrowUpTrayIcon className="h-6 w-6 text-sky-400" />
          <ChevronDownIcon
            className={`h-4 w-4 ml-1 text-gray-400 transition-transform duration-200 ${showImportDropdown ? 'rotate-180' : ''}`}
          />
        </ToolbarButton>
        {showImportDropdown && (
          <div
            ref={importDropdownRef}
            className="absolute top-full left-0 mt-2 w-52 bg-gray-700 border border-gray-600 rounded-md shadow-lg z-10 py-1"
          >
            <button
              onClick={() => {
                onImportJsonClick();
                setShowImportDropdown(false);
              }}
              className="block w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-gray-600"
            >
              Merge from JSON (.json)
            </button>
            <button
              onClick={() => {
                onImportExcelClick();
                setShowImportDropdown(false);
              }}
              className="block w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-gray-600"
            >
              Merge from Excel (.xlsx)
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        <ToolbarButton
          ref={exportButtonRef}
          onClick={() => setShowExportDropdown(prev => !prev)}
          title="Export Graph"
          ariaLabel="Export Graph to File"
          disabled={isAnyLoading}
          ariaHasPopup={true}
          ariaExpanded={showExportDropdown}
        >
          <ArrowDownTrayIcon className="h-6 w-6 text-sky-400" />
          <ChevronDownIcon
            className={`h-4 w-4 ml-1 text-gray-400 transition-transform duration-200 ${showExportDropdown ? 'rotate-180' : ''}`}
          />
        </ToolbarButton>
        {showExportDropdown && (
          <div
            ref={exportDropdownRef}
            className="absolute top-full left-0 mt-2 w-56 bg-gray-700 border border-gray-600 rounded-md shadow-lg z-10 py-1"
          >
            <button
              onClick={() => {
                onExportJsonClick();
                setShowExportDropdown(false);
              }}
              className="block w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-gray-600"
            >
              Export to JSON (.json)
            </button>
            <button
              onClick={() => {
                onExportExcelClick();
                setShowExportDropdown(false);
              }}
              className="block w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-gray-600"
            >
              Export to Excel (.xlsx)
            </button>
            <div className="my-1 border-t border-gray-600"></div>
            <button
              onClick={() => {
                onExportCypherClick();
                setShowExportDropdown(false);
              }}
              className="block w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-gray-600"
            >
              Export to Cypher (Neo4j)
            </button>
            <button
              onClick={() => {
                onExportOwlClick();
                setShowExportDropdown(false);
              }}
              className="block w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-gray-600"
            >
              Export to OWL (RDF/XML)
            </button>
          </div>
        )}
      </div>

      <span className="border-l border-gray-600 h-6 mx-1"></span>

      <ToolbarButton
        onClick={onImportDocumentClick}
        title={isImportButtonSpecificallyLoading ? 'Processing Document...' : importDocTitle}
        ariaLabel={
          isImportButtonSpecificallyLoading ? 'Processing Document from file...' : importDocTitle
        }
        disabled={isAnyLoading || !geminiClientReady}
      >
        {isImportButtonSpecificallyLoading ? (
          <ArrowPathIcon className="h-6 w-6 text-gray-400 animate-spin" />
        ) : (
          <DocumentArrowUpIcon
            className={`h-6 w-6 ${geminiClientReady ? 'text-teal-400' : 'text-gray-500'}`}
          />
        )}
      </ToolbarButton>
      <ToolbarButton
        onClick={onGeminiClick}
        title={aiButtonTitle}
        ariaLabel={aiButtonTitle}
        disabled={isAnyLoading || !geminiClientReady}
      >
        <SparklesIcon className={`h-6 w-6 ${aiIconColor}`} />
      </ToolbarButton>

      <ToolbarButton
        onClick={onChatClick}
        title="Chat with Graph"
        ariaLabel="Chat with Graph"
        disabled={isAnyLoading || !geminiClientReady}
      >
        <ChatBubbleLeftRightIcon
          className={`h-6 w-6 ${geminiClientReady ? 'text-indigo-400' : 'text-gray-500'}`}
        />
      </ToolbarButton>

      <div className="flex-grow"></div>

      <ToolbarButton
        onClick={onApiKeySettingsClick}
        title="API Key Configuration"
        ariaLabel="Configure Gemini API Key"
        disabled={isAnyLoading}
      >
        <CogIcon className="h-6 w-6 text-gray-300 hover:text-white" />
      </ToolbarButton>

      <ToolbarButton
        onClick={onKnowledgeGraphInfoClick}
        title="Learn about Knowledge Graphs"
        ariaLabel="Learn more about Knowledge Graphs"
        disabled={isAnyLoading}
      >
        <InformationCircleIcon className="h-6 w-6 text-blue-400" />
      </ToolbarButton>

      <ToolbarButton
        onClick={onClearGraphClick}
        title="Clear Graph"
        ariaLabel="Clear Entire Graph"
        disabled={isAnyLoading}
      >
        <TrashIcon className="h-6 w-6 text-red-400" />
      </ToolbarButton>
    </div>
  );
};

export default Toolbar;
