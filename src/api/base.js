/**
 * Base API wrapper with timeout, retry, and caching.
 * Every API call in the app goes through this layer.
 */

const CACHE_PREFIX = 'devpulse_';
const DEFAULT_TIMEOUT = 10000; // 10 seconds
const MAX_RETRIES = 3;

/**
 * Check localStorage cache for a cached response.
 * Returns null if not found or expired.
 */
export function getCached(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;

    const entry = JSON.parse(raw);
    if (Date.now() > entry.expiry) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

/**
 * Store a response in localStorage cache with TTL.
 * @param {string} key - Cache key
 * @param {*} data - Data to cache
 * @param {number} ttlMs - Time-to-live in milliseconds (default 10 min)
 */
export function setCache(key, data, ttlMs = 10 * 60 * 1000) {
  try {
    const entry = { data, expiry: Date.now() + ttlMs };
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // localStorage full or disabled — silently fail
  }
}

/**
 * Sleep for a given number of milliseconds.
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Core fetch wrapper with timeout and retry.
 *
 * @param {string} url - The URL to fetch
 * @param {object} options
 * @param {number} options.timeout - Timeout in ms (default 10s)
 * @param {number} options.retries - Number of retries (default 3)
 * @param {object} options.headers - Additional headers
 * @param {string} options.cacheKey - If provided, check/store in cache
 * @param {number} options.cacheTtl - Cache TTL in ms
 * @returns {{ success: boolean, data: any, error: string|null, status: number|null }}
 */
export async function apiFetch(url, options = {}) {
  const {
    timeout = DEFAULT_TIMEOUT,
    retries = MAX_RETRIES,
    headers = {},
    cacheKey = null,
    cacheTtl = 10 * 60 * 1000,
  } = options;

  // Check cache first
  if (cacheKey) {
    const cached = getCached(cacheKey);
    if (cached) {
      return { success: true, data: cached, error: null, status: 200 };
    }
  }

  let lastError = null;
  let lastStatus = null;

  for (let attempt = 0; attempt < retries; attempt++) {
    // Exponential backoff: 0ms, 1000ms, 2000ms
    if (attempt > 0) {
      await sleep(attempt * 1000);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          ...headers,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      lastStatus = response.status;

      // Rate limit warning — don't retry on 403/429
      if (response.status === 403 || response.status === 429) {
        const rateLimitReset = response.headers.get('X-RateLimit-Reset');
        const remaining = response.headers.get('X-RateLimit-Remaining');
        return {
          success: false,
          data: null,
          error: `Rate limited. ${remaining === '0' ? 'No requests remaining.' : ''} ${
            rateLimitReset
              ? `Resets at ${new Date(rateLimitReset * 1000).toLocaleTimeString()}.`
              : 'Please try again later.'
          }`,
          status: response.status,
        };
      }

      // Not found — don't retry
      if (response.status === 404) {
        return {
          success: false,
          data: null,
          error: 'Not found. Please check the handle and try again.',
          status: 404,
        };
      }

      // Server error — retry
      if (!response.ok) {
        lastError = `Server error (${response.status})`;
        continue;
      }

      const data = await response.json();

      // Cache successful response
      if (cacheKey) {
        setCache(cacheKey, data, cacheTtl);
      }

      return { success: true, data, error: null, status: response.status };
    } catch (err) {
      clearTimeout(timeoutId);

      if (err.name === 'AbortError') {
        lastError = 'Request timed out. The API might be slow — retrying...';
      } else if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
        lastError = 'Network error. Please check your internet connection.';
        // Don't retry network errors
        break;
      } else {
        lastError = err.message || 'Unknown error occurred';
      }
    }
  }

  return {
    success: false,
    data: null,
    error: lastError || 'Request failed after multiple attempts.',
    status: lastStatus,
  };
}
