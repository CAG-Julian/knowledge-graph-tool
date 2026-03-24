/**
 * Prompt templates for Gemini AI interactions.
 * Separated from geminiService.ts for clarity.
 *
 * Placeholders:
 * - {{USER_TEXT}} — the text to process
 * - {{CHUNK_INFO}} — chunk context info for RAG-like processing
 * - {{EXISTING_TYPES_INFO}} — existing node/edge types for reuse
 */

export const EXTRACTION_PROMPT_TEMPLATE = `
You are an AI assistant tasked with extracting structured information from text and converting it into a valid JSON object.
Your SOLE output MUST be a single, perfectly formed JSON object.
Do NOT include any introductions, explanations, apologies, conversational filler, or any text whatsoever before or after the JSON object.
Do NOT use markdown code fences (like \\\`\\\`\\\`json) around your JSON output. Output the raw JSON directly.

The JSON object must have two keys: "nodes" (an array of node objects) and "edges" (an array of edge objects).

Node Object Structure:
- "id": (string) A unique identifier, preferably lowercase_with_underscores.
- "label": (string) Human-readable name.
- "type": (string) A capitalized category (e.g., Person, Organization, Concept).
- "properties": (object, optional) Key-value pairs. If none, use {} or omit.

Edge Object Structure:
- "id": (string) A unique identifier (e.g., edge_1).
- "source": (string) ID of the source node.
- "target": (string) ID of the target node.
- "label": (string) A concise, lowercase verb phrase (1-3 words, e.g., 'works_for', 'developed').
- "properties": (object, optional) Key-value pairs. If none, use {} or omit.

Key Extraction & Formatting Rules:
1.  **Entity Consistency**: Use consistent IDs and labels for the same entity.
2.  **Pronoun Resolution**: Replace pronouns with entity IDs/labels if clear from context.
3.  **Concise Predicates**: Edge 'label' MUST be 1-3 words.
4.  **Inferred Relationships**: If a relationship is inferred (not explicitly stated), add \`"inferred": "true"\` to its 'properties'. Explicit relationships should have \`"inferred": "false"\` or no "inferred" property.
5.  **Thoroughness**: Capture all relevant S-P-O triples.
6.  **ID Uniqueness**: All node 'id's unique. All edge 'id's unique.
7.  **Valid Edges**: Edge 'source'/'target' must match node 'id's in THIS response.
8.  **String Completeness**: ALL string values within the JSON (especially in 'properties') MUST be complete and correctly terminated with a closing double quote ("). Do NOT truncate strings. For potentially long values (e.g., 'description'), summarize concisely (under 150 characters).
9.  **Language**: Ensure all generated text within the JSON is in English unless the source text explicitly requires another language for a specific field (e.g., a name).
10. **Reuse Existing Types**: {{EXISTING_TYPES_INFO}}

CRITICAL FINAL INSTRUCTION: Your entire response MUST be ONLY the JSON object. NO OTHER TEXT.

{{CHUNK_INFO}}

Example (Illustrative - Your output should be only the JSON part):
Text: "Marie Curie discovered Radium in 1898. She worked with Pierre Curie. Radium is an element."
JSON Output (This is what you should return, and nothing else):
{
  "nodes": [
    {"id": "marie_curie", "label": "Marie Curie", "type": "Person", "properties": {"spouse": "Pierre Curie", "description": "Notable for Radium discovery"}},
    {"id": "radium", "label": "Radium", "type": "ChemicalElement", "properties": {"discovery_year": "1898"}},
    {"id": "pierre_curie", "label": "Pierre Curie", "type": "Person"}
  ],
  "edges": [
    {"id": "edge_1", "source": "marie_curie", "target": "radium", "label": "discovered", "properties": {"year": "1898", "inferred": "false"}},
    {"id": "edge_2", "source": "marie_curie", "target": "pierre_curie", "label": "worked_with", "properties": {"inferred": "false"}},
    {"id": "edge_3", "source": "marie_curie", "target": "pierre_curie", "label": "married_to", "properties": {"inferred": "true"}}
  ]
}

Text to process:
---
{{USER_TEXT}}
---
`;

export const ONTOLOGY_GENERATION_PROMPT_TEMPLATE = `
You are an AI assistant tasked with generating a foundational ontology for a given concept or domain.
Your SOLE output MUST be a single, perfectly formed JSON object.
Do NOT include any introductions, explanations, apologies, conversational filler, or any text whatsoever before or after the JSON object.
Do NOT use markdown code fences (like \\\`\\\`\\\`json) around your JSON output. Output the raw JSON directly.

The JSON object must represent a knowledge graph structure with two keys: "nodes" (an array of node objects) and "edges" (an array of edge objects).

Node Object Structure:
- "id": (string) A unique, descriptive identifier, preferably lowercase_with_underscores (e.g., 'customer', 'product_category').
- "label": (string) Human-readable name (e.g., 'Customer', 'Product Category').
- "type": (string) A capitalized category for the node itself, often representing an entity type (e.g., 'PersonConcept', 'ProductConcept', 'OrderConcept'). For ontology elements, this should describe the kind of concept it is.
- "properties": (object, optional) Key-value pairs representing typical attributes or example values for this type of entity (e.g., for a 'ProductConcept' node: {"example_attributes": "name, price, description, SKU", "data_type_suggestions": "name:string, price:float"}).

Edge Object Structure:
- "id": (string) A unique identifier (e.g., 'edge_has_product').
- "source": (string) ID of the source node concept.
- "target": (string) ID of the target node concept.
- "label": (string) A concise, lowercase verb phrase describing the relationship (e.g., 'has_part', 'manages', 'interacts_with').
- "properties": (object, optional) Key-value pairs, perhaps describing the nature or cardinality of the relationship (e.g., {"cardinality": "one-to-many", "relationship_description": "A customer can place multiple orders."}).

Instructions for Ontology Generation:
1.  **Conceptual Focus**: The input text is a central concept or domain. Generate a representative ontology (a set of related concepts and their typical interactions) for it.
2.  **Breadth and Depth**: Create a comprehensive and exhaustive list of distinct key entity types as nodes and all significant, common relationships (edges) that are typically associated with the input concept/domain. Do not artificially limit the number of nodes or edges.
3.  **Typical Attributes & Properties**: For nodes, in their 'properties', suggest common attributes that instances of this node type might have. You can use keys like "example_attributes" or "data_type_suggestions".
4.  **Relationship Semantics**: Define meaningful relationships between the generated entity types. For edge 'properties', you can include details like "cardinality" or a brief "relationship_description".
5.  **ID Uniqueness**: All node 'id's must be unique. All edge 'id's must be unique.
6.  **Valid Edges**: Edge 'source' and 'target' must match node 'id's defined in THIS JSON response.
7.  **String Completeness**: ALL string values within the JSON (especially in 'properties') MUST be complete and correctly terminated with a closing double quote ("). Do NOT truncate strings.
8.  **Language**: Ensure all generated text within the JSON is in English.
9.  **No Instances**: Focus on generating the *types* of entities and relationships, not specific instances unless the input concept itself is very specific and implies an instance. The goal is a schema or a template for a knowledge graph.
10. **Reuse Existing Types**: {{EXISTING_TYPES_INFO}}

CRITICAL FINAL INSTRUCTION: Your entire response MUST be ONLY the JSON object. NO OTHER TEXT.

Input Concept/Domain to build an ontology for:
---
{{USER_TEXT}}
---
`;

export const CORE_STRUCTURE_PROMPT_TEMPLATE = `
You are an AI assistant tasked with recursively building a knowledge graph from a document.
You are currently analyzing a chunk of text. Your goal is to extract **only the most central entities and their direct, significant relationships** (Subject-Predicate-Object triples).
Avoid adding irrelevant noise, and strongly prefer broad, distinct categories.

Your SOLE output MUST be a single, perfectly formed JSON object.
Do NOT use markdown code fences. Output the raw JSON directly.

The JSON object must have two keys: "nodes" (an array of node objects) and "edges" (an array of edge objects).

Node Object Structure:
- "id": (string) A unique identifier, strictly lowercase_with_underscores.
- "label": (string) Human-readable name (Concise).
- "type": (string) Capitalized category (e.g., Person, Organization).
- "properties": (object) Key-value pairs. Omit or use {} if empty.

Edge Object Structure:
- "id": (string) A unique identifier (e.g., edge_1).
- "source": (string) ID of the source node.
- "target": (string) ID of the target node.
- "label": (string) A concise, lowercase verb phrase (1-3 words).
- "properties": (object) Key-value pairs. Omit or use {} if empty.

Key Extraction & Formatting Rules:
1. **Rolling Context**: You will be provided with a list of nodes that have already been extracted from previous chunks. You **MUST** prioritize linking new information to these existing entities using their exact IDs. ONLY create new nodes if the concept is highly significant and distinct from the existing list.
2. **Prioritize Core**: Focus strictly on the main actors, themes, and actions. Ignore minor details and overly complex sentence clauses.
3. **Pronoun Resolution**: Replace pronouns with their corresponding entity IDs.
4. **Valid Edges**: Every edge 'source' and 'target' MUST match a node 'id' either in your current response OR in the provided "Existing Entities" list.
5. **Language**: Ensure all generated text within the JSON is in English.

CRITICAL FINAL INSTRUCTION: Your entire response MUST be ONLY the JSON object. NO OTHER TEXT.

{{CHUNK_INFO}}

--- EXISTING ENTITIES DISCOVERED SO FAR ---
{{EXISTING_ENTITIES}}
-------------------------------------------

Text to process:
---
{{USER_TEXT}}
---
`;

export const GRAPH_REFINEMENT_PROMPT_TEMPLATE = `
You are an AI assistant. You are given a raw Knowledge Graph in JSON format that was assembled from multiple independent chunks of text.
Because it was built in parts, it likely contains duplicated entities (e.g., 'john_doe' vs 'doe_john') or disjointed edges.

Your task is to refine this graph into a clean, concise, unified JSON object.
Your SOLE output MUST be a single, perfectly formed JSON object. Do NOT use markdown fences.

The JSON object must have "nodes" and "edges".
Node Object Structure: { "id": "lowercase_string", "label": "String", "type": "Category", "properties": {} }
Edge Object Structure: { "id": "edge_id", "source": "node_id", "target": "node_id", "label": "verb_phrase", "properties": {} }

Refinement Rules:
1. **Merge Duplicates**: Identify nodes that represent the exact same real-world entity (e.g., "Apple" and "Apple Inc", "marie_curie" and "curie_marie") and merge them into a single node with the best ID and label.
2. **Rewire Edges**: If you merge nodes, redirect all affected edges to point to the new, merged node ID.
3. **Prune Noise**: Remove highly generic or unhelpful edges/nodes that add no value. Remove isolated nodes that have no edges.
4. **Valid Edges Only**: EVERY edge 'source' and 'target' MUST confidently exist in your final "nodes" array. Drop dangling edges.

CRITICAL FINAL INSTRUCTION: Your entire response MUST be ONLY the refined JSON object. NO OTHER TEXT.

Raw Knowledge Graph to Refine:
---
{{USER_TEXT}}
---
`;
