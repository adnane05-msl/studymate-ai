import {
  buildCloudPrompt,
  buildLocalDocumentPrompt,
  CLOUD_AI_SYSTEM_PROMPT,
  LOCAL_AI_SYSTEM_PROMPT,
} from '../utils/promptBuilder.js';
import { normalizeForSearch } from '../utils/documentSearch.js';
import { findRelevantDocumentChunks } from './documentService.js';
import {
  checkLocalModelAvailability,
  generateLocalResponse,
} from './localAIService.js';
import {
  checkCloudModelAvailability,
  generateCloudResponse,
} from './cloudAIService.js';

export const INTENTS = {
  DOCUMENT_SUMMARY: 'DOCUMENT_SUMMARY',
  DOCUMENT_QUESTION: 'DOCUMENT_QUESTION',
  DOCUMENT_EXPLANATION: 'DOCUMENT_EXPLANATION',
  DOCUMENT_QUIZ: 'DOCUMENT_QUIZ',
  DOCUMENT_FLASHCARDS: 'DOCUMENT_FLASHCARDS',
  NEW_TOPIC: 'NEW_TOPIC',
  EXTERNAL_KNOWLEDGE: 'EXTERNAL_KNOWLEDGE',
  ADVANCED_EXERCISE: 'ADVANCED_EXERCISE',
  EXAM_SOLVING: 'EXAM_SOLVING',
};

const KEYWORDS = {
  quiz: ['quiz', 'qcm', 'mcq', 'multiple choice', 'test me', 'questions'],
  flashcards: ['flashcard', 'flashcards', 'carte memoire', 'cartes memoire'],
  summary: ['summarize', 'summary', 'resume', 'resumer', 'synthese', 'fiche', 'key points', 'notions'],
  exam: ['exam', 'examen', 'annale', 'past paper', 'past exam', 'devoir', 'controle'],
  exercise: ['solve', 'resous', 'resoudre', 'exercise', 'exercice', 'problem', 'probleme', 'proof', 'demonstration', 'demontre'],
  newTopic: [
    'new topic',
    'new chapter',
    'nouveau chapitre',
    'not in my document',
    'pas dans mon document',
    'missing chapter',
    'chapitre manquant',
    'je ne possede pas',
    "don't have this chapter",
    'beyond the document',
    'explore',
    'approfondir',
  ],
};

function matchesAny(text, terms) {
  return terms.some((term) => text.includes(term));
}

/**
 * Deterministic rule-based intent classification (no extra classifier model needed).
 */
export function classifyIntent({ prompt = '', actionHint = null, hasAttachedDocuments = false }) {
  if (actionHint && INTENTS[actionHint]) {
    return actionHint;
  }

  const lower = normalizeForSearch(prompt);

  if (matchesAny(lower, KEYWORDS.exam)) return INTENTS.EXAM_SOLVING;
  if (matchesAny(lower, KEYWORDS.quiz) && hasAttachedDocuments) return INTENTS.DOCUMENT_QUIZ;
  if (matchesAny(lower, KEYWORDS.flashcards) && hasAttachedDocuments) return INTENTS.DOCUMENT_FLASHCARDS;
  if (matchesAny(lower, KEYWORDS.summary) && hasAttachedDocuments) return INTENTS.DOCUMENT_SUMMARY;
  if (matchesAny(lower, KEYWORDS.newTopic)) return INTENTS.NEW_TOPIC;
  if (matchesAny(lower, KEYWORDS.exercise)) {
    return hasAttachedDocuments ? INTENTS.DOCUMENT_EXPLANATION : INTENTS.ADVANCED_EXERCISE;
  }

  if (hasAttachedDocuments) {
    if (lower.includes('explain') || lower.includes('explique')) {
      return INTENTS.DOCUMENT_EXPLANATION;
    }
    return INTENTS.DOCUMENT_QUESTION;
  }

  return INTENTS.EXTERNAL_KNOWLEDGE;
}

const LOCAL_FIRST_INTENTS = new Set([
  INTENTS.DOCUMENT_SUMMARY,
  INTENTS.DOCUMENT_QUESTION,
  INTENTS.DOCUMENT_EXPLANATION,
  INTENTS.DOCUMENT_QUIZ,
  INTENTS.DOCUMENT_FLASHCARDS,
]);

/**
 * Pure routing decision function (testable without network or browser globals).
 * Decides between 'local' and 'cloud', verifies privacy consent, and explains why.
 */
export function computeRoutingDecision({
  requestedMode = 'auto',
  prompt = '',
  actionHint = null,
  attachedDocumentIds = [],
  searchResult = { matches: [], topScore: 0, hasStrongMatch: false },
  localAvailability = { ready: false, status: 'unavailable', reason: '' },
  cloudAvailability = { ready: false, status: 'offline', reason: '' },
  cloudConsentGranted = false,
}) {
  const hasAttachedDocuments = attachedDocumentIds.length > 0;
  const intent = classifyIntent({ prompt, actionHint, hasAttachedDocuments });
  const relevantChunks = searchResult?.matches || [];
  const hasRelevantContext = relevantChunks.length > 0 && Boolean(searchResult?.hasStrongMatch);

  const modelAvailability = {
    local: localAvailability,
    cloud: cloudAvailability,
  };

  // Explicit LOCAL mode: never perform a silent Cloud fallback.
  if (requestedMode === 'local') {
    if (!hasAttachedDocuments) {
      return {
        requestedMode,
        selectedMode: 'local',
        canExecute: false,
        intent,
        routingReason: 'Local mode requires at least one attached course document.',
        relevantChunks: [],
        requiresCloudConsent: false,
        canOfferCloudFallback: cloudAvailability.ready,
        modelAvailability,
        errorCode: 'NO_DOCUMENT_FOR_LOCAL',
      };
    }

    if (!localAvailability.ready) {
      return {
        requestedMode,
        selectedMode: 'local',
        canExecute: false,
        intent,
        routingReason: `Local AI unavailable — ${localAvailability.reason || 'On-device model not ready.'}`,
        relevantChunks,
        requiresCloudConsent: false,
        canOfferCloudFallback: cloudAvailability.ready,
        modelAvailability,
        errorCode:
          localAvailability.status === 'downloadable'
            ? 'LOCAL_MODEL_NOT_DOWNLOADED'
            : 'LOCAL_MODEL_UNAVAILABLE',
      };
    }

    return {
      requestedMode,
      selectedMode: 'local',
      canExecute: true,
      intent,
      routingReason: 'Local AI — Strictly using your selected local document.',
      relevantChunks,
      requiresCloudConsent: false,
      canOfferCloudFallback: false,
      modelAvailability,
      errorCode: null,
    };
  }

  // Explicit CLOUD mode: ask consent if private documents are attached.
  if (requestedMode === 'cloud') {
    if (!cloudAvailability.ready) {
      return {
        requestedMode,
        selectedMode: 'cloud',
        canExecute: false,
        intent,
        routingReason: cloudAvailability.reason || 'Cloud AI is unavailable.',
        relevantChunks,
        requiresCloudConsent: false,
        canOfferCloudFallback: false,
        modelAvailability,
        errorCode: cloudAvailability.status === 'offline' ? 'OFFLINE' : 'CLOUD_UNAVAILABLE',
      };
    }

    const needsConsent = hasAttachedDocuments && !cloudConsentGranted;
    return {
      requestedMode,
      selectedMode: 'cloud',
      canExecute: !needsConsent,
      intent,
      routingReason: hasAttachedDocuments
        ? 'Cloud AI — Selected manually with attached document context.'
        : 'Cloud AI — Selected manually.',
      relevantChunks,
      requiresCloudConsent: needsConsent,
      canOfferCloudFallback: false,
      modelAvailability,
      errorCode: needsConsent ? 'CLOUD_CONSENT_REQUIRED' : null,
    };
  }

  // AUTO mode: decide by intent + document coverage + model availability + privacy consent.
  const prefersLocal =
    LOCAL_FIRST_INTENTS.has(intent) &&
    hasAttachedDocuments &&
    (intent === INTENTS.DOCUMENT_SUMMARY ||
      intent === INTENTS.DOCUMENT_QUIZ ||
      intent === INTENTS.DOCUMENT_FLASHCARDS ||
      hasRelevantContext);

  if (prefersLocal) {
    if (localAvailability.ready) {
      return {
        requestedMode,
        selectedMode: 'local',
        canExecute: true,
        intent,
        routingReason: 'Local AI — Based on your document.',
        relevantChunks,
        requiresCloudConsent: false,
        canOfferCloudFallback: false,
        modelAvailability,
        errorCode: null,
      };
    }

    // Local AI is unavailable: NEVER silently send private docs to Cloud; ask user consent.
    return {
      requestedMode,
      selectedMode: 'cloud',
      canExecute: cloudAvailability.ready && cloudConsentGranted,
      intent,
      routingReason: cloudAvailability.ready
        ? 'Local AI unavailable — Cloud processing requires your permission.'
        : `Local AI unavailable (${localAvailability.reason}) and Cloud AI is ${cloudAvailability.status}.`,
      relevantChunks,
      requiresCloudConsent: cloudAvailability.ready && !cloudConsentGranted,
      canOfferCloudFallback: cloudAvailability.ready,
      modelAvailability,
      errorCode: !cloudAvailability.ready
        ? 'NO_MODEL_AVAILABLE'
        : cloudConsentGranted
          ? null
          : 'CLOUD_CONSENT_REQUIRED',
    };
  }

  // Cloud-oriented intent (new topic, missing chapter, exam solving, external knowledge, or insufficient doc coverage).
  if (!cloudAvailability.ready) {
    return {
      requestedMode,
      selectedMode: 'cloud',
      canExecute: false,
      intent,
      routingReason:
        hasAttachedDocuments && !hasRelevantContext
          ? 'This topic is not sufficiently covered in your documents, and Cloud AI is currently unavailable.'
          : cloudAvailability.reason || 'Cloud AI is unavailable.',
      relevantChunks,
      requiresCloudConsent: false,
      canOfferCloudFallback: false,
      modelAvailability,
      errorCode: cloudAvailability.status === 'offline' ? 'OFFLINE' : 'CLOUD_UNAVAILABLE',
    };
  }

  const reason =
    intent === INTENTS.EXAM_SOLVING || intent === INTENTS.ADVANCED_EXERCISE
      ? 'Cloud AI — Advanced reasoning required.'
      : hasAttachedDocuments && !hasRelevantContext
        ? 'Cloud AI — This topic is not covered in your documents.'
        : 'Cloud AI — Exploring external knowledge beyond local documents.';

  // Only require consent if we would transmit excerpts from attached documents.
  const wouldSendDocumentExcerpts =
    hasAttachedDocuments &&
    (intent === INTENTS.EXAM_SOLVING ||
      intent === INTENTS.ADVANCED_EXERCISE ||
      relevantChunks.length > 0);
  const needsConsent = wouldSendDocumentExcerpts && !cloudConsentGranted;

  return {
    requestedMode,
    selectedMode: 'cloud',
    canExecute: !needsConsent,
    intent,
    routingReason: reason,
    relevantChunks: wouldSendDocumentExcerpts ? relevantChunks : [],
    requiresCloudConsent: needsConsent,
    canOfferCloudFallback: false,
    modelAvailability,
    errorCode: needsConsent ? 'CLOUD_CONSENT_REQUIRED' : null,
  };
}

/**
 * Evaluates routing for an assistant request using live document search and live model status.
 */
export async function planHybridRoute({
  requestedMode = 'auto',
  prompt,
  actionHint = null,
  attachedDocuments = [],
  cloudConsentGranted = false,
}) {
  const attachedDocumentIds = attachedDocuments.map((d) => d.id);

  const [localAvailability, searchResult] = await Promise.all([
    checkLocalModelAvailability(),
    attachedDocumentIds.length > 0
      ? findRelevantDocumentChunks({ query: prompt, documentIds: attachedDocumentIds, topK: 5 })
      : Promise.resolve({ matches: [], topScore: 0, hasStrongMatch: false, queryTokens: [] }),
  ]);

  const cloudAvailability = checkCloudModelAvailability();

  return computeRoutingDecision({
    requestedMode,
    prompt,
    actionHint,
    attachedDocumentIds,
    searchResult,
    localAvailability,
    cloudAvailability,
    cloudConsentGranted,
  });
}

/**
 * Executes an approved routing plan against the real Local or Cloud Firebase AI Logic service.
 */
export async function executeRoutedGeneration({
  decision,
  prompt,
  attachedDocuments = [],
  responseLanguage = 'auto',
  detailLevel = 'medium',
  shareDocumentExcerpts = false,
  signal = undefined,
  onRetry = undefined,
}) {
  if (!decision.canExecute) {
    const err = new Error(decision.routingReason);
    err.code = decision.errorCode || 'ROUTING_BLOCKED';
    err.decision = decision;
    throw err;
  }

  const documentNames = attachedDocuments.map((d) => d.name);

  if (decision.selectedMode === 'local') {
    const localPrompt = buildLocalDocumentPrompt({
      userPrompt: prompt,
      relevantChunks: decision.relevantChunks,
      documentNames,
    });

    const response = await generateLocalResponse({
      prompt: localPrompt,
      systemPrompt: LOCAL_AI_SYSTEM_PROMPT,
      signal,
    });

    return {
      ...response,
      requestedMode: decision.requestedMode,
      selectedMode: decision.selectedMode,
      intent: decision.intent,
      routingReason: decision.routingReason,
      sources: decision.relevantChunks.map((c) => ({
        documentId: c.documentId,
        documentName: c.documentName,
        pageNumber: c.pageNumber,
        score: c.score,
      })),
    };
  }

  const consentedChunks = shareDocumentExcerpts ? decision.relevantChunks : [];
  const cloudPrompt = buildCloudPrompt({
    userPrompt: prompt,
    consentedChunks,
    responseLanguage,
    detailLevel,
  });

  const response = await generateCloudResponse({
    prompt: cloudPrompt,
    systemPrompt: CLOUD_AI_SYSTEM_PROMPT,
    signal,
    onRetry,
  });

  return {
    ...response,
    requestedMode: decision.requestedMode,
    selectedMode: decision.selectedMode,
    intent: decision.intent,
    routingReason: decision.routingReason,
    sources: consentedChunks.map((c) => ({
      documentId: c.documentId,
      documentName: c.documentName,
      pageNumber: c.pageNumber,
      score: c.score,
    })),
  };
}
