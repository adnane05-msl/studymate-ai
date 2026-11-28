import * as pdfjsLib from 'pdfjs-dist';
import { cleanExtractedText } from './textChunker.js';
import { validateDocumentFile } from './validators.js';

// Configure PDF.js worker via Vite-compatible module URL so extraction runs locally in-browser.
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

/**
 * Extracts text locally from a PDF or TXT File object while preserving page numbers.
 */
export async function extractDocumentContent(file) {
  const validation = validateDocumentFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  if (validation.docType === 'txt') {
    const rawText = await file.text();
    const cleaned = cleanExtractedText(rawText);
    if (!cleaned) {
      throw new Error('This text file appears to be empty.');
    }

    // Approximate pages (~2500 chars/page) for large TXT files so citations remain meaningful.
    const approxPageSize = 2500;
    const pages = [];
    for (let i = 0; i < cleaned.length; i += approxPageSize) {
      pages.push({
        pageNumber: pages.length + 1,
        text: cleaned.slice(i, i + approxPageSize),
      });
    }

    return {
      type: 'txt',
      pageCount: pages.length,
      pages,
      extractedText: cleaned,
      isScannedOrEmpty: false,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pages = [];
  let totalChars = 0;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = cleanExtractedText(
      textContent.items.map((item) => item.str || '').join(' ')
    );
    totalChars += pageText.length;
    pages.push({
      pageNumber: pageNum,
      text: pageText,
    });
  }

  const extractedText = pages
    .map((p) => (p.text ? `[Page ${p.pageNumber}]\n${p.text}` : ''))
    .filter(Boolean)
    .join('\n\n');

  // Detect scanned image-only PDFs or empty PDFs cleanly (OCR is out of scope for MVP).
  const isScannedOrEmpty = pdf.numPages > 0 && totalChars < 30;
  if (isScannedOrEmpty) {
    throw new Error(
      'No selectable text could be extracted from this PDF. It appears to be a scanned or image-only PDF (OCR is not enabled in the MVP). Please upload a text-based PDF or TXT file.'
    );
  }

  return {
    type: 'pdf',
    pageCount: pdf.numPages,
    pages,
    extractedText,
    isScannedOrEmpty: false,
  };
}
