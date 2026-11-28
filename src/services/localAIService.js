import { getGenerativeModel, InferenceMode, InferenceSource } from 'firebase/ai';
import { ai } from './firebase.js';
import { LOCAL_AI_SYSTEM_PROMPT } from '../utils/promptBuilder.js';

const LOCAL_MODEL_EXPECTATIONS = {
  expectedInputs: [{ type: 'text', languages: ['en', 'fr'] }],
  expectedOutputs: [{ type: 'text', languages: ['en', 'fr'] }],
};

function throwIfAborted(signal) {
  if (signal?.aborted) {
    const error = new Error('Generation was cancelled.');
    error.name = 'AbortError';
    throw error;
  }
}

/**
 * Inspects real Chrome Built-in AI (Prompt API / Gemini Nano) availability.
 * Never fakes availability: reports the exact status returned by the browser.
 */
export async function checkLocalModelAvailability() {
  if (typeof window === 'undefined') {
    return {
      status: 'unavailable',
      ready: false,
      downloadable: false,
      reason: 'Browser environment required for on-device AI.',
      apiPresent: false,
    };
  }

  const languageModel = window.LanguageModel;
  if (!languageModel || typeof languageModel.availability !== 'function') {
    return {
      status: 'unavailable',
      ready: false,
      downloadable: false,
      reason:
        'Chrome Prompt API (window.LanguageModel) is not exposed in this browser. Requires a supported desktop Chrome version and hardware.',
      apiPresent: false,
    };
  }

  try {
    const availability = await languageModel.availability(LOCAL_MODEL_EXPECTATIONS);

    if (availability === 'available' || availability === 'readily') {
      return {
        status: 'available',
        ready: true,
        downloadable: false,
        reason: 'Gemini Nano on-device model is downloaded and ready.',
        apiPresent: true,
      };
    }

    if (availability === 'downloadable' || availability === 'after-download') {
      return {
        status: 'downloadable',
        ready: false,
        downloadable: true,
        reason:
          'Gemini Nano is supported on this device and ready to download (click "Initialize Local AI").',
        apiPresent: true,
      };
    }

    if (availability === 'downloading') {
      return {
        status: 'downloading',
        ready: false,
        downloadable: false,
        reason: 'Gemini Nano model is currently downloading in Chrome.',
        apiPresent: true,
      };
    }

    return {
      status: 'unavailable',
      ready: false,
      downloadable: false,
      reason:
        'Chrome reported Gemini Nano as unavailable (device hardware requirements: >4 GB GPU VRAM or ≥16 GB RAM with 4+ CPU cores, and ≥22 GB free disk space).',
      apiPresent: true,
    };
  } catch (err) {
    return {
      status: 'unavailable',
      ready: false,
      downloadable: false,
      reason: `Failed to inspect local model availability: ${err instanceof Error ? err.message : String(err)}`,
      apiPresent: true,
    };
  }
}

/**
 * Triggers on-device model initialization/download via Firebase AI Logic.
 * MUST be invoked directly from a user click/gesture.
 */
export async function initializeLocalModel(onDownloadProgress) {
  const status = await checkLocalModelAvailability();
  if (!status.apiPresent || status.status === 'unavailable') {
    throw new Error(status.reason);
  }

  if (ai) {
    const model = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          ...LOCAL_MODEL_EXPECTATIONS,
        },
      },
    });
    await model.initializeDeviceModel(onDownloadProgress);
  } else if (window.LanguageModel?.create) {
    const session = await window.LanguageModel.create({
      ...LOCAL_MODEL_EXPECTATIONS,
      monitor(m) {
        if (onDownloadProgress) {
          m.addEventListener('downloadprogress', (e) => onDownloadProgress(e.loaded));
        }
      },
    });
    session.destroy?.();
  }

  return checkLocalModelAvailability();
}

/**
 * Runs strictly on-device inference via Firebase AI Logic (InferenceMode.ONLY_ON_DEVICE).
 * Never performs silent Cloud fallback.
 */
export async function generateLocalResponse({
  prompt,
  systemPrompt = LOCAL_AI_SYSTEM_PROMPT,
  responseConstraint = null,
  signal = undefined,
  onText = undefined,
  onTiming = undefined,
}) {
  const totalStartedAt = performance.now();
  throwIfAborted(signal);

  const availabilityStartedAt = performance.now();
  const availability = await checkLocalModelAvailability();
  const availabilityMs = Math.round(performance.now() - availabilityStartedAt);
  onTiming?.({ availabilityMs });

  throwIfAborted(signal);
  if (!availability.ready) {
    const err = new Error(availability.reason);
    err.code =
      availability.status === 'downloadable'
        ? 'LOCAL_MODEL_NOT_DOWNLOADED'
        : 'LOCAL_MODEL_UNAVAILABLE';
    throw err;
  }

  if (!ai) {
    throw new Error(
      'Firebase AI Logic is not initialized yet. Configure .env.local to use the Firebase Hybrid Inference SDK.'
    );
  }

  const modelPreparationStartedAt = performance.now();

  const onDeviceParams = {
    createOptions: {
      ...LOCAL_MODEL_EXPECTATIONS,
      initialPrompts: [
        {
          role: 'system',
          content: [{ type: 'text', value: systemPrompt }],
        },
      ],
      ...(signal ? { signal } : {}),
    },
  };

  if (responseConstraint) {
    onDeviceParams.promptOptions = { responseConstraint };
  }

  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams,
  });

  const modelPreparationMs = Math.round(performance.now() - modelPreparationStartedAt);
  onTiming?.({ modelPreparationMs });

  throwIfAborted(signal);
  const modelRequestStartedAt = performance.now();
  const result = await model.generateContentStream(
    prompt,
    signal ? { signal } : undefined
  );
  // Firebase resolves this call after its stream reader has received the first chunk.
  const modelInitializationMs = Math.round(
    performance.now() - modelRequestStartedAt
  );
  onTiming?.({ modelInitializationMs });

  const generationStartedAt = performance.now();
  let timeToFirstTokenMs = null;
  for await (const chunk of result.stream) {
    const textChunk = chunk.text();
    if (textChunk) {
      if (timeToFirstTokenMs === null) {
        timeToFirstTokenMs = Math.round(performance.now() - modelRequestStartedAt);
      }
      onText?.(textChunk);
      onTiming?.({
        timeToFirstTokenMs,
        generationMs: Math.round(performance.now() - generationStartedAt),
      });
    }
  }

  throwIfAborted(signal);
  const response = await result.response;
  const text = response.text();
  const generationMs = Math.round(performance.now() - generationStartedAt);
  const durationMs = Math.round(performance.now() - totalStartedAt);

  // Verify the SDK's actual reported inferenceSource.
  const source = response.inferenceSource || InferenceSource.ON_DEVICE;
  if (source !== InferenceSource.ON_DEVICE) {
    throw new Error(
      `Expected on-device inference, but SDK reported "${source}". Aborted to preserve local-only guarantee.`
    );
  }

  const timings = {
    availabilityMs,
    modelPreparationMs,
    modelInitializationMs,
    timeToFirstTokenMs,
    generationMs,
    totalMs: durationMs,
  };
  onTiming?.(timings);

  return {
    text,
    actualMode: 'local',
    inferenceSource: source,
    modelName: 'Gemini Nano (On-Device)',
    durationMs,
    timings,
  };
}
