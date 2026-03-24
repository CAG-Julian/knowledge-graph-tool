import React, { useState, useEffect, FormEvent, useId, useRef } from 'react';
import { GraphNode, GraphEdge, SelectionType } from '../types';
import {
  XMarkIcon,
  CheckIcon,
  PlusIcon,
  Cog6ToothIcon,
  ShieldExclamationIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/solid';
import { getNodeColor } from '../constants';
import ConfirmModal from './ConfirmModal';

interface SidePanelProps {
  selectedItem: SelectionType;
  nodes: GraphNode[];
  edges: GraphEdge[];
  nodeTypes: string[];
  edgeTypes: string[];
  attributeKeys: string[];
  hiddenNodeTypes: Set<string>;
  hiddenEdgeTypes: Set<string>;
  onToggleNodeType: (type: string) => void;
  onToggleEdgeType: (type: string) => void;
  onAddNode: (label: string, type: string) => void;
  onUpdateNode: (node: GraphNode) => void;
  onDeleteNode: (nodeId: string) => void;
  onAddEdge: (sourceId: string, targetId: string, label: string) => void;
  onUpdateEdge: (edge: GraphEdge) => void;
  onDeleteEdge: (edgeId: string) => void;
  onClearSelection: () => void;
  onAddNewNodeType: (newType: string) => void;
  onAddNewEdgeType: (newType: string) => void;
  onAddNewAttributeKey: (newKey: string) => void;
  disabled?: boolean;
  geminiClientReady: boolean;
  // Removed API Key props: onSubmitApiKey, isLoadingApiKey, apiKeyErrorMessage
}

const InputField: React.FC<{
  idPrefix: string;
  fieldName: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  disabled?: boolean;
  list?: string;
}> = ({
  idPrefix,
  fieldName,
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
  disabled = false,
  list,
}) => {
  const inputId = `${idPrefix}-${fieldName}`;
  return (
    <div className="mb-4">
      <label htmlFor={inputId} className="block text-sm font-medium text-gray-300 mb-1">
        {label}
      </label>
      <input
        id={inputId}
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        disabled={disabled}
        list={list}
        className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 disabled:opacity-70 disabled:cursor-not-allowed"
      />
    </div>
  );
};

const SelectField: React.FC<{
  idPrefix: string;
  fieldName: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: string[] | { value: string; label: string }[];
  required?: boolean;
  disabled?: boolean;
}> = ({
  idPrefix,
  fieldName,
  label,
  value,
  onChange,
  options,
  required = false,
  disabled = false,
}) => {
  const selectId = `${idPrefix}-${fieldName}`;
  return (
    <div className="mb-4">
      <label htmlFor={selectId} className="block text-sm font-medium text-gray-300 mb-1">
        {label}
      </label>
      <select
        id={selectId}
        value={value}
        onChange={e => onChange(e.target.value)}
        required={required}
        disabled={disabled}
        className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 disabled:opacity-70 disabled:cursor-not-allowed"
      >
        {!required && <option value="">-- Select --</option>}
        {options.map(opt =>
          typeof opt === 'string' ? (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ) : (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ),
        )}
      </select>
    </div>
  );
};

interface KeyValueItem {
  key: string;
  value: string;
  stableReactId: string;
}

const KeyValueProperties: React.FC<{
  initialProperties: Record<string, string>;
  onChange: (newProps: Record<string, string>) => void;
  idPrefix: string;
  disabled?: boolean;
  availableAttributeKeys: string[];
}> = ({ initialProperties, onChange, idPrefix, disabled = false, availableAttributeKeys }) => {
  const [propsList, setPropsList] = useState<KeyValueItem[]>([]);
  const datalistId = `${idPrefix}-attr-keys-datalist`;

  useEffect(() => {
    setPropsList(
      Object.entries(initialProperties || {}).map(([key, value]) => ({
        key,
        value,
        stableReactId: crypto.randomUUID(),
      })),
    );
  }, [idPrefix, initialProperties]);

  const handlePropChange = (stableId: string, field: 'key' | 'value', val: string) => {
    const newList = propsList.map(prop =>
      prop.stableReactId === stableId ? { ...prop, [field]: val } : prop,
    );
    setPropsList(newList);

    const newPropsRecord = newList.reduce(
      (acc, curr) => {
        if (curr.key.trim()) acc[curr.key.trim()] = curr.value;
        return acc;
      },
      {} as Record<string, string>,
    );
    onChange(newPropsRecord);
  };

  const addProp = () => {
    setPropsList([...propsList, { key: '', value: '', stableReactId: crypto.randomUUID() }]);
  };

  const removeProp = (stableIdToRemove: string) => {
    const newList = propsList.filter(prop => prop.stableReactId !== stableIdToRemove);
    setPropsList(newList);
    const newPropsRecord = newList.reduce(
      (acc, curr) => {
        if (curr.key.trim()) acc[curr.key.trim()] = curr.value;
        return acc;
      },
      {} as Record<string, string>,
    );
    onChange(newPropsRecord);
  };

  return (
    <div className="mb-4">
      <h4 className="text-sm font-medium text-gray-300 mb-2">Custom Properties:</h4>
      <datalist id={datalistId}>
        {availableAttributeKeys.map(key => (
          <option key={key} value={key} />
        ))}
      </datalist>
      {propsList.map((prop, index) => (
        <div key={prop.stableReactId} className="flex items-center space-x-2 mb-2">
          <input
            type="text"
            placeholder="Key (e.g., status)"
            aria-label={`Property key ${index + 1}`}
            value={prop.key}
            onChange={e => handlePropChange(prop.stableReactId, 'key', e.target.value)}
            disabled={disabled}
            list={datalistId}
            className="flex-1 p-1 bg-gray-600 border border-gray-500 rounded-md text-sm text-gray-100 disabled:opacity-70 disabled:cursor-not-allowed"
          />
          <input
            type="text"
            placeholder="Value"
            aria-label={`Property value ${index + 1}`}
            value={prop.value}
            onChange={e => handlePropChange(prop.stableReactId, 'value', e.target.value)}
            disabled={disabled}
            className="flex-1 p-1 bg-gray-600 border border-gray-500 rounded-md text-sm text-gray-100 disabled:opacity-70 disabled:cursor-not-allowed"
          />
          <button
            type="button"
            onClick={() => removeProp(prop.stableReactId)}
            aria-label={`Remove property ${index + 1}`}
            disabled={disabled}
            className="p-1 text-red-400 hover:text-red-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <XMarkIcon className="h-4 w-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={addProp}
        disabled={disabled}
        className="text-sm text-indigo-400 hover:text-indigo-300 flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Add new property"
      >
        <PlusIcon className="h-4 w-4 mr-1" /> Add Property
      </button>
    </div>
  );
};

const SidePanel: React.FC<SidePanelProps> = ({
  selectedItem,
  nodes,
  nodeTypes,
  edgeTypes,
  attributeKeys,
  hiddenNodeTypes,
  hiddenEdgeTypes,
  onToggleNodeType,
  onToggleEdgeType,
  onAddNode,
  onUpdateNode,
  onDeleteNode,
  onAddEdge,
  onUpdateEdge,
  onDeleteEdge,
  onClearSelection,
  onAddNewNodeType,
  onAddNewEdgeType,
  onAddNewAttributeKey,
  disabled = false,
  geminiClientReady,
  // API Key props removed
}) => {
  const [editLabel, setEditLabel] = useState('');
  const [editType, setEditType] = useState('');
  const [editSourceNode, setEditSourceNode] = useState('');
  const [editTargetNode, setEditTargetNode] = useState('');
  const [editProperties, setEditProperties] = useState<Record<string, string>>({});

  const [newNodeFormLabel, setNewNodeFormLabel] = useState('');
  const [newNodeFormType, setNewNodeFormType] = useState(nodeTypes[0] || 'Concept');

  const [newEdgeFormSource, setNewEdgeFormSource] = useState('');
  const [newEdgeFormTarget, setNewEdgeFormTarget] = useState('');
  const [newEdgeFormType, setNewEdgeFormType] = useState(edgeTypes[0] || 'related_to');

  const [newNodeTypeNameInput, setNewNodeTypeNameInput] = useState('');
  const [newEdgeTypeNameInput, setNewEdgeTypeNameInput] = useState('');
  const [newAttributeKeyNameInput, setNewAttributeKeyNameInput] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isOntologyOpen, setIsOntologyOpen] = useState(false);
  const [isCreateNodeOpen, setIsCreateNodeOpen] = useState(true);
  const [isCreateEdgeOpen, setIsCreateEdgeOpen] = useState(true);

  const formIdPrefix = useId();
  const attributesSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedItem) {
      setEditLabel(
        (typeof selectedItem.item.label === 'string' ? selectedItem.item.label : '') || '',
      );
      if (selectedItem.type === 'node') {
        setEditType(
          (typeof selectedItem.item.type === 'string' ? selectedItem.item.type : '') ||
            nodeTypes[0] ||
            'Concept',
        );
        setEditSourceNode('');
        setEditTargetNode('');
      } else if (selectedItem.type === 'edge') {
        const edgeItem = selectedItem.item as GraphEdge;
        setEditType(
          (typeof edgeItem.label === 'string' ? edgeItem.label : '') ||
            edgeTypes[0] ||
            'related_to',
        );
        const sourceVal = edgeItem.source;
        const targetVal = edgeItem.target;
        setEditSourceNode(
          typeof sourceVal === 'string' ? sourceVal : (sourceVal as GraphNode)?.id || '',
        );
        setEditTargetNode(
          typeof targetVal === 'string' ? targetVal : (targetVal as GraphNode)?.id || '',
        );
      }
      setEditProperties(selectedItem.item.properties || {});

      if (selectedItem.intent === 'view_attributes' && attributesSectionRef.current) {
        attributesSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        attributesSectionRef.current.classList.add('highlight-focus');
        const timer = setTimeout(() => {
          attributesSectionRef.current?.classList.remove('highlight-focus');
        }, 1500);
        return () => clearTimeout(timer);
      }
    } else {
      setNewNodeFormLabel('');
      setNewNodeFormType(nodeTypes.length > 0 ? nodeTypes[0] : 'Concept');
      setNewEdgeFormType(edgeTypes.length > 0 ? edgeTypes[0] : 'related_to');
      setEditLabel('');
      setEditType(nodeTypes.length > 0 ? nodeTypes[0] : 'Concept');
      setEditSourceNode('');
      setEditTargetNode('');
      setEditProperties({});
    }
  }, [selectedItem, nodeTypes, edgeTypes]);

  useEffect(() => {
    const currentNodeIds = new Set(nodes.map(n => n.id));
    const validNodeIds = nodes.map(n => n.id);

    if (newEdgeFormSource && !currentNodeIds.has(newEdgeFormSource)) {
      setNewEdgeFormSource(validNodeIds.length > 0 ? validNodeIds[0] : '');
    }
    if (newEdgeFormTarget && !currentNodeIds.has(newEdgeFormTarget)) {
      setNewEdgeFormTarget(
        validNodeIds.length > 1
          ? validNodeIds.find(id => id !== newEdgeFormSource) || validNodeIds[0]
          : '',
      );
    }

    if (selectedItem?.type === 'edge' && editSourceNode && !currentNodeIds.has(editSourceNode)) {
      setEditSourceNode('');
    }
    if (selectedItem?.type === 'edge' && editTargetNode && !currentNodeIds.has(editTargetNode)) {
      setEditTargetNode('');
    }

    if (nodes.length === 0) {
      setNewEdgeFormSource('');
      setNewEdgeFormTarget('');
    } else if (nodes.length === 1) {
      if (newEdgeFormSource === '' || !currentNodeIds.has(newEdgeFormSource)) {
        setNewEdgeFormSource(nodes[0].id);
      }
      setNewEdgeFormTarget('');
    } else {
      if (newEdgeFormSource === '' || !currentNodeIds.has(newEdgeFormSource)) {
        setNewEdgeFormSource(nodes[0].id);
        if (
          newEdgeFormTarget === '' ||
          !currentNodeIds.has(newEdgeFormTarget) ||
          nodes[0].id === newEdgeFormTarget
        ) {
          setNewEdgeFormTarget(nodes[1].id);
        }
      } else {
        if (
          newEdgeFormTarget === '' ||
          !currentNodeIds.has(newEdgeFormTarget) ||
          newEdgeFormSource === newEdgeFormTarget
        ) {
          const fallbackTarget = nodes.find(n => n.id !== newEdgeFormSource);
          setNewEdgeFormTarget(fallbackTarget ? fallbackTarget.id : '');
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, selectedItem]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;

    if (selectedItem?.type === 'node') {
      if (!editLabel.trim()) {
        alert('Label cannot be empty for a node.');
        return;
      }
      if (selectedItem.item.id) {
        onUpdateNode({
          ...selectedItem.item,
          label: editLabel.trim(),
          type: editType,
          properties: editProperties,
        });
      } else {
        alert('Error: Attempting to update a node without an ID from edit form.');
      }
    } else if (selectedItem?.type === 'edge') {
      if (!editType.trim()) {
        alert('Label (relationship type) cannot be empty for an edge.');
        return;
      }
      if (!editSourceNode || !editTargetNode) {
        alert('Source and Target nodes must be selected for an edge.');
        return;
      }
      if (editSourceNode === editTargetNode) {
        alert('Source and Target nodes cannot be the same for an edge.');
        return;
      }
      onUpdateEdge({
        ...selectedItem.item,
        source: editSourceNode,
        target: editTargetNode,
        label: editType.trim(),
        properties: editProperties,
      });
    } else {
      if (!newNodeFormLabel.trim()) {
        alert('Label cannot be empty for a new node.');
        return;
      }
      onAddNode(newNodeFormLabel.trim(), newNodeFormType);
      setNewNodeFormLabel('');
      setNewNodeFormType(nodeTypes[0] || 'Concept');
    }
  };

  const handleCreateNewEdge = (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    if (!newEdgeFormSource || !newEdgeFormTarget || !newEdgeFormType.trim()) {
      alert('Source Node, Target Node, and Edge Type are required to create an edge.');
      return;
    }
    if (newEdgeFormSource === newEdgeFormTarget) {
      alert('Source and Target nodes cannot be the same.');
      return;
    }
    onAddEdge(newEdgeFormSource, newEdgeFormTarget, newEdgeFormType.trim());
    setNewEdgeFormSource(nodes.length > 0 ? nodes[0].id : '');
    setNewEdgeFormTarget(nodes.length > 1 ? nodes.find(n => n.id !== nodes[0]?.id)?.id || '' : '');
    setNewEdgeFormType(edgeTypes[0] || 'related_to');
  };

  const handleDelete = () => {
    if (disabled) return;
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    if (selectedItem) {
      if (selectedItem.type === 'node') onDeleteNode(selectedItem.item.id);
      if (selectedItem.type === 'edge') onDeleteEdge(selectedItem.item.id);
    }
    setShowDeleteConfirm(false);
  };

  const cancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  const handleAddNodeType = () => {
    if (disabled) return;
    if (newNodeTypeNameInput.trim()) {
      onAddNewNodeType(newNodeTypeNameInput.trim());
      setNewNodeTypeNameInput('');
    }
  };

  const handleAddEdgeType = () => {
    if (disabled) return;
    if (newEdgeTypeNameInput.trim()) {
      onAddNewEdgeType(newEdgeTypeNameInput.trim());
      setNewEdgeTypeNameInput('');
    }
  };

  const handleAddAttributeKey = () => {
    if (disabled) return;
    if (newAttributeKeyNameInput.trim()) {
      onAddNewAttributeKey(newAttributeKeyNameInput.trim());
      setNewAttributeKeyNameInput('');
    }
  };

  const nodeOptions = nodes.map(n => ({
    value: n.id,
    label: n.label || `Node (${n.id.substring(0, 6)}...)`,
  }));
  const formsDisabled = disabled;
  const keyValueIdPrefix = selectedItem
    ? `${formIdPrefix}-${selectedItem.item.id}`
    : `${formIdPrefix}-no-item`;

  return (
    <div
      className={`w-96 bg-gray-800 p-6 overflow-y-auto h-full shadow-lg ${formsDisabled ? 'opacity-70 cursor-not-allowed' : ''}`}
    >
      {!geminiClientReady && (
        <div className="mb-6 p-4 bg-yellow-800 border border-yellow-700 text-yellow-100 rounded-lg shadow">
          <h3 className="text-lg font-semibold mb-2 flex items-center">
            <ShieldExclamationIcon className="h-6 w-6 mr-2 text-yellow-300" />
            AI Features Unavailable
          </h3>
          <p className="text-sm">
            The Gemini API key is not configured or is invalid. Please ensure the{' '}
            <code>API_KEY</code> environment variable is set correctly and reload the application.
          </p>
        </div>
      )}

      <div
        className={`flex justify-between items-center mb-4 ${!geminiClientReady ? 'pt-6 border-t border-gray-700' : ''}`}
      >
        <h2 className="text-xl font-semibold">Details / Actions</h2>
        {selectedItem && (
          <button
            onClick={formsDisabled ? undefined : onClearSelection}
            disabled={formsDisabled}
            className="text-sm text-gray-400 hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Clear selection and close form"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        {selectedItem?.type === 'node' && (
          <>
            <h3 className="text-lg font-semibold mb-3 text-indigo-400">Edit Node</h3>
            <InputField
              idPrefix={`${formIdPrefix}-edit-node`}
              fieldName="label"
              label="Label"
              value={editLabel}
              onChange={setEditLabel}
              required
              placeholder="Node Name"
              disabled={formsDisabled}
            />
            <SelectField
              idPrefix={`${formIdPrefix}-edit-node`}
              fieldName="type"
              label="Type"
              value={editType}
              onChange={setEditType}
              options={nodeTypes}
              required
              disabled={formsDisabled}
            />
            <div ref={attributesSectionRef}>
              <KeyValueProperties
                initialProperties={selectedItem.item.properties || {}}
                onChange={setEditProperties}
                idPrefix={keyValueIdPrefix}
                disabled={formsDisabled}
                availableAttributeKeys={attributeKeys}
              />
            </div>
            <div className="flex space-x-2 mt-4">
              <button
                type="submit"
                disabled={formsDisabled}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2 px-4 rounded-md flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CheckIcon className="h-5 w-5 mr-2" />
                Update Node
              </button>
              {selectedItem.item.id && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={formsDisabled}
                  className="bg-red-600 hover:bg-red-500 text-white py-2 px-4 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Delete
                </button>
              )}
            </div>
          </>
        )}

        {selectedItem?.type === 'edge' && (
          <>
            <h3 className="text-lg font-semibold mb-3 text-indigo-400">Edit Edge</h3>
            <SelectField
              idPrefix={`${formIdPrefix}-edit-edge`}
              fieldName="sourceNode"
              label="Source Node"
              value={editSourceNode}
              onChange={setEditSourceNode}
              options={nodeOptions}
              required
              disabled={formsDisabled}
            />
            <SelectField
              idPrefix={`${formIdPrefix}-edit-edge`}
              fieldName="targetNode"
              label="Target Node"
              value={editTargetNode}
              onChange={setEditTargetNode}
              options={nodeOptions}
              required
              disabled={formsDisabled}
            />
            <SelectField
              idPrefix={`${formIdPrefix}-edit-edge`}
              fieldName="edgeLabel"
              label="Relationship Type"
              value={editType}
              onChange={setEditType}
              options={edgeTypes}
              required
              disabled={formsDisabled}
            />
            <div ref={attributesSectionRef}>
              <KeyValueProperties
                initialProperties={selectedItem.item.properties || {}}
                onChange={setEditProperties}
                idPrefix={keyValueIdPrefix}
                disabled={formsDisabled}
                availableAttributeKeys={attributeKeys}
              />
            </div>
            <div className="flex space-x-2 mt-4">
              <button
                type="submit"
                disabled={formsDisabled}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2 px-4 rounded-md flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CheckIcon className="h-5 w-5 mr-2" />
                Update Edge
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={formsDisabled}
                className="bg-red-600 hover:bg-red-500 text-white py-2 px-4 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Delete
              </button>
            </div>
          </>
        )}

        {!selectedItem && (
          <>
            <button
              type="button"
              onClick={() => setIsCreateNodeOpen(!isCreateNodeOpen)}
              className="w-full flex justify-between items-center text-lg font-semibold mb-3 text-indigo-400 hover:text-indigo-300 focus:outline-none"
            >
              <span>Create New Node</span>
              {isCreateNodeOpen ? (
                <ChevronDownIcon className="h-5 w-5" />
              ) : (
                <ChevronRightIcon className="h-5 w-5" />
              )}
            </button>
            {isCreateNodeOpen && (
              <>
                <InputField
                  idPrefix={`${formIdPrefix}-new-node`}
                  fieldName="label"
                  label="Label"
                  value={newNodeFormLabel}
                  onChange={setNewNodeFormLabel}
                  required
                  placeholder="Node Name"
                  disabled={formsDisabled}
                />
                <SelectField
                  idPrefix={`${formIdPrefix}-new-node`}
                  fieldName="type"
                  label="Type"
                  value={newNodeFormType}
                  onChange={setNewNodeFormType}
                  options={nodeTypes}
                  required
                  disabled={formsDisabled}
                />
                <button
                  type="submit"
                  disabled={formsDisabled}
                  className="w-full bg-green-600 hover:bg-green-500 text-white py-2 px-4 rounded-md mt-4 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Create Node
                </button>
              </>
            )}
          </>
        )}
      </form>

      {!selectedItem && nodes.length >= 1 && (
        <form onSubmit={handleCreateNewEdge} className="mt-6 pt-6 border-t border-gray-700">
          <button
            type="button"
            onClick={() => setIsCreateEdgeOpen(!isCreateEdgeOpen)}
            className="w-full flex justify-between items-center text-lg font-semibold mb-3 text-indigo-400 hover:text-indigo-300 focus:outline-none"
          >
            <span>Create New Edge (Form)</span>
            {isCreateEdgeOpen ? (
              <ChevronDownIcon className="h-5 w-5" />
            ) : (
              <ChevronRightIcon className="h-5 w-5" />
            )}
          </button>
          {isCreateEdgeOpen && (
            <>
              <SelectField
                idPrefix={`${formIdPrefix}-create-edge`}
                fieldName="sourceNode"
                label="Source Node"
                value={newEdgeFormSource}
                onChange={setNewEdgeFormSource}
                options={nodeOptions}
                required
                disabled={formsDisabled || nodes.length === 0}
              />
              <SelectField
                idPrefix={`${formIdPrefix}-create-edge`}
                fieldName="targetNode"
                label="Target Node"
                value={newEdgeFormTarget}
                onChange={setNewEdgeFormTarget}
                options={nodeOptions}
                required
                disabled={formsDisabled || nodes.length === 0}
              />
              <SelectField
                idPrefix={`${formIdPrefix}-create-edge`}
                fieldName="edgeType"
                label="Edge Type"
                value={newEdgeFormType}
                onChange={setNewEdgeFormType}
                options={edgeTypes}
                required
                disabled={formsDisabled}
              />
              <button
                type="submit"
                disabled={
                  formsDisabled ||
                  nodes.length < 1 ||
                  !newEdgeFormSource ||
                  !newEdgeFormTarget ||
                  newEdgeFormSource === newEdgeFormTarget
                }
                className="w-full bg-yellow-600 hover:bg-yellow-500 text-gray-900 py-2 px-4 rounded-md mt-4 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <PlusIcon className="h-5 w-5 mr-2" />
                Create Edge
              </button>
              {nodes.length < 2 && (
                <p className="text-xs text-yellow-300 mt-1">
                  At least two distinct nodes are needed to create an edge using this form.
                </p>
              )}
              {newEdgeFormSource &&
                newEdgeFormTarget &&
                newEdgeFormSource === newEdgeFormTarget &&
                nodes.length >= 1 && (
                  <p className="text-xs text-red-400 mt-1">
                    Source and Target nodes cannot be the same.
                  </p>
                )}
            </>
          )}
        </form>
      )}

      <div className="mt-8 pt-6 border-t border-gray-700">
        <button
          onClick={() => setIsFiltersOpen(!isFiltersOpen)}
          className="w-full flex justify-between items-center text-lg font-semibold mb-3 text-indigo-400 hover:text-indigo-300 focus:outline-none"
        >
          <span className="flex items-center">
            <Cog6ToothIcon className="h-5 w-5 mr-2 text-gray-400" />
            Visibility Filters
          </span>
          {isFiltersOpen ? (
            <ChevronDownIcon className="h-5 w-5" />
          ) : (
            <ChevronRightIcon className="h-5 w-5" />
          )}
        </button>

        {/* Filters Section */}
        {isFiltersOpen && (
          <div className="mb-6 p-4 bg-gray-700/50 rounded-lg border border-gray-600">
            <div className="mb-4">
              <div className="text-xs text-gray-400 mb-2 uppercase tracking-wider">Node Types</div>
              <div className="space-y-2">
                {nodeTypes.map(type => (
                  <label
                    key={`filter-node-${type}`}
                    className="flex items-center space-x-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={!hiddenNodeTypes.has(type)}
                      onChange={() => onToggleNodeType(type)}
                      className="rounded border-gray-500 text-indigo-500 focus:ring-indigo-500 bg-gray-600"
                    />
                    <span className="text-sm text-gray-200 flex items-center">
                      <span
                        className="w-3 h-3 rounded-full mr-2"
                        style={{ backgroundColor: getNodeColor(type) }}
                      ></span>
                      {type}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-gray-400 mb-2 uppercase tracking-wider">Edge Types</div>
              <div className="space-y-2">
                {edgeTypes.map(type => (
                  <label
                    key={`filter-edge-${type}`}
                    className="flex items-center space-x-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={!hiddenEdgeTypes.has(type)}
                      onChange={() => onToggleEdgeType(type)}
                      className="rounded border-gray-500 text-indigo-500 focus:ring-indigo-500 bg-gray-600"
                    />
                    <span className="text-sm text-gray-200">{type}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          onClick={() => setIsOntologyOpen(!isOntologyOpen)}
          className="w-full flex justify-between items-center text-lg font-semibold mb-3 text-indigo-400 hover:text-indigo-300 focus:outline-none mt-4"
        >
          <span className="flex items-center">
            <Cog6ToothIcon className="h-5 w-5 mr-2 text-gray-400" />
            Ontology Configuration
          </span>
          {isOntologyOpen ? (
            <ChevronDownIcon className="h-5 w-5" />
          ) : (
            <ChevronRightIcon className="h-5 w-5" />
          )}
        </button>

        {isOntologyOpen && (
          <>
            <div className="mb-4">
              <label
                htmlFor={`${formIdPrefix}-new-node-type-name`}
                className="block text-sm font-medium text-gray-300 mb-1"
              >
                Node Types
              </label>
              <div className="flex space-x-2">
                <input
                  id={`${formIdPrefix}-new-node-type-name`}
                  type="text"
                  value={newNodeTypeNameInput}
                  onChange={e => setNewNodeTypeNameInput(e.target.value)}
                  placeholder="New node type"
                  disabled={formsDisabled}
                  className="flex-1 p-2 bg-gray-700 border border-gray-600 rounded-md text-sm text-gray-100 disabled:opacity-70 disabled:cursor-not-allowed"
                />
                <button
                  type="button"
                  onClick={handleAddNodeType}
                  disabled={formsDisabled}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white p-2 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Add new node type"
                >
                  <PlusIcon className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2" aria-live="polite">
                {nodeTypes.map(nt => (
                  <span
                    key={nt}
                    className="text-xs text-white px-2 py-1 rounded-full font-medium shadow-sm"
                    style={{ backgroundColor: getNodeColor(nt) }}
                  >
                    {nt}
                  </span>
                ))}
              </div>
            </div>
            <div className="mb-4">
              <label
                htmlFor={`${formIdPrefix}-new-edge-type-name`}
                className="block text-sm font-medium text-gray-300 mb-1"
              >
                Edge Types
              </label>
              <div className="flex space-x-2">
                <input
                  id={`${formIdPrefix}-new-edge-type-name`}
                  type="text"
                  value={newEdgeTypeNameInput}
                  onChange={e => setNewEdgeTypeNameInput(e.target.value)}
                  placeholder="New edge type"
                  disabled={formsDisabled}
                  className="flex-1 p-2 bg-gray-700 border border-gray-600 rounded-md text-sm text-gray-100 disabled:opacity-70 disabled:cursor-not-allowed"
                />
                <button
                  type="button"
                  onClick={handleAddEdgeType}
                  disabled={formsDisabled}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white p-2 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Add new edge type"
                >
                  <PlusIcon className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2" aria-live="polite">
                {edgeTypes.map(et => (
                  <span
                    key={et}
                    className="bg-gray-700 text-xs text-gray-300 px-2 py-1 rounded-full"
                  >
                    {et}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <label
                htmlFor={`${formIdPrefix}-new-attr-key-name`}
                className="block text-sm font-medium text-gray-300 mb-1"
              >
                Attribute Keys
              </label>
              <div className="flex space-x-2">
                <input
                  id={`${formIdPrefix}-new-attr-key-name`}
                  type="text"
                  value={newAttributeKeyNameInput}
                  onChange={e => setNewAttributeKeyNameInput(e.target.value)}
                  placeholder="New attribute key"
                  disabled={formsDisabled}
                  className="flex-1 p-2 bg-gray-700 border border-gray-600 rounded-md text-sm text-gray-100 disabled:opacity-70 disabled:cursor-not-allowed"
                />
                <button
                  type="button"
                  onClick={handleAddAttributeKey}
                  disabled={formsDisabled}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white p-2 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Add new attribute key"
                >
                  <PlusIcon className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2" aria-live="polite">
                {attributeKeys.map(ak => (
                  <span
                    key={ak}
                    className="bg-gray-700 text-xs text-gray-300 px-2 py-1 rounded-full"
                  >
                    {ak}
                  </span>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      <ConfirmModal
        isOpen={showDeleteConfirm}
        title={`Delete ${selectedItem?.type === 'node' ? 'Node' : 'Edge'}`}
        message={`Are you sure you want to delete this ${selectedItem?.type}? This action cannot be undone.`}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  );
};

export default SidePanel;
