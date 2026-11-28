import { describe, it, expect } from 'vitest';
import {
  parseAndValidateQuizJson,
  validateDocumentFile,
} from '../utils/validators.js';

describe('parseAndValidateQuizJson', () => {
  it('parses valid raw JSON quiz payload', () => {
    const raw = JSON.stringify({
      title: 'Discrete Random Variables Quiz',
      questions: [
        {
          id: 1,
          question: 'What is the sum of probabilities in a PMF?',
          options: ['0', '0.5', '1', 'Infinity'],
          correctAnswer: 2,
          explanation: 'By axiom, probabilities over all outcomes sum to 1.',
        },
      ],
    });

    const result = parseAndValidateQuizJson(raw);
    expect(result.success).toBe(true);
    expect(result.data.title).toBe('Discrete Random Variables Quiz');
    expect(result.data.questions).toHaveLength(1);
    expect(result.data.questions[0].correctAnswer).toBe(2);
  });

  it('extracts JSON wrapped inside markdown code fences', () => {
    const raw = `Here is your quiz:\n\`\`\`json
{
  "title": "Probability Basics",
  "questions": [
    {
      "question": "Expected value of a fair die?",
      "options": ["3", "3.5", "4", "6"],
      "correctAnswer": 1,
      "explanation": "(1+2+3+4+5+6)/6 = 3.5"
    }
  ]
}
\`\`\``;

    const result = parseAndValidateQuizJson(raw);
    expect(result.success).toBe(true);
    expect(result.data.questions[0].id).toBe(1);
  });

  it('rejects malformed or incomplete quiz structures', () => {
    const badOptions = JSON.stringify({
      title: 'Broken Quiz',
      questions: [
        {
          id: 1,
          question: 'Only two options?',
          options: ['Yes', 'No'],
          correctAnswer: 0,
          explanation: 'Missing options C and D.',
        },
      ],
    });

    const result = parseAndValidateQuizJson(badOptions);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Quiz validation failed');
  });

  it('rejects non-JSON text cleanly', () => {
    const result = parseAndValidateQuizJson('Sorry, I cannot generate JSON.');
    expect(result.success).toBe(false);
  });
});

describe('validateDocumentFile', () => {
  it('accepts valid PDF and TXT files', () => {
    expect(
      validateDocumentFile({ name: 'lecture1.pdf', type: 'application/pdf', size: 1024 })
    ).toEqual({ valid: true, error: null, docType: 'pdf' });

    expect(
      validateDocumentFile({ name: 'notes.txt', type: 'text/plain', size: 512 })
    ).toEqual({ valid: true, error: null, docType: 'txt' });
  });

  it('rejects unsupported file extensions and empty files', () => {
    expect(
      validateDocumentFile({ name: 'slides.pptx', type: 'application/vnd.ms-powerpoint', size: 2048 }).valid
    ).toBe(false);

    expect(
      validateDocumentFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }).valid
    ).toBe(false);
  });
});
