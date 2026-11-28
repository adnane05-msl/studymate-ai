import { getGenerativeModel, InferenceMode, InferenceSource } from 'firebase/ai';
import { ai, defaultCloudModel, isFirebaseConfigured } from './firebase.js';
import { CLOUD_AI_SYSTEM_PROMPT } from '../utils/promptBuilder.js';

export const MAX_CLOUD_RETRIES = 3;
export const CLOUD_TEMPORARY_UNAVAILABLE_MESSAGE =
  'Le service Cloud AI est temporairement indisponible. Veuillez réessayer dans quelques instants.';
export const CLOUD_DAILY_QUOTA_EXCEEDED_MESSAGE =
  'Le quota quotidien de Cloud AI est atteint. Réessayez après son renouvellement ou utilisez l’IA locale.';
export const CLOUD_RATE_LIMITED_MESSAGE =
  'Cloud AI a atteint sa limite de requêtes pour le moment. Veuillez patienter avant de réessayer ou utiliser l’IA locale.';

export const CLOUD_MAX_REQUESTS_PER_MINUTE = 5;
export const CLOUD_MAX_REQUESTS_PER_DAY = 20;
const RETRYABLE_HTTP_STATUSES = new Set([500, 503]);
const BASE_RETRY_DELAY_MS = 1000;
const RATE_LIMIT_RETRIES = 1;
const REQUEST_WINDOW_MS = 60 * 1000;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const USAGE_STORAGE_KEY = 'studymate-cloud-ai-usage-v1';

let memoryUsage = { requestTimestamps: [], dailyBlockedUntil: 0 };
let cloudRequestQueue = Promise.resolve();
let hasWarnedAboutUsageStorage = false;

function getErrorLayers(error) {
  const layers = [];
  const pending = [error];
  const seen = new Set();

  while (pending.length) {
    const current = pending.shift();
    if (!current || (typeof current !== 'object' && typeof current !== 'function') || seen.has(current)) {
      continue;
    }

    seen.add(current);
    layers.push(current);
    pending.push(
      current.cause,
      current.customErrorData,
      current.customData,
      current.response,
      current.errorDetails,
      current.details
    );
  }

  return layers;
}

export function getCloudHttpStatus(error) {
  for (const layer of getErrorLayers(error)) {
    const status = Number(layer.status ?? layer.statusCode ?? layer.httpStatus);
    if (Number.isInteger(status) && status >= 100 && status <= 599) {
      return status;
    }
  }
  return null;
}

function getCloudHttpStatusText(error) {
  for (const layer of getErrorLayers(error)) {
    if (typeof layer.statusText === 'string' && layer.statusText.trim()) {
      return layer.statusText.trim().slice(0, 120);
    }
  }
  return null;
}

function collectErrorText(value, result = [], seen = new Set(), depth = 0) {
  if (depth > 5 || value == null || seen.has(value)) return result;
  if (typeof value === 'string') {
    result.push(value);
    return result;
  }
  if (typeof value !== 'object') return result;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item) => collectErrorText(item, result, seen, depth + 1));
    return result;
  }
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string') {
      result.push(`${key} ${item}`);
    } else {
      collectErrorText(item, result, seen, depth + 1);
    }
  }
  return result;
}

export function isDailyCloudQuotaError(error) {
  const errorText = getErrorLayers(error)
    .flatMap((layer) =>
      collectErrorText({
        message: layer.message,
        statusText: layer.statusText,
        code: layer.code,
        errorDetails: layer.errorDetails,
        details: layer.details,
      })
    )
    .join(' ')
    .toLowerCase();
  return /daily|per[\s_-]*day|day[\s_-]*quota|requests?[\s_-]*(per[\s_-]*)?day|per[\s_-]*24[\s_-]*hours?/.test(
    errorText
  );
}

function getRetryAfterValue(error) {
  for (const layer of getErrorLayers(error)) {
    if (layer.retryAfterMs != null) {
      return { value: layer.retryAfterMs, unit: 'milliseconds' };
    }
    if (layer.retryAfter != null) {
      return { value: layer.retryAfter, unit: 'header' };
    }

    const headers = layer.headers;
    if (headers && typeof headers.get === 'function') {
      const value = headers.get('Retry-After') || headers.get('retry-after');
      if (value != null) return { value, unit: 'header' };
    } else if (headers && typeof headers === 'object') {
      const key = Object.keys(headers).find(
        (name) => name.toLowerCase() === 'retry-after'
      );
      if (key) return { value: headers[key], unit: 'header' };
    }
  }
  return null;
}

export function getRetryAfterMs(error, now = Date.now()) {
  const retryAfter = getRetryAfterValue(error);
  if (!retryAfter) return null;

  if (retryAfter.unit === 'milliseconds') {
    const milliseconds = Number(retryAfter.value);
    return Number.isFinite(milliseconds) && milliseconds >= 0
      ? milliseconds
      : null;
  }

  const value = String(retryAfter.value).trim();
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

function getUsageStorage() {
  try {
    return globalThis.localStorage || null;
  } catch (error) {
    if (!hasWarnedAboutUsageStorage) {
      console.warn('[Cloud AI] Persistent quota tracking is unavailable.', {
        errorName: error?.name || 'Error',
      });
      hasWarnedAboutUsageStorage = true;
    }
    return null;
  }
}

function readUsage(storage, now) {
  let usage = memoryUsage;
  if (storage) {
    try {
      const saved = storage.getItem(USAGE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          Array.isArray(parsed.requestTimestamps) &&
          Number.isFinite(parsed.dailyBlockedUntil)
        ) {
          usage = parsed;
        }
      }
    } catch (error) {
      if (!hasWarnedAboutUsageStorage) {
        console.warn('[Cloud AI] Persistent quota tracking could not be read.', {
          errorName: error?.name || 'Error',
        });
        hasWarnedAboutUsageStorage = true;
      }
    }
  }

  const requestTimestamps = usage.requestTimestamps.filter(
    (timestamp) => Number.isFinite(timestamp) && timestamp > now - DAILY_WINDOW_MS
  );
  return { requestTimestamps, dailyBlockedUntil: usage.dailyBlockedUntil || 0 };
}

function writeUsage(usage, storage) {
  memoryUsage = usage;
  if (!storage) return;
  try {
    storage.setItem(USAGE_STORAGE_KEY, JSON.stringify(usage));
  } catch (error) {
    if (!hasWarnedAboutUsageStorage) {
      console.warn('[Cloud AI] Persistent quota tracking could not be saved.', {
        errorName: error?.name || 'Error',
      });
      hasWarnedAboutUsageStorage = true;
    }
  }
}

function createDailyQuotaError(retryAfterMs = null) {
  const error = new Error(CLOUD_DAILY_QUOTA_EXCEEDED_MESSAGE);
  error.code = 'CLOUD_DAILY_QUOTA_EXCEEDED';
  error.retryAfterMs = retryAfterMs;
  return error;
}

async function runInLocalQueue(task) {
  const previous = cloudRequestQueue;
  let release;
  cloudRequestQueue = new Promise((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await task();
  } finally {
    release();
  }
}

async function runWithCloudRequestLock(task, signal) {
  const locks = globalThis.navigator?.locks;
  if (locks?.request) {
    return locks.request(
      'studymate-cloud-ai-request',
      { mode: 'exclusive', signal },
      task
    );
  }
  return runInLocalQueue(task);
}

export async function runLimitedCloudRequest(
  request,
  { signal, wait = sleep, now = Date.now, storage = getUsageStorage() } = {}
) {
  return runWithCloudRequestLock(async () => {
    while (true) {
      if (signal?.aborted) throw abortError(signal);
      const currentTime = now();
      const usage = readUsage(storage, currentTime);
      if (usage.dailyBlockedUntil > currentTime) {
        throw createDailyQuotaError(usage.dailyBlockedUntil - currentTime);
      }

      const dailyCalls = usage.requestTimestamps.filter(
        (timestamp) => timestamp > currentTime - DAILY_WINDOW_MS
      );
      if (dailyCalls.length >= CLOUD_MAX_REQUESTS_PER_DAY) {
        const retryAfterMs = Math.max(
          0,
          dailyCalls[0] + DAILY_WINDOW_MS - currentTime
        );
        throw createDailyQuotaError(retryAfterMs);
      }

      const minuteCalls = dailyCalls.filter(
        (timestamp) => timestamp > currentTime - REQUEST_WINDOW_MS
      );
      if (minuteCalls.length >= CLOUD_MAX_REQUESTS_PER_MINUTE) {
        await wait(
          Math.max(0, minuteCalls[0] + REQUEST_WINDOW_MS - currentTime),
          signal
        );
        continue;
      }

      writeUsage(
        {
          requestTimestamps: [...dailyCalls, currentTime],
          dailyBlockedUntil: usage.dailyBlockedUntil,
        },
        storage
      );
      try {
        return await request();
      } catch (error) {
        if (
          getCloudHttpStatus(error) === 429 &&
          isDailyCloudQuotaError(error)
        ) {
          const cooldownMs = storeDailyQuotaCooldown(error, now());
          const quotaError = createDailyQuotaError(cooldownMs);
          quotaError.cause = error;
          throw quotaError;
        }
        throw error;
      }
    }
  }, signal);
}

function storeDailyQuotaCooldown(error, now = Date.now()) {
  const retryAfterMs = getRetryAfterMs(error, now);
  const cooldownMs = retryAfterMs ?? DAILY_WINDOW_MS;
  const usage = readUsage(getUsageStorage(), now);
  usage.dailyBlockedUntil = Math.max(
    usage.dailyBlockedUntil,
    now + cooldownMs
  );
  writeUsage(usage, getUsageStorage());
  return cooldownMs;
}

function abortError(signal) {
  return signal?.reason || new DOMException('The operation was aborted.', 'AbortError');
}

function sleep(delayMs, signal) {
  if (signal?.aborted) return Promise.reject(abortError(signal));

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort);
      resolve();
    }, delayMs);

    const handleAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', handleAbort);
      reject(abortError(signal));
    };

    signal?.addEventListener('abort', handleAbort, { once: true });
  });
}

export async function retryCloudRequest(
  request,
  { signal, onRetry, wait = sleep, now = Date.now } = {}
) {
  let retries = 0;

  while (true) {
    if (signal?.aborted) throw abortError(signal);

    try {
      return await request();
    } catch (error) {
      const status = getCloudHttpStatus(error);
      if (status === 429 && isDailyCloudQuotaError(error)) {
        throw error;
      }

      const retryAfterMs = getRetryAfterMs(error, now());
      const isRetryableServerError = RETRYABLE_HTTP_STATUSES.has(status);
      const isRetryableRateLimit =
        status === 429 && retryAfterMs != null && retries < RATE_LIMIT_RETRIES;
      if (
        error?.name === 'AbortError' ||
        (!isRetryableServerError && !isRetryableRateLimit) ||
        (isRetryableServerError && retries >= MAX_CLOUD_RETRIES)
      ) {
        throw error;
      }

      retries += 1;
      const exponentialDelay = isRetryableServerError
        ? BASE_RETRY_DELAY_MS * 2 ** (retries - 1)
        : BASE_RETRY_DELAY_MS;
      const delayMs = Math.max(exponentialDelay, retryAfterMs || 0);
      const sdkErrorCode =
        typeof error?.code === 'string' ? error.code : 'unknown';
      const statusText = getCloudHttpStatusText(error);

      console.warn(
        isRetryableServerError
          ? '[Cloud AI] Server overload; retrying.'
          : '[Cloud AI] Rate limit response; retrying once after Retry-After.',
        {
          status,
          statusText,
          retry: retries,
          maxRetries: isRetryableServerError
            ? MAX_CLOUD_RETRIES
            : RATE_LIMIT_RETRIES,
          delayMs,
          sdkErrorCode,
        }
      );
      onRetry?.({
        status,
        retryNumber: retries,
        maxRetries: isRetryableServerError ? MAX_CLOUD_RETRIES : RATE_LIMIT_RETRIES,
        delayMs,
      });
      await wait(delayMs, signal);
    }
  }
}

/**
 * Checks if Cloud AI can currently be invoked.
 */
export function checkCloudModelAvailability() {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  if (!isOnline) {
    return {
      ready: false,
      status: 'offline',
      reason: 'Internet connection is unavailable. Cloud AI is disabled while offline.',
      modelName: defaultCloudModel,
    };
  }

  if (!isFirebaseConfigured || !ai) {
    return {
      ready: false,
      status: 'unconfigured',
      reason:
        'Firebase is not configured. Add your Firebase project keys in .env.local to enable Cloud AI.',
      modelName: defaultCloudModel,
    };
  }

  return {
    ready: true,
    status: 'available',
    reason: `Cloud AI ready (${defaultCloudModel} via Firebase AI Logic).`,
    modelName: defaultCloudModel,
  };
}

/**
 * Runs strictly Cloud inference via Firebase AI Logic (InferenceMode.ONLY_IN_CLOUD).
 * Caller (hybridRouter) must obtain explicit user consent before sending private document excerpts.
 */
export async function generateCloudResponse({
  prompt,
  systemPrompt = CLOUD_AI_SYSTEM_PROMPT,
  modelName = defaultCloudModel,
  generationConfig = undefined,
  signal = undefined,
  onRetry = undefined,
}) {
  const savedUsage = readUsage(getUsageStorage(), Date.now());
  if (savedUsage.dailyBlockedUntil > Date.now()) {
    throw createDailyQuotaError(savedUsage.dailyBlockedUntil - Date.now());
  }

  const status = checkCloudModelAvailability();
  if (!status.ready) {
    const err = new Error(status.reason);
    err.code = status.status === 'offline' ? 'OFFLINE' : 'FIREBASE_NOT_CONFIGURED';
    throw err;
  }

  const startedAt = performance.now();

  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: modelName,
      systemInstruction: systemPrompt,
      ...(generationConfig ? { generationConfig } : {}),
    },
  });

  try {
    const result = await retryCloudRequest(
      () =>
        runLimitedCloudRequest(
          () => model.generateContent(prompt, signal ? { signal } : undefined),
          { signal }
        ),
      { signal, onRetry }
    );
    const text = result.response.text();
    const durationMs = Math.round(performance.now() - startedAt);
    const source = result.response.inferenceSource || InferenceSource.IN_CLOUD;

    return {
      text,
      actualMode: 'cloud',
      inferenceSource: source,
      modelName,
      durationMs,
    };
  } catch (err) {
    const status = getCloudHttpStatus(err);
    if (err?.code === 'CLOUD_DAILY_QUOTA_EXCEEDED') {
      console.error('[Cloud AI] Daily quota reached; requests paused.', {
        status,
        statusText: getCloudHttpStatusText(err),
        cooldownMs: err.retryAfterMs,
        sdkErrorCode:
          typeof err?.cause?.code === 'string' ? err.cause.code : 'unknown',
      });
      throw err;
    }

    if (
      status === 429 &&
      err?.name !== 'AbortError' &&
      isDailyCloudQuotaError(err)
    ) {
      const cooldownMs =
        storeDailyQuotaCooldown(err);
      console.error('[Cloud AI] Daily quota reached; requests paused.', {
        status,
        statusText: getCloudHttpStatusText(err),
        cooldownMs,
        sdkErrorCode: typeof err?.code === 'string' ? err.code : 'unknown',
      });
      const quotaError = createDailyQuotaError(cooldownMs);
      quotaError.cause = err;
      throw quotaError;
    }

    if (status === 429 && err?.name !== 'AbortError') {
      console.warn('[Cloud AI] Cloud request rate limited.', {
        status,
        statusText: getCloudHttpStatusText(err),
        retryAfterMs: getRetryAfterMs(err),
        sdkErrorCode: typeof err?.code === 'string' ? err.code : 'unknown',
      });
      const rateLimitError = new Error(CLOUD_RATE_LIMITED_MESSAGE);
      rateLimitError.code = 'CLOUD_RATE_LIMITED';
      rateLimitError.status = status;
      rateLimitError.cause = err;
      throw rateLimitError;
    }

    if (RETRYABLE_HTTP_STATUSES.has(status) && err?.name !== 'AbortError') {
      console.error('[Cloud AI] Request unavailable after retries.', {
        status,
        statusText: getCloudHttpStatusText(err),
        attempts: MAX_CLOUD_RETRIES + 1,
        sdkErrorCode: typeof err?.code === 'string' ? err.code : 'unknown',
        errorName: err?.name || 'Error',
      });
      const unavailable = new Error(CLOUD_TEMPORARY_UNAVAILABLE_MESSAGE);
      unavailable.code = 'CLOUD_TEMPORARY_UNAVAILABLE';
      unavailable.status = status;
      unavailable.retryable = true;
      unavailable.cause = err;
      throw unavailable;
    }

    if (err?.name === 'AbortError') throw err;

    const rawMsg = err instanceof Error ? err.message : String(err);
    console.error('[Cloud AI] Request failed.', {
      status,
      statusText: getCloudHttpStatusText(err),
      sdkErrorCode: typeof err?.code === 'string' ? err.code : 'unknown',
      errorName: err?.name || 'Error',
    });
    const wrapped = new Error(mapCloudErrorMessage(rawMsg));
    wrapped.cause = err;
    wrapped.code = detectCloudErrorCode(rawMsg);
    throw wrapped;
  }
}

function detectCloudErrorCode(msg = '') {
  const lower = msg.toLowerCase();
  if (lower.includes('app-check') || lower.includes('app check') || lower.includes('403')) {
    return 'APP_CHECK_ERROR';
  }
  if (lower.includes('quota') || lower.includes('429') || lower.includes('resource-exhausted')) {
    return 'QUOTA_EXCEEDED';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'NETWORK_ERROR';
  }
  return 'CLOUD_AI_ERROR';
}

function mapCloudErrorMessage(msg = '') {
  const lower = msg.toLowerCase();
  if (lower.includes('app-check') || lower.includes('app check')) {
    return `Firebase App Check validation failed. Register your localhost debug token in Firebase Console > App Check > Manage debug tokens. (${msg})`;
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource-exhausted')) {
    return CLOUD_RATE_LIMITED_MESSAGE;
  }
  return `Cloud AI request failed: ${msg}`;
}
