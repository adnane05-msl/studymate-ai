/**
 * Cleans extracted text while preserving paragraph breaks.
 */
export function cleanExtractedText(text = '') {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Splits extracted document pages into context-friendly chunks with page metadata.
 * Chunk size is tuned for local Gemini Nano context windows (~1400 chars per chunk).
 */
export function chunkDocumentPages(
  pages,
  { maxChunkChars = 1400, overlapChars = 150 } = {}
) {
  const chunks = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const pageNumber = page.pageNumber ?? 1;
    const text = cleanExtractedText(page.text || '');
    if (!text) continue;

    if (text.length <= maxChunkChars) {
      chunks.push({
        chunkIndex: chunkIndex++,
        pageNumber,
        content: text,
      });
      continue;
    }

    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + maxChunkChars, text.length);

      // Prefer splitting near a sentence or newline boundary when possible.
      if (end < text.length) {
        const slice = text.slice(start, end);
        const lastBoundary = Math.max(
          slice.lastIndexOf('\n\n'),
          slice.lastIndexOf('. '),
          slice.lastIndexOf('\n')
        );
        if (lastBoundary > maxChunkChars * 0.55) {
          end = start + lastBoundary + 1;
        }
      }

      const content = text.slice(start, end).trim();
      if (content) {
        chunks.push({
          chunkIndex: chunkIndex++,
          pageNumber,
          content,
        });
      }

      if (end >= text.length) break;
      start = Math.max(end - overlapChars, start + 1);
    }
  }

  return chunks;
}
