import { GoogleGenAI, GenerateContentResponse, FinishReason } from '@google/genai';
import { SuggestedGraph } from '../types';
import { GEMINI_MODEL_NAME, RAG_TEXT_LENGTH_THRESHOLD } from '../constants';
import {
  EXTRACTION_PROMPT_TEMPLATE,
  ONTOLOGY_GENERATION_PROMPT_TEMPLATE,
  CORE_STRUCTURE_PROMPT_TEMPLATE,
  GRAPH_REFINEMENT_PROMPT_TEMPLATE,
} from './geminiPrompts';

let genAIInstance: GoogleGenAI | null = null;

export const initializeGeminiClient = (customApiKey?: string): { success: boolean; error?: string } => {
  const apiKeyToUse =
    customApiKey || (typeof process !== 'undefined' && process.env && process.env.API_KEY
      ? process.env.API_KEY
      : null);

  if (!apiKeyToUse) {
    const errMsg = 'API_KEY not provided or found in environment. AI features will be unavailable.';
    console.error(`[GeminiService] ${errMsg}`);
    genAIInstance = null;
    return { success: false, error: errMsg };
  }

  try {
    genAIInstance = new GoogleGenAI({ apiKey: apiKeyToUse });
    console.log('[GeminiService] GoogleGenAI client instantiated successfully.');
    return { success: true };
  } catch (error) {
    console.error(
      '[GeminiService] Failed to instantiate GoogleGenAI client with API_KEY from environment:',
      error,
    );
    genAIInstance = null;
    const message =
      error instanceof Error ? error.message : 'Unknown error during client initialization.';
    return { success: false, error: `Failed to initialize AI client: ${message}` };
  }
};

export const isGeminiClientInitialized = (): boolean => {
  return !!genAIInstance;
};

function chunkText(text: string, chunkSize: number, overlap: number): string[] {
  if (text.length <= chunkSize) {
    return [text];
  }
  const chunks: string[] = [];
  let startIndex = 0;
  while (startIndex < text.length) {
    const endIndex = Math.min(startIndex + chunkSize, text.length);
    chunks.push(text.substring(startIndex, endIndex));
    if (endIndex === text.length) break;
    startIndex += chunkSize - overlap;
    if (startIndex >= text.length) break;
  }
  return chunks.filter(chunk => chunk.trim() !== '');
}

function extractAndCleanJson(responseText: string | undefined): string {
  if (typeof responseText !== 'string') {
    const detailedErrorMessage = 'Gemini API did not return expected text content.';
    throw new Error(detailedErrorMessage);
  }
  let jsonStr = responseText.trim();
  const fenceRegex = /^```(\w*)?\s*\n?(.*?)\n?\s*```$/s;
  const matchResult = jsonStr.match(fenceRegex);
  if (matchResult && typeof matchResult[2] === 'string') {
    jsonStr = matchResult[2].trim();
  }
  const firstBrace = jsonStr.indexOf('{');
  const lastBrace = jsonStr.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
  }

  return jsonStr;
}

const _callGeminiAndParse = async (
  promptTemplate: string,
  textInput: string,
  isChunkedFlowContext: { isChunked: boolean; currentChunk?: number; totalChunks?: number } = {
    isChunked: false,
  },
  existingNodeTypes: string[] = [],
  existingEdgeTypes: string[] = [],
): Promise<SuggestedGraph | null> => {
  if (!genAIInstance) {
    console.error(
      '[GeminiService] Gemini client not initialized. Ensure API_KEY is configured in the environment.',
    );
    throw new Error('AI client is not ready. Ensure API_KEY is configured in the environment.');
  }

  let finalPrompt: string;
  if (isChunkedFlowContext.isChunked && promptTemplate.includes('{{CHUNK_INFO}}')) {
    const chunkInfo = `This content is chunk ${isChunkedFlowContext.currentChunk} of ${isChunkedFlowContext.totalChunks}. Focus on this chunk.`;
    finalPrompt = promptTemplate
      .replace('{{USER_TEXT}}', textInput)
      .replace('{{CHUNK_INFO}}', chunkInfo);
  } else {
    finalPrompt = promptTemplate.replace('{{USER_TEXT}}', textInput);
    if (promptTemplate.includes('{{CHUNK_INFO}}')) {
      finalPrompt = finalPrompt.replace('{{CHUNK_INFO}}', 'The entire input is provided.');
    }
  }

  let existingTypesInfo =
    'If applicable, prefer using the following existing node types and edge types. Only create new types if the existing ones do not accurately describe the entity or relationship.';
  if (existingNodeTypes.length > 0) {
    existingTypesInfo += `\nExisting Node Types: ${existingNodeTypes.join(', ')}`;
  }
  if (existingEdgeTypes.length > 0) {
    existingTypesInfo += `\nExisting Edge Types: ${existingEdgeTypes.join(', ')}`;
  }
  if (existingNodeTypes.length === 0 && existingEdgeTypes.length === 0) {
    existingTypesInfo = 'No existing types provided. Feel free to create new appropriate types.';
  }
  finalPrompt = finalPrompt.replace('{{EXISTING_TYPES_INFO}}', existingTypesInfo);

  let jsonStr: string = '';

  try {
    const response: GenerateContentResponse = await genAIInstance.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: finalPrompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const textOutput = response.text;

    if (typeof textOutput !== 'string' || textOutput.trim() === '') {
      console.error(
        "Gemini API response did not contain a 'text' string or was empty. Full response object:",
        response,
      );
      let detailedErrorMessage =
        'Gemini API did not return expected text content or returned empty text.';

      if (response.promptFeedback && response.promptFeedback.blockReason) {
        detailedErrorMessage += ` Prompt was blocked due to: ${response.promptFeedback.blockReason}.`;
        if (
          response.promptFeedback.safetyRatings &&
          response.promptFeedback.safetyRatings.length > 0
        ) {
          detailedErrorMessage += ` Prompt safety ratings: ${JSON.stringify(response.promptFeedback.safetyRatings)}.`;
        }
      } else if (response.candidates && response.candidates.length > 0) {
        const candidate = response.candidates[0];
        if (
          candidate.finishReason &&
          candidate.finishReason !== FinishReason.STOP &&
          candidate.finishReason !== FinishReason.FINISH_REASON_UNSPECIFIED
        ) {
          detailedErrorMessage += ` Generation stopped. Reason: ${candidate.finishReason}.`;
          if (candidate.finishReason === FinishReason.MAX_TOKENS) {
            detailedErrorMessage += ' The model may have truncated output due to token limits.';
          }
        }
        if (candidate.safetyRatings && candidate.safetyRatings.some(r => r.blocked)) {
          detailedErrorMessage += ` Content may be incomplete due to safety ratings: ${JSON.stringify(candidate.safetyRatings)}.`;
        }
      } else {
        detailedErrorMessage += ' The response was empty or in an unexpected format.';
      }
      throw new Error(detailedErrorMessage);
    }

    jsonStr = extractAndCleanJson(textOutput);

    if (!jsonStr.trim().startsWith('{') || !jsonStr.trim().endsWith('}')) {
      console.error('Content after cleaning does not appear to be a JSON object:', jsonStr);
      throw new Error(
        `Failed to extract a valid JSON structure from AI response. Cleaned content (may be truncated): "${jsonStr.substring(0, 300)}..."`,
      );
    }

    const parsedData = JSON.parse(jsonStr) as SuggestedGraph;

    if (!parsedData || typeof parsedData !== 'object' || parsedData === null) {
      console.error('Gemini response, after parsing, is not a valid object:', parsedData);
      throw new Error('AI response parsed to a non-object or null value.');
    }
    if (!Array.isArray(parsedData.nodes) || !Array.isArray(parsedData.edges)) {
      console.error(
        'Gemini response is not in the expected JSON structure (missing nodes/edges arrays):',
        parsedData,
      );
      throw new Error('Received malformed data structure from AI (nodes/edges arrays missing).');
    }

    parsedData.nodes = parsedData.nodes
      .filter(node => node && node.id && node.label && node.type)
      .map(node => ({ ...node, properties: node.properties || {} }));
    parsedData.edges = parsedData.edges
      .filter(edge => edge && edge.id && edge.source && edge.target && edge.label)
      .map(edge => ({ ...edge, properties: edge.properties || {} }));

    return parsedData;
  } catch (error) {
    console.error('Error calling Gemini API or parsing response:', error);
    const originalErrorMessage = error instanceof Error ? error.message : String(error);

    if (error instanceof Error) {
      if (
        error.message.toLowerCase().includes('api key') ||
        error.message.toLowerCase().includes('permission_denied') ||
        error.message.toLowerCase().includes('unauthorized') ||
        error.message.toLowerCase().includes('forbidden') ||
        (error.name && error.name.toLowerCase().includes('autherror'))
      ) {
        throw new Error(
          'Gemini API Key is invalid or unauthorized. Please check the environment configuration.',
        );
      }
      if (error.name === 'SyntaxError' && jsonStr && error.message.toLowerCase().includes('json')) {
        throw new Error(
          `Failed to parse JSON response from AI. Content (may be truncated): "${jsonStr.substring(0, 300)}...". Original error: ${originalErrorMessage}`,
        );
      }
      throw new Error(
        originalErrorMessage || 'An unknown error occurred while communicating with the AI.',
      );
    }
    throw new Error('An unknown error occurred while communicating with the AI.');
  }
};

export const processGraphFromGemini = async (
  text: string,
  mode: 'ontology' | 'extraction' = 'extraction',
  existingNodeTypes: string[] = [],
  existingEdgeTypes: string[] = [],
): Promise<SuggestedGraph | null> => {
  const promptTemplate =
    mode === 'ontology' ? ONTOLOGY_GENERATION_PROMPT_TEMPLATE : EXTRACTION_PROMPT_TEMPLATE;
  return _callGeminiAndParse(
    promptTemplate,
    text,
    { isChunked: false },
    existingNodeTypes,
    existingEdgeTypes,
  );
};

export const extractCoreStructure = async (
  text: string,
  existingNodeTypes: string[] = [],
  existingEdgeTypes: string[] = [],
): Promise<SuggestedGraph | null> => {
  const CHUNK_SIZE_CHARS = 12000; // Increased from 3800
  const OVERLAP_CHARS = 1200; // Increased from 380 (maintaining 10% overlap)

  // RAG_TEXT_LENGTH_THRESHOLD is now imported from constants.ts and reflects 60000
  if (text.length > RAG_TEXT_LENGTH_THRESHOLD || text.length > CHUNK_SIZE_CHARS * 1.2) {
    // Logic remains similar, using updated constants
    console.log(
      `[GeminiService] Text (length: ${text.length}) exceeds threshold (${RAG_TEXT_LENGTH_THRESHOLD}), using chunking for core structure extraction. Chunk size: ${CHUNK_SIZE_CHARS}, Overlap: ${OVERLAP_CHARS}`,
    );

    const chunks = chunkText(text, CHUNK_SIZE_CHARS, OVERLAP_CHARS);
    const allAggregatedNodes: SuggestedGraph['nodes'] = [];
    const allAggregatedEdges: SuggestedGraph['edges'] = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const chunkNumber = i + 1;
      console.log(
        `[GeminiService] Core Extraction - Processing chunk ${chunkNumber}/${chunks.length} (length: ${chunk.length})`,
      );

      try {
        let iterativePrompt = CORE_STRUCTURE_PROMPT_TEMPLATE;
        // Build a concise context of entities discovered so far
        const entitiesContext = allAggregatedNodes.map(n => `- ${n.id} (${n.label}) [${n.type}]`).join('\n');
        iterativePrompt = iterativePrompt.replace('{{EXISTING_ENTITIES}}', entitiesContext || 'None yet. You are the first chunk. Extract freely.');

        const resultFromChunk = await _callGeminiAndParse(
          iterativePrompt,
          chunk,
          { isChunked: true, currentChunk: chunkNumber, totalChunks: chunks.length },
          existingNodeTypes,
          existingEdgeTypes,
        );
        if (resultFromChunk) {
          allAggregatedNodes.push(
            ...resultFromChunk.nodes.map(n => ({ ...n, properties: n.properties || {} })),
          );
          allAggregatedEdges.push(
            ...resultFromChunk.edges.map(e => ({ ...e, properties: e.properties || {} })),
          );
        } else {
          console.warn(
            `[GeminiService] Chunk ${chunkNumber}/${chunks.length} produced null or empty result.`,
          );
        }
      } catch (error) {
        console.error(
          `[GeminiService] Error processing chunk ${chunkNumber} for core extraction:`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
    if (allAggregatedNodes.length === 0 && allAggregatedEdges.length === 0 && chunks.length > 0) {
      console.warn(
        '[GeminiService] Chunked processing for core structure yielded no nodes or edges from any chunk.',
      );
      return null;
    }

    // --- REFINEMENT PASS ---
    if (allAggregatedNodes.length > 0) {
      console.log(`[GeminiService] Starting Graph Refinement Pass on ${allAggregatedNodes.length} nodes and ${allAggregatedEdges.length} edges.`);
      // Minify JSON to save tokens
      const rawGraphJson = JSON.stringify({
        nodes: allAggregatedNodes.map(n => ({ id: n.id, label: n.label, type: n.type })),
        edges: allAggregatedEdges.map(e => ({ id: e.id, source: e.source, target: e.target, label: e.label }))
      });

      try {
        const refinedGraph = await _callGeminiAndParse(
          GRAPH_REFINEMENT_PROMPT_TEMPLATE,
          rawGraphJson,
          { isChunked: false },
          existingNodeTypes,
          existingEdgeTypes
        );
        if (refinedGraph && refinedGraph.nodes.length > 0) {
          console.log(`[GeminiService] Refinement complete. Final size: ${refinedGraph.nodes.length} nodes, ${refinedGraph.edges.length} edges.`);
          return refinedGraph;
        }
      } catch (err) {
        console.error("[GeminiService] Graph refinement failed, returning raw aggregated graph.", err);
      }
    }

    return { nodes: allAggregatedNodes, edges: allAggregatedEdges };
  } else {
    console.log(
      `[GeminiService] Processing text (length: ${text.length}) as a single unit for core structure extraction (below threshold: ${RAG_TEXT_LENGTH_THRESHOLD}).`,
    );
    return _callGeminiAndParse(
      CORE_STRUCTURE_PROMPT_TEMPLATE.replace('{{EXISTING_ENTITIES}}', 'None. Entire document provided. Extract freely.'),
      text,
      { isChunked: false },
      existingNodeTypes,
      existingEdgeTypes,
    );
  }
};

export const queryGraphWithGemini = async (
  graphData: { nodes: any[]; edges: any[] },
  userQuestion: string,
  chatHistory: { role: 'user' | 'model'; parts: { text: string }[] }[] = [],
  mode: 'query' | 'build' = 'build',
): Promise<{
  answer: string;
  highlight?: { nodes: string[]; edges: string[] };
  graphUpdates?: { nodesToAdd: any[]; edgesToAdd: any[] };
}> => {
  if (!genAIInstance) {
    throw new Error('AI client is not ready. Ensure API_KEY is configured in the environment.');
  }

  // Simplify graph data to save tokens
  const simplifiedGraph = {
    nodes: graphData.nodes.map(n => ({
      id: n.id,
      label: n.label,
      type: n.type,
      properties: n.properties,
    })),
    edges: graphData.edges.map(e => ({
      id: e.id,
      source: typeof e.source === 'object' ? e.source.id : e.source,
      target: typeof e.target === 'object' ? e.target.id : e.target,
      label: e.label,
      properties: e.properties,
    })),
  };

  const systemInstruction = `You are an AI assistant analyzing and building a knowledge graph. 
Here is the current graph data in JSON format:
${JSON.stringify(simplifiedGraph)}

You have two main capabilities:
1. QUERY/TALK: Answer the user's question based on the graph data.
2. BUILD: Generate new nodes and edges to add to the graph.

The user is currently in '${mode.toUpperCase()}' mode. 
${mode === 'query' ? 'Focus on answering questions and highlighting existing nodes/edges. Do NOT generate new nodes or edges unless explicitly asked.' : "Focus on expanding the graph by generating 'nodesToAdd' and 'edgesToAdd' based on the user's request."}

Your SOLE output MUST be a single, perfectly formed JSON object.
Do NOT include any introductions, explanations, apologies, conversational filler, or any text whatsoever before or after the JSON object.
Do NOT use markdown code fences (like \`\`\`json) around your JSON output. Output the raw JSON directly.

The JSON object MUST have the following structure:
{
  "answer": "The conversational answer to the user's question. Explain what you found or what you added.",
  "highlightNodes": ["node_id_1", "node_id_2"],
  "highlightEdges": ["edge_id_1"],
  "nodesToAdd": [
    {
      "id": "unique_node_id",
      "label": "Human-readable name",
      "type": "Capitalized Category",
      "properties": { "key1": "value1", "key2": "value2" }
    }
  ],
  "edgesToAdd": [
    {
      "id": "unique_edge_id",
      "source": "source_node_id",
      "target": "target_node_id",
      "label": "concise verb phrase",
      "properties": { "weight": "strong", "year": "2023" }
    }
  ]
}

Node Object Structure (for nodesToAdd):
- "id": (string) A unique, descriptive identifier, preferably lowercase_with_underscores.
- "label": (string) Human-readable name.
- "type": (string) A capitalized category for the node itself.
- "properties": (object, optional) Key-value pairs representing attributes.

Edge Object Structure (for edgesToAdd):
- "id": (string) A unique identifier.
- "source": (string) ID of the source node.
- "target": (string) ID of the target node.
- "label": (string) A concise, lowercase verb phrase describing the relationship.
- "properties": (object, optional) Key-value pairs describing the relationship.

CRITICAL RULES FOR BUILDING:
- You MUST create edges connecting the new nodes to each other or to existing nodes. A knowledge graph is useless without edges. Always generate 'edgesToAdd' when generating 'nodesToAdd'.
- The 'source' and 'target' fields MUST be the exact 'id' of the nodes they connect.
- Do NOT create edges that connect to non-existent nodes.
- If you create a new edge that connects to a new concept, you MUST create the node for that concept in 'nodesToAdd' first.
- Generate rich, relevant properties for new nodes and edges.
- 'highlightNodes', 'highlightEdges', 'nodesToAdd', and 'edgesToAdd' are optional. Omit them if not applicable.

CRITICAL FINAL INSTRUCTION: Your entire response MUST be ONLY the JSON object. NO OTHER TEXT.`;

  try {
    const chat = genAIInstance.chats.create({
      model: GEMINI_MODEL_NAME,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
      history: chatHistory,
    });

    const response = await chat.sendMessage({ message: userQuestion });
    const text = response.text || '{}';

    const jsonStr = extractAndCleanJson(text);

    try {
      const result = JSON.parse(jsonStr);

      const transformProperties = (items: any) => {
        if (!items) return [];

        let itemsArray = items;
        if (!Array.isArray(items)) {
          if (typeof items === 'object') {
            itemsArray = Object.values(items);
          } else {
            return [];
          }
        }

        return itemsArray.map((item: any) => {
          // If the AI still used the old 'attributes' array format, convert it
          const properties = item.properties || {};
          if (item.attributes && Array.isArray(item.attributes)) {
            item.attributes.forEach((attr: any) => {
              if (attr.key && attr.value) {
                properties[attr.key] = attr.value;
              }
            });
          }
          return { ...item, properties };
        });
      };

      const graphUpdates =
        result.nodesToAdd || result.edgesToAdd
          ? {
            nodesToAdd: transformProperties(result.nodesToAdd),
            edgesToAdd: transformProperties(result.edgesToAdd),
          }
          : undefined;

      return {
        answer: result.answer || "I couldn't generate an answer.",
        highlight: {
          nodes: result.highlightNodes || [],
          edges: result.highlightEdges || [],
        },
        graphUpdates,
      };
    } catch (e) {
      console.error('Failed to parse Gemini response as JSON:', e, 'Raw text:', text);
      return { answer: 'I encountered an error processing the response. Please try again.' };
    }
  } catch (error) {
    console.error('[GeminiService] Error querying graph:', error);
    throw new Error('Failed to query the graph. Please try again.');
  }
};

export const executeNaturalLanguageQuery = async (
  query: string,
  graphData: { nodes: any[]; edges: any[] },
): Promise<{ nodes: string[]; edges: string[] }> => {
  if (!genAIInstance) {
    throw new Error('Gemini Client is not initialized.');
  }

  // Simplify graph data to save tokens
  const simplifiedGraph = {
    nodes: graphData.nodes.map(n => ({ id: n.id, label: n.label, type: n.type })),
    edges: graphData.edges.map(e => ({
      id: e.id,
      source: typeof e.source === 'object' ? e.source.id : e.source,
      target: typeof e.target === 'object' ? e.target.id : e.target,
      label: e.label,
    })),
  };

  const prompt = `You are a graph query engine. The user has asked: "${query}".
Analyze the following graph data and return a JSON object containing the IDs of the nodes and edges that best answer the user's query.

Graph Data:
${JSON.stringify(simplifiedGraph)}

Return ONLY a valid JSON object with this exact structure:
{
  "nodes": ["node_id_1", "node_id_2"],
  "edges": ["edge_id_1"]
}
If no nodes or edges match, return empty arrays. Do not include markdown formatting or explanations.`;

  try {
    const response = await genAIInstance.models.generateContent({
      model: GEMINI_MODEL_NAME,
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    const result = JSON.parse(text);
    return {
      nodes: Array.isArray(result.nodes) ? result.nodes : [],
      edges: Array.isArray(result.edges) ? result.edges : [],
    };
  } catch (error) {
    console.error('[GeminiService] Error executing NL query:', error);
    throw new Error('Failed to execute natural language query.');
  }
};
