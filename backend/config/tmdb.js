const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

function getTmdbHeaders() {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) {
    throw new Error('TMDB_READ_ACCESS_TOKEN is not configured in environment variables');
  }
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };
}

function getDefaultRegion() {
  return (process.env.TMDB_REGION || 'PH').toUpperCase();
}

async function tmdbGet(endpoint, params = {}) {
  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  const mergedParams = {
    region: getDefaultRegion(),
    ...params,
  };

  for (const [key, value] of Object.entries(mergedParams)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: getTmdbHeaders(),
  });

  const data = await response.json();
  if (!response.ok) {
    const err = new Error(data.status_message || `TMDB request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return data;
}

module.exports = {
  tmdbGet,
  getDefaultRegion,
};