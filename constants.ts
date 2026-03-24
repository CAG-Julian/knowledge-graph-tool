export const DEFAULT_NODE_TYPES: string[] = [
  'Concept',
  'Person',
  'Organization',
  'Event',
  'Location',
  'Task',
];
export const DEFAULT_EDGE_TYPES: string[] = [
  'is_a',
  'part_of',
  'related_to',
  'connects_to',
  'influences',
  'owns',
  'works_for',
  'develops',
];
export const DEFAULT_ATTRIBUTE_KEYS: string[] = [
  'description',
  'status',
  'created_at',
  'updated_at',
  'source_document',
  'confidence_score',
  'author',
  'version',
  'comment',
];

export const GEMINI_MODEL_NAME = 'gemini-3-flash-preview'; // Updated model name per guidelines
export const GEMINI_EMBEDDING_MODEL_NAME = 'gemini-embedding-exp-03-07'; // Placeholder for future embedding use
export const RAG_TEXT_LENGTH_THRESHOLD = 60000; // Characters. If document text exceeds this, use RAG-like chunking. Increased from 15000.

export const NODE_COLOR_PALETTE = [
  '#3b82f6', // blue-500
  '#ef4444', // red-500
  '#eab308', // yellow-500
  '#22c55e', // green-500
  '#a855f7', // purple-500
  '#f97316', // orange-500
  '#06b6d4', // cyan-500
  '#ec4899', // pink-500
  '#84cc16', // lime-500
  '#6366f1', // indigo-500
];

export const getNodeColor = (type: string) => {
  if (!type) return '#9ca3af'; // gray-400
  let hash = 0;
  for (let i = 0; i < type.length; i++) {
    hash = type.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % NODE_COLOR_PALETTE.length;
  return NODE_COLOR_PALETTE[index];
};
