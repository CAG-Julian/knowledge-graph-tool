// custom.d.ts

declare module 'pdfjs-dist/build/pdf.mjs' {
  // Re-export specific types needed by services/documentProcessor.ts
  // from the main 'pdfjs-dist' module, which should use its bundled types.
  // These types are used by getDocument, page.getTextContent(), etc.
  export {
    getDocument,
    GlobalWorkerOptions,
    // TextItem, // Removed from re-export due to the error
    PDFDocumentLoadingTask,
    PDFPageProxy,
  } from 'pdfjs-dist';

  // Explicitly define TextItem here, matching the structure from pdfjs-dist v4.x.
  // This ensures the type is available for the 'pdfjs-dist/build/pdf.mjs' module path.
  export type TextItem = {
    str: string;
    dir: string; // text direction: 'ltr' or 'rtl'
    transform: number[]; // Example: [fontSize, 0, 0, fontVerticalScale, offsetX, offsetY]
    width: number;
    height: number;
    fontName: string; // e.g., "g_d0_f1" (internal font name)
    hasEOL: boolean; // Indicates if the text item is followed by an End-Of-Line character
  };

  // Note: If PDFPageProxy (re-exported from 'pdfjs-dist') refers to a TextContent type
  // which in turn refers to a TextItem type from 'pdfjs-dist', there could be a type
  // incompatibility with the TextItem defined locally here. If such errors occur,
  // TextContent and potentially PDFPageProxy itself might also need to be explicitly
  // defined in this module declaration to ensure type consistency.
}
