const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const DEFAULT_TIMEOUT_MS = Number(process.env.TMDB_TIMEOUT_MS) || 8000;
const DEFAULT_CACHE_TTL_MS = Number(process.env.TMDB_CACHE_TTL_MS) || 5 * 60 * 1000; // 5 minutes

const responseCache = new Map();

function getTmdbHeaders() {
  const token = (process.env.TMDB_READ_ACCESS_TOKEN || '').trim();
  if (!token) {
    const err = new Error('TMDB_READ_ACCESS_TOKEN is not configured on the server.');
    err.status = 503;
    err.code = 'TMDB_AUTH_MISSING';
    throw err;
  }

  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };
}

function getDefaultRegion() {
  const raw = (process.env.TMDB_REGION || 'PH').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(raw) ? raw : 'PH';
}

function getTodayIsoDate() {
  return new Date().toISOString().split('T')[0];
}

function getDaysAgoIsoDate(days) {
  const safeDays = Math.max(1, Number(days) || 1);
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - safeDays);
  return date.toISOString().split('T')[0];
}

function getCachedValue(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedValue(key, value, ttlMs = DEFAULT_CACHE_TTL_MS) {
  if (responseCache.size > 200) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

async function tmdbGet(endpoint, params = {}, options = {}) {
  const headers = getTmdbHeaders();
  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);

  const mergedParams = {
    include_adult: false,
    region: getDefaultRegion(),
    ...params,
  };

  for (const [key, value] of Object.entries(mergedParams)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  const cacheKey = options.cacheKey || url.toString();
  const skipCache = Boolean(options.skipCache);
  if (!skipCache) {
    const cached = getCachedValue(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      if (response.status === 429) {
        const retryAfter = response.headers.get('retry-after');
        const err = new Error(
          retryAfter
            ? `TMDB rate limit exceeded. Retry after ${retryAfter} seconds.`
            : 'TMDB rate limit exceeded. Please try again shortly.'
        );
        err.status = 429;
        err.code = 'TMDB_RATE_LIMITED';
        throw err;
      }

      const err = new Error(
        data.status_message || `TMDB API request failed with status ${response.status}`
      );
      err.status = response.status;
      err.code = 'TMDB_UPSTREAM_ERROR';
      throw err;
    }

    if (!skipCache) {
      setCachedValue(cacheKey, data, options.ttlMs || DEFAULT_CACHE_TTL_MS);
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutErr = new Error(`TMDB request timed out after ${timeoutMs}ms.`);
      timeoutErr.status = 504;
      timeoutErr.code = 'TMDB_TIMEOUT';
      throw timeoutErr;
    }

    if (!error.status) {
      const netErr = new Error(error.message || 'Unable to reach TMDB API service.');
      netErr.status = 502;
      netErr.code = 'TMDB_NETWORK_ERROR';
      throw netErr;
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  tmdbGet,
  getDefaultRegion,
  getTodayIsoDate,
  getDaysAgoIsoDate,
};