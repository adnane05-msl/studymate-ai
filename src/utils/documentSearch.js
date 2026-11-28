const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'and', 'or', 'a', 'an', 'of', 'to', 'in', 'for', 'with',
  'by', 'from', 'as', 'this', 'that', 'it', 'be', 'are', 'was', 'were', 'what', 'how', 'why',
  'can', 'you', 'me', 'my', 'about', 'into', 'explain', 'define', 'summarize', 'summary',
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'd', 'et', 'ou', 'est', 'sont', 'dans',
  'pour', 'avec', 'sur', 'par', 'que', 'qui', 'quoi', 'comment', 'pourquoi', 'peux', 'tu',
  'moi', 'mon', 'ma', 'mes', 'ce', 'cette', 'ces', 'se', 'en', 'au', 'aux', 'il', 'elle',
  'resume', 'resumer', 'explique', 'expliquer', 'donne', 'genere', 'faire', 'cours', 'document',
]);

/**
 * Normalizes text by lowercasing and removing diacritics for accent-insensitive search.
 */
export function normalizeForSearch(text = '') {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Tokenizes text into meaningful keywords, filtering stopwords and 1-char noise.
 */
export function tokenizeQuery(text = '') {
  const normalized = normalizeForSearch(text);
  const rawTokens = normalized.match(/[a-z0-9]{2,}/g) || [];
  return [...new Set(rawTokens.filter((token) => !STOP_WORDS.has(token)))];
}

/**
 * Searches document chunks using keyword overlap, frequency, and phrase matching.
 * Note: A relevance score is a heuristic signal only, never absolute proof of coverage.
 */
export function searchRelevantChunks(
  query,
  chunks = [],
  { topK = 5, strongMatchThreshold = 0.25 } = {}
) {
  if (!chunks.length) {
    return {
      matches: [],
      topScore: 0,
      hasStrongMatch: false,
      queryTokens: [],
    };
  }

  const queryTokens = tokenizeQuery(query);
  const normalizedQuery = normalizeForSearch(query).trim();

  // If the user asked a generic action without specific topic keywords (e.g. "Summarize"),
  // return the leading chunks in reading order.
  if (queryTokens.length === 0) {
    const leading = chunks.slice(0, topK).map((chunk) => ({
      ...chunk,
      score: 0.5,
      matchedTokens: [],
    }));
    return {
      matches: leading,
      topScore: 0.5,
      hasStrongMatch: true,
      queryTokens: [],
    };
  }

  const scored = chunks
    .map((chunk) => {
      const normalizedContent = normalizeForSearch(chunk.content || '');
      let matchedCount = 0;
      let totalHits = 0;
      const matchedTokens = [];

      for (const token of queryTokens) {
        if (normalizedContent.includes(token)) {
          matchedCount += 1;
          matchedTokens.push(token);
          // Count up to 4 occurrences per token to avoid long-chunk bias.
          const occurrences = Math.min(
            normalizedContent.split(token).length - 1,
            4
          );
          totalHits += occurrences;
        }
      }

      if (matchedCount === 0) {
        return null;
      }

      const coverageRatio = matchedCount / queryTokens.length;
      const frequencyBonus = Math.min(totalHits / (queryTokens.length * 4), 0.35);
      const phraseBonus =
        normalizedQuery.length > 6 && normalizedContent.includes(normalizedQuery)
          ? 0.25
          : 0;

      const score = Number(
        Math.min(coverageRatio * 0.75 + frequencyBonus + phraseBonus, 1).toFixed(3)
      );

      return {
        ...chunk,
        score,
        matchedTokens,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

  const matches = scored.slice(0, topK);
  const topScore = matches.length > 0 ? matches[0].score : 0;

  return {
    matches,
    topScore,
    hasStrongMatch: topScore >= strongMatchThreshold,
    queryTokens,
  };
}
