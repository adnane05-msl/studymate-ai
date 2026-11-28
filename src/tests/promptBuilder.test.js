import { describe, expect, it } from 'vitest';
import { buildSummaryPrompt } from '../utils/promptBuilder.js';

const sourceContext = 'La photosynthèse transforme la lumière en énergie chimique.';

function buildPrompt(length) {
  return buildSummaryPrompt({
    documentName: 'Biologie',
    contextText: sourceContext,
    length,
  });
}

describe('buildSummaryPrompt', () => {
  it('keeps short summaries concise and distinct from sectioned summaries', () => {
    const prompt = buildPrompt('short');

    expect(prompt).toContain('exactly 5 concise bullets');
    expect(prompt).toContain(sourceContext);
    expect(prompt).not.toContain('Overview, Key concepts');
  });

  it('sets clearly different scopes for medium and detailed summaries', () => {
    const mediumPrompt = buildPrompt('medium');
    const detailedPrompt = buildPrompt('detailed');

    expect(mediumPrompt).toContain('200-350 words');
    expect(mediumPrompt).toContain('Overview, Key concepts');
    expect(detailedPrompt).toContain('500-800 words');
    expect(detailedPrompt).toContain('every major section');
    expect(new Set([buildPrompt('short'), mediumPrompt, detailedPrompt]).size).toBe(3);
    expect(mediumPrompt).toContain(sourceContext);
    expect(detailedPrompt).toContain(sourceContext);
  });
});
