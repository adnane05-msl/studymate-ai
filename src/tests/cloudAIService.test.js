import { describe, expect, it, vi } from 'vitest';
import {
  CLOUD_MAX_REQUESTS_PER_DAY,
  CLOUD_MAX_REQUESTS_PER_MINUTE,
  isDailyCloudQuotaError,
  getRetryAfterMs,
  retryCloudRequest,
  runLimitedCloudRequest,
} from '../services/cloudAIService.js';

describe('retryCloudRequest', () => {
  it.each([500, 503])(
    'retries HTTP %i up to three times with exponential delays',
    async (status) => {
      let attempts = 0;
      const delays = [];
      const onRetry = vi.fn();

      const result = await retryCloudRequest(
        async () => {
          attempts += 1;
          if (attempts < 4) {
            throw { customErrorData: { status } };
          }
          return 'ok';
        },
        {
          onRetry,
          wait: async (delayMs) => delays.push(delayMs),
        }
      );

      expect(result).toBe('ok');
      expect(attempts).toBe(4);
      expect(delays).toEqual([1000, 2000, 4000]);
      expect(onRetry).toHaveBeenCalledTimes(3);
    }
  );

  it('does not retry non-transient errors', async () => {
    const error = { customErrorData: { status: 400 } };
    const request = vi.fn().mockRejectedValue(error);
    const wait = vi.fn();

    await expect(retryCloudRequest(request, { wait })).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  it('stops after the initial request and three retries when the service stays unavailable', async () => {
    const error = { customErrorData: { status: 503 } };
    const request = vi.fn().mockRejectedValue(error);
    const delays = [];

    await expect(
      retryCloudRequest(request, {
        wait: async (delayMs) => delays.push(delayMs),
      })
    ).rejects.toBe(error);

    expect(request).toHaveBeenCalledTimes(4);
    expect(delays).toEqual([1000, 2000, 4000]);
  });

  it('does not retry a daily quota error', async () => {
    const error = {
      customErrorData: {
        status: 429,
        errorDetails: [
          {
            '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
            violations: [
              { description: 'Quota exceeded: requests per day limit reached' },
            ],
          },
        ],
      },
    };
    const request = vi.fn().mockRejectedValue(error);
    const wait = vi.fn();

    expect(isDailyCloudQuotaError(error)).toBe(true);
    await expect(retryCloudRequest(request, { wait })).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  it('retries a rate-limited 429 once only when Retry-After is provided', async () => {
    const error = {
      customErrorData: { status: 429 },
      response: { headers: new Headers({ 'Retry-After': '5' }) },
    };
    let attempts = 0;
    const delays = [];

    await retryCloudRequest(
      async () => {
        attempts += 1;
        if (attempts === 1) throw error;
        return 'ok';
      },
      { wait: async (delayMs) => delays.push(delayMs) }
    );

    expect(attempts).toBe(2);
    expect(delays).toEqual([5000]);
  });

  it('does not retry a 429 without Retry-After', async () => {
    const error = { customErrorData: { status: 429 } };
    const request = vi.fn().mockRejectedValue(error);
    const wait = vi.fn();

    await expect(retryCloudRequest(request, { wait })).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  it('honors Retry-After seconds and HTTP-date values when longer than backoff', () => {
    const now = Date.parse('2026-11-28T00:00:00.000Z');
    const secondsError = {
      response: { headers: new Headers({ 'Retry-After': '5' }) },
    };
    const dateError = {
      response: {
        headers: new Headers({
          'Retry-After': 'Sat, 28 Nov 2026 00:00:07 GMT',
        }),
      },
    };

    expect(getRetryAfterMs(secondsError, now)).toBe(5000);
    expect(getRetryAfterMs(dateError, now)).toBe(7000);
  });

  describe('runLimitedCloudRequest', () => {
    function createStorage(initialUsage = { requestTimestamps: [], dailyBlockedUntil: 0 }) {
      const values = new Map([
        ['studymate-cloud-ai-usage-v1', JSON.stringify(initialUsage)],
      ]);
      return {
        getItem: (key) => values.get(key) || null,
        setItem: (key, value) => values.set(key, value),
      };
    }

    it('serializes concurrent Cloud requests', async () => {
      let active = 0;
      let maxActive = 0;
      const storage = createStorage();
      const makeRequest = () =>
        runLimitedCloudRequest(
          async () => {
            active += 1;
            maxActive = Math.max(maxActive, active);
            await Promise.resolve();
            active -= 1;
          },
          { storage, now: () => 1_000 }
        );

      await Promise.all([makeRequest(), makeRequest(), makeRequest()]);

      expect(maxActive).toBe(1);
    });

    it('waits when five requests have already started in the current minute', async () => {
      let now = 60_000;
      const wait = vi.fn(async (delayMs) => {
        now += delayMs;
      });
      const request = vi.fn();
      const timestamps = Array.from(
        { length: CLOUD_MAX_REQUESTS_PER_MINUTE },
        (_, index) => now - (CLOUD_MAX_REQUESTS_PER_MINUTE - index - 1) * 100
      );
      const expectedDelay = timestamps[0] + 60_000 - now;

      await runLimitedCloudRequest(request, {
        storage: createStorage({
          requestTimestamps: timestamps,
          dailyBlockedUntil: 0,
        }),
        now: () => now,
        wait,
      });

      expect(wait).toHaveBeenCalledWith(
        expectedDelay,
        undefined
      );
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('blocks further requests after the local daily request budget is exhausted', async () => {
      const now = 1_000_000;
      const request = vi.fn();
      const timestamps = Array.from(
        { length: CLOUD_MAX_REQUESTS_PER_DAY },
        (_, index) => now - (CLOUD_MAX_REQUESTS_PER_DAY - index - 1) * 100
      );

      await expect(
        runLimitedCloudRequest(request, {
          storage: createStorage({
            requestTimestamps: timestamps,
            dailyBlockedUntil: 0,
          }),
          now: () => now,
        })
      ).rejects.toMatchObject({ code: 'CLOUD_DAILY_QUOTA_EXCEEDED' });
      expect(request).not.toHaveBeenCalled();
    });
  });

  it('uses Retry-After when scheduling the next attempt', async () => {
    let attempts = 0;
    const delays = [];

    await retryCloudRequest(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw {
            customErrorData: { status: 429 },
            response: { headers: new Headers({ 'Retry-After': '5' }) },
          };
        }
        return 'ok';
      },
      { wait: async (delayMs) => delays.push(delayMs) }
    );

    expect(delays).toEqual([5000]);
  });

  it('stops retrying if the request is aborted during backoff', async () => {
    const controller = new AbortController();
    const request = vi.fn().mockRejectedValue({ status: 503 });
    const wait = vi.fn(async (_delayMs, signal) => {
      controller.abort();
      if (signal.aborted) throw signal.reason;
    });

    await expect(
      retryCloudRequest(request, { signal: controller.signal, wait })
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(request).toHaveBeenCalledTimes(1);
  });
});
