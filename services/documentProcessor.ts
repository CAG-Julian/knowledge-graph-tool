import { getDocument, GlobalWorkerOptions, PDFPageProxy } from 'pdfjs-dist/build/pdf.mjs';
import type { TextItem } from 'pdfjs-dist/build/pdf.mjs';
import mammoth from 'mammoth';

// --- BEGIN PDF Worker Configuration ---
// Directly set the worker source to the full URL on esm.sh.
const pdfjsVersion = '5.3.31';
const workerSrcUrl = `https://esm.sh/pdfjs-dist@${pdfjsVersion}/build/pdf.worker.mjs`;

// Ensure workerSrc is set only once, which is typical for module-level execution.
if (GlobalWorkerOptions) {
  if (
    typeof GlobalWorkerOptions.workerSrc !== 'string' ||
    GlobalWorkerOptions.workerSrc !== workerSrcUrl
  ) {
    console.log(`[DocumentProcessor] Setting GlobalWorkerOptions.workerSrc to: ${workerSrcUrl}`);
    GlobalWorkerOptions.workerSrc = workerSrcUrl;
  }
} else {
  console.error(
    "[DocumentProcessor] GlobalWorkerOptions is not defined. PDF processing may fail. This could be due to an issue loading 'pdfjs-dist/build/pdf.mjs'.",
  );
}
// --- END PDF Worker Configuration ---

function cleanExtractedText(text: string): string {
  let cleanedText = text;

  // 1. Normalize newline characters (handle \r\n, \r -> \n)
  cleanedText = cleanedText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // 2. Replace multiple consecutive spaces (more than one) with a single space
  cleanedText = cleanedText.replace(/ {2,}/g, ' ');

  // 3. Replace sequences of more than two newlines with exactly two newlines (to preserve paragraph breaks)
  cleanedText = cleanedText.replace(/\n{3,}/g, '\n\n');

  // 4. Trim leading/trailing whitespace from each line (optional, but can help clean up ragged text)
  // cleanedText = cleanedText.split('\n').map(line => line.trim()).join('\n'); // This might be too aggressive for some layouts

  // 5. Trim leading/trailing whitespace from the entire text
  cleanedText = cleanedText.trim();

  return cleanedText;
}

export async function extractTextFromFile(file: File): Promise<string> {
  console.log(
    `[DocumentProcessor] extractTextFromFile starting for: ${file.name}, type: ${file.type}`,
  );
  let rawText = '';
  if (file.type === 'application/pdf') {
    rawText = await extractTextFromPdf(file);
  } else if (
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    rawText = await extractTextFromDocx(file);
  } else if (file.name.toLowerCase().endsWith('.docx')) {
    console.warn(
      `[DocumentProcessor] File ${file.name} has type ${file.type} but ends with .docx. Attempting DOCX parsing.`,
    );
    rawText = await extractTextFromDocx(file);
  } else if (file.name.toLowerCase().endsWith('.pdf')) {
    console.warn(
      `[DocumentProcessor] File ${file.name} has type ${file.type} but ends with .pdf. Attempting PDF parsing.`,
    );
    rawText = await extractTextFromPdf(file);
  } else {
    throw new Error(
      `Unsupported file type: ${file.type || 'unknown'} (Filename: ${file.name}). Please upload a PDF or DOCX file.`,
    );
  }
  console.log(`[DocumentProcessor] Raw text extracted for ${file.name}. Length: ${rawText.length}`);
  const cleanedText = cleanExtractedText(rawText);
  console.log(`[DocumentProcessor] Cleaned text for ${file.name}. Length: ${cleanedText.length}`);
  return cleanedText;
}

// Type predicate to check if an item is a TextItem
function isTextItem(item: any): item is TextItem {
  return item && typeof item.str === 'string';
}

async function extractTextFromPdf(file: File): Promise<string> {
  console.log('[DocumentProcessor] Attempting to extract text from PDF:', file.name);

  if (
    !GlobalWorkerOptions ||
    typeof GlobalWorkerOptions.workerSrc !== 'string' ||
    !GlobalWorkerOptions.workerSrc.includes('.mjs')
  ) {
    const currentWorkerSrc = GlobalWorkerOptions
      ? GlobalWorkerOptions.workerSrc
      : 'GlobalWorkerOptions undefined';
    const errorMessage = `[DocumentProcessor] PDF Worker not properly initialized. workerSrc is invalid: ${currentWorkerSrc}. It should be a URL string pointing to pdf.worker.mjs.`;
    console.error(errorMessage);
    throw new Error(errorMessage);
  }
  console.log(
    '[DocumentProcessor] PDF Worker Source appears configured:',
    GlobalWorkerOptions.workerSrc,
  );

  const arrayBuffer = await file.arrayBuffer();
  let pdf; // Type: PDFDocumentProxy (inferred from getDocument result)
  try {
    console.log('[DocumentProcessor] Calling getDocument...');
    const loadingTask = getDocument({ data: arrayBuffer }); // loadingTask is PDFDocumentLoadingTask
    pdf = await loadingTask.promise;
    console.log('[DocumentProcessor] PDF loaded successfully. Number of pages:', pdf.numPages);
  } catch (error) {
    console.error('[DocumentProcessor] Error during PDF getDocument():', error);
    if (error instanceof Error && error.message.toLowerCase().includes('clone')) {
      console.error(
        "[DocumentProcessor] Detected 'clone' error during getDocument. This strongly suggests an issue with workerSrc. Current workerSrc:",
        GlobalWorkerOptions.workerSrc,
      );
    }
    throw error;
  }

  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    try {
      const page: PDFPageProxy = await pdf.getPage(i);
      const textContent = await page.getTextContent();

      // Filter for TextItem instances and then map to their 'str' property.
      const pageText = textContent.items
        .filter(isTextItem) // Use the type predicate
        .map(item => item.str) // 'item' is now correctly typed as TextItem
        .join(' ');

      fullText += pageText + '\n\n'; // Use double newline to better separate page text. cleanExtractedText will handle final formatting.
      page.cleanup();
    } catch (error) {
      console.error(`[DocumentProcessor] Error processing PDF page ${i}:`, error);
      if (error instanceof Error && error.message.toLowerCase().includes('clone')) {
        console.error(
          `[DocumentProcessor] Detected 'clone' error while processing page ${i}. Current workerSrc:`,
          GlobalWorkerOptions.workerSrc,
        );
      }
      fullText += `[Error processing page ${i}]\n`; // Add error marker
    }
  }
  console.log('[DocumentProcessor] Text extraction from PDF complete.');
  return fullText; // Raw text, cleaning happens in extractTextFromFile
}

async function extractTextFromDocx(file: File): Promise<string> {
  console.log('[DocumentProcessor] Attempting to extract text from DOCX:', file.name);
  const arrayBuffer = await file.arrayBuffer();
  const options = {
    ignoreEmptyParagraphs: true,
  };
  try {
    // Corrected to pass options as part of the first argument object
    const result = await mammoth.extractRawText({ arrayBuffer, ...options });
    console.log('[DocumentProcessor] Text extraction from DOCX complete.');
    return result.value; // Raw text, cleaning happens in extractTextFromFile
  } catch (error) {
    console.error('[DocumentProcessor] Error parsing DOCX with Mammoth:', error);
    throw new Error(
      'Could not extract text from DOCX file. It might be corrupted or an unsupported .doc format.',
    );
  }
}
