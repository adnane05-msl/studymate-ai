import { describe, it, expect } from 'vitest';
import {
  classifyIntent,
  computeRoutingDecision,
  INTENTS,
} from '../services/hybridRouter.js';

const READY_LOCAL = { ready: true, status: 'available', reason: 'Ready' };
const UNAVAILABLE_LOCAL = {
  ready: false,
  status: 'unavailable',
  reason: 'Hardware requirements not met',
};
const READY_CLOUD = { ready: true, status: 'available', reason: 'Ready' };
const OFFLINE_CLOUD = { ready: false, status: 'offline', reason: 'Offline' };

describe('classifyIntent', () => {
  it('classifies document summary, quiz, and exam intents accurately', () => {
    expect(
      classifyIntent({
        prompt: 'Résume-moi ce chapitre',
        hasAttachedDocuments: true,
      })
    ).toBe(INTENTS.DOCUMENT_SUMMARY);

    expect(
      classifyIntent({
        prompt: 'Génère-moi un QCM à partir de ce document',
        hasAttachedDocuments: true,
      })
    ).toBe(INTENTS.DOCUMENT_QUIZ);

    expect(
      classifyIntent({
        prompt: 'Résous cet ancien examen de probabilités',
        hasAttachedDocuments: true,
      })
    ).toBe(INTENTS.EXAM_SOLVING);

    expect(
      classifyIntent({
        prompt: 'Explique-moi les variables aléatoires continues, car je ne possède pas ce chapitre',
        hasAttachedDocuments: true,
      })
    ).toBe(INTENTS.NEW_TOPIC);
  });
});

describe('computeRoutingDecision', () => {
  it('routes document summary to local AI when local model is ready', () => {
    const decision = computeRoutingDecision({
      requestedMode: 'auto',
      prompt: 'Summarize this chapter',
      attachedDocumentIds: [1],
      searchResult: { matches: [{ documentId: 1, pageNumber: 1, content: 'PMF...' }], topScore: 0.6, hasStrongMatch: true },
      localAvailability: READY_LOCAL,
      cloudAvailability: READY_CLOUD,
    });

    expect(decision.selectedMode).toBe('local');
    expect(decision.canExecute).toBe(true);
    expect(decision.requiresCloudConsent).toBe(false);
  });

  it('never silently falls back to Cloud in Local mode when local model is unavailable', () => {
    const decision = computeRoutingDecision({
      requestedMode: 'local',
      prompt: 'Summarize this document',
      attachedDocumentIds: [1],
      searchResult: { matches: [{ documentId: 1, pageNumber: 1, content: 'PMF...' }], topScore: 0.6, hasStrongMatch: true },
      localAvailability: UNAVAILABLE_LOCAL,
      cloudAvailability: READY_CLOUD,
    });

    expect(decision.selectedMode).toBe('local');
    expect(decision.canExecute).toBe(false);
    expect(decision.canOfferCloudFallback).toBe(true);
    expect(decision.errorCode).toBe('LOCAL_MODEL_UNAVAILABLE');
  });

  it('requires explicit Cloud consent before sending private document content in Auto mode when Local AI is unavailable', () => {
    const decision = computeRoutingDecision({
      requestedMode: 'auto',
      prompt: 'Summarize this document',
      attachedDocumentIds: [1],
      searchResult: { matches: [{ documentId: 1, pageNumber: 1, content: 'PMF...' }], topScore: 0.6, hasStrongMatch: true },
      localAvailability: UNAVAILABLE_LOCAL,
      cloudAvailability: READY_CLOUD,
      cloudConsentGranted: false,
    });

    expect(decision.selectedMode).toBe('cloud');
    expect(decision.canExecute).toBe(false);
    expect(decision.requiresCloudConsent).toBe(true);
  });

  it('routes missing chapter questions to Cloud without blocking when no private excerpts match', () => {
    const decision = computeRoutingDecision({
      requestedMode: 'auto',
      prompt: 'Explain continuous random variables, I do not have this chapter',
      attachedDocumentIds: [1],
      searchResult: { matches: [], topScore: 0, hasStrongMatch: false },
      localAvailability: READY_LOCAL,
      cloudAvailability: READY_CLOUD,
      cloudConsentGranted: false,
    });

    expect(decision.selectedMode).toBe('cloud');
    expect(decision.canExecute).toBe(true);
    expect(decision.requiresCloudConsent).toBe(false);
  });

  it('disables Cloud requests cleanly when offline while allowing Local AI', () => {
    const cloudDecision = computeRoutingDecision({
      requestedMode: 'auto',
      prompt: 'Explain continuous random variables',
      attachedDocumentIds: [],
      localAvailability: READY_LOCAL,
      cloudAvailability: OFFLINE_CLOUD,
    });
    expect(cloudDecision.canExecute).toBe(false);
    expect(cloudDecision.errorCode).toBe('OFFLINE');

    const localDecision = computeRoutingDecision({
      requestedMode: 'auto',
      prompt: 'Summarize this document',
      attachedDocumentIds: [1],
      searchResult: { matches: [{ documentId: 1, pageNumber: 1, content: 'Discrete...' }], topScore: 0.6, hasStrongMatch: true },
      localAvailability: READY_LOCAL,
      cloudAvailability: OFFLINE_CLOUD,
    });
    expect(localDecision.selectedMode).toBe('local');
    expect(localDecision.canExecute).toBe(true);
  });

  it('requires consent before sending an attached exam to Cloud AI', () => {
    const decision = computeRoutingDecision({
      requestedMode: 'auto',
      prompt: 'Solve this past exam',
      attachedDocumentIds: [2],
      searchResult: { matches: [{ documentId: 2, pageNumber: 1, content: 'Exercise 1...' }], topScore: 0.8, hasStrongMatch: true },
      localAvailability: READY_LOCAL,
      cloudAvailability: READY_CLOUD,
      cloudConsentGranted: false,
    });

    expect(decision.selectedMode).toBe('cloud');
    expect(decision.canExecute).toBe(false);
    expect(decision.requiresCloudConsent).toBe(true);
  });
});
