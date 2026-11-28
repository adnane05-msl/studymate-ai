import { z } from 'zod';

export const MAX_DOCUMENT_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const QuizQuestionSchema = z.object({
  id: z.number().int().positive(),
  question: z.string().trim().min(1),
  options: z.array(z.string().trim().min(1)).length(4),
  correctAnswer: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(1),
});

export const QuizSchema = z.object({
  title: z.string().trim().min(1),
  questions: z.array(QuizQuestionSchema).min(1),
});

/**
 * Extracts and validates a JSON quiz payload returned by a local or cloud model.
 */
export function parseAndValidateQuizJson(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return {
      success: false,
      data: null,
      error: 'Model returned an empty response instead of quiz JSON.',
    };
  }

  // Strip optional markdown code fences if the model wrapped the JSON.
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  // Locate the outermost JSON object if extra prose surrounds it.
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return {
      success: false,
      data: null,
      error: 'No valid JSON object found in the model output.',
    };
  }

  const jsonCandidate = cleaned.slice(firstBrace, lastBrace + 1);

  let parsed;
  try {
    parsed = JSON.parse(jsonCandidate);
  } catch (err) {
    return {
      success: false,
      data: null,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  // Normalize missing sequential ids if a model omitted numeric ids.
  if (parsed && Array.isArray(parsed.questions)) {
    parsed.questions = parsed.questions.map((q, idx) => ({
      ...q,
      id: typeof q?.id === 'number' ? q.id : idx + 1,
    }));
  }

  const result = QuizSchema.safeParse(parsed);
  if (!result.success) {
    const issueSummary = result.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('; ');
    return {
      success: false,
      data: null,
      error: `Quiz validation failed: ${issueSummary}`,
    };
  }

  return {
    success: true,
    data: result.data,
    error: null,
  };
}

/**
 * Validates an uploaded document file before local extraction.
 */
export function validateDocumentFile(file) {
  if (!file) {
    return { valid: false, error: 'No file selected.', docType: null };
  }

  const name = (file.name || '').toLowerCase();
  const isPdf = name.endsWith('.pdf') || file.type === 'application/pdf';
  const isTxt = name.endsWith('.txt') || file.type === 'text/plain';

  if (!isPdf && !isTxt) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload a PDF (.pdf) or Text (.txt) file.',
      docType: null,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: 'The selected file is empty.',
      docType: isPdf ? 'pdf' : 'txt',
    };
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File is too large (maximum 25 MB for browser processing).',
      docType: isPdf ? 'pdf' : 'txt',
    };
  }

  return {
    valid: true,
    error: null,
    docType: isPdf ? 'pdf' : 'txt',
  };
}
