import { extractDocumentContent } from '../utils/pdfExtractor.js';
import { chunkDocumentPages } from '../utils/textChunker.js';
import { searchRelevantChunks } from '../utils/documentSearch.js';
import { storageService } from './storageService.js';

/**
 * Imports a PDF or TXT file locally, extracts text, chunks it with page numbers,
 * and persists everything in IndexedDB via Dexie.
 */
export async function importLocalDocument({ file, userId, subject = 'General' }) {
  const extracted = await extractDocumentContent(file);
  const chunks = chunkDocumentPages(extracted.pages);

  const documentRecord = {
    userId,
    name: file.name,
    type: extracted.type,
    size: file.size,
    subject: subject.trim() || 'General',
    pageCount: extracted.pageCount,
    extractedText: extracted.extractedText,
    chunkCount: chunks.length,
    createdAt: new Date().toISOString(),
  };

  const documentId = await storageService.addDocument(documentRecord, chunks);

  await storageService.logActivity({
    userId,
    type: 'document_upload',
    title: `Uploaded ${file.name}`,
    details: `${extracted.pageCount} page(s), ${chunks.length} chunk(s) stored locally`,
  });

  return {
    id: documentId,
    ...documentRecord,
  };
}

/**
 * Retrieves top relevant chunks across one or more locally stored documents.
 */
export async function findRelevantDocumentChunks({
  query,
  documentIds = [],
  topK = 5,
}) {
  if (!documentIds.length) {
    return { matches: [], topScore: 0, hasStrongMatch: false, queryTokens: [] };
  }

  const [docs, chunks] = await Promise.all([
    Promise.all(documentIds.map((id) => storageService.getDocumentById(id))),
    storageService.getChunksForDocuments(documentIds),
  ]);

  const docMap = new Map(docs.filter(Boolean).map((d) => [d.id, d.name]));
  const enrichedChunks = chunks.map((chunk) => ({
    ...chunk,
    documentName: docMap.get(chunk.documentId) || 'Document',
  }));

  return searchRelevantChunks(query, enrichedChunks, { topK });
}

/**
 * Builds a bounded document context string from the leading chunks of a document
 * for summary or quiz generation within local model context limits.
 */
export async function getDocumentStudyContext(documentId, maxChars = 7000) {
  const doc = await storageService.getDocumentById(documentId);
  if (!doc) {
    throw new Error('Document not found in local storage.');
  }

  const chunks = await storageService.getChunksForDocuments([documentId]);
  let context = '';
  const usedPages = new Set();

  for (const chunk of chunks) {
    const block = `[Page ${chunk.pageNumber}]\n${chunk.content}\n\n`;
    if (context.length + block.length > maxChars && context.length > 0) {
      break;
    }
    context += block;
    usedPages.add(chunk.pageNumber);
  }

  return {
    document: doc,
    contextText: context.trim() || doc.extractedText.slice(0, maxChars),
    coveredPages: [...usedPages].sort((a, b) => a - b),
  };
}
