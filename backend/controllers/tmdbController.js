const {
  tmdbGet,
  getDefaultRegion,
  getTodayIsoDate,
  getDaysAgoIsoDate,
} = require('../config/tmdb');

const ALLOWED_GENRES = new Set([28, 27, 53, 878, 35]);

function parsePage(rawPage) {
  if (rawPage === undefined) return { valid: true, page: 1 };
  const num = Number(rawPage);
  if (!Number.isInteger(num) || num < 1 || num > 500) {
    return { valid: false, message: 'Query parameter "page" must be an integer between 1 and 500.' };
  }
  return { valid: true, page: num };
}

function parseRegion(rawRegion) {
  const candidate = (rawRegion || getDefaultRegion()).toString().trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(candidate)) {
    return { valid: false, message: 'Query parameter "region" must be a 2-letter ISO country code.' };
  }
  return { valid: true, region: candidate };
}

function handleControllerError(res, next, error, fallbackMessage) {
  if (error.status && error.status < 500) {
    return res.status(error.status).json({
      success: false,
      code: error.code || 'TMDB_CLIENT_ERROR',
      message: error.message || fallbackMessage,
    });
  }

  error.statusCode = error.status || 502;
  error.message = error.message || fallbackMessage;
  return next(error);
}

function filterReleasedOnly(results = [], todayIso = getTodayIsoDate()) {
  return results
    .filter((item) => {
      const dateStr = (item.release_date || '').trim();
      if (!dateStr) return false;
      return dateStr <= todayIso;
    })
    .sort((a, b) => String(b.release_date).localeCompare(String(a.release_date)));
}

// Existing backward-compatible /trending endpoint (weekly trending)
const getTrendingMovies = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const data = await tmdbGet('/trending/movie/week', {
      region: regionCheck.region,
      page: pageCheck.page,
    });

    return res.status(200).json({
      success: true,
      window: 'week',
      region: regionCheck.region,
      data,
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch trending movies from TMDB.');
  }
};

// GET /api/tmdb/trending/day
const getTrendingDayMovies = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const data = await tmdbGet('/trending/movie/day', {
      region: regionCheck.region,
      page: pageCheck.page,
    });

    return res.status(200).json({
      success: true,
      window: 'day',
      region: regionCheck.region,
      data,
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch daily trending movies from TMDB.');
  }
};

// GET /api/tmdb/trending/week
const getTrendingWeekMovies = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const data = await tmdbGet('/trending/movie/week', {
      region: regionCheck.region,
      page: pageCheck.page,
    });

    return res.status(200).json({
      success: true,
      window: 'week',
      region: regionCheck.region,
      data,
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch weekly trending movies from TMDB.');
  }
};

// GET /api/tmdb/latest-releases
// Uses /discover/movie with dynamic current dates, PH priority, descending release date,
// and strictly excludes future releases (keeps Upcoming separate).
const getLatestReleasesMovies = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const todayIso = getTodayIsoDate();
    const lookbackDays = Math.min(180, Math.max(14, Number(req.query.days) || 60));
    const minReleaseDate = getDaysAgoIsoDate(lookbackDays);

    const data = await tmdbGet('/discover/movie', {
      region: regionCheck.region,
      page: pageCheck.page,
      sort_by: 'primary_release_date.desc',
      'primary_release_date.gte': minReleaseDate,
      'primary_release_date.lte': todayIso,
      'release_date.lte': todayIso,
      with_release_type: '2|3|4',
    });

    const filteredResults = filterReleasedOnly(data.results || [], todayIso);

    return res.status(200).json({
      success: true,
      region: regionCheck.region,
      releaseWindow: {
        from: minReleaseDate,
        to: todayIso,
      },
      data: {
        ...data,
        results: filteredResults,
      },
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch latest movie releases from TMDB.');
  }
};

// GET /api/tmdb/discover/genre
// Supports genreIds or genre query (28 Action, 27 Horror, 53 Thriller, 878 Sci-Fi, 35 Comedy)
const discoverMoviesByGenre = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const rawGenres = String(req.query.genreIds || req.query.genres || req.query.genre || '').trim();
    if (!rawGenres) {
      return res.status(400).json({
        success: false,
        message:
          'Query parameter "genreIds" is required. Supported IDs: 28 (Action), 27 (Horror), 53 (Thriller), 878 (Science Fiction), 35 (Comedy).',
      });
    }

    const separator = rawGenres.includes('|') ? '|' : ',';
    const parsedIds = rawGenres
      .split(separator)
      .map((part) => Number(part.trim()))
      .filter((id) => Number.isInteger(id));

    if (!parsedIds.length || parsedIds.some((id) => !ALLOWED_GENRES.has(id))) {
      return res.status(400).json({
        success: false,
        message:
          'Unsupported genre ID provided. Allowed IDs: 28 (Action), 27 (Horror), 53 (Thriller), 878 (Science Fiction), 35 (Comedy).',
      });
    }

    const joiner = rawGenres.includes('|') ? '|' : ',';
    const withGenresParam = parsedIds.join(joiner);
    const todayIso = getTodayIsoDate();

    const discoverParams = {
      region: regionCheck.region,
      page: pageCheck.page,
      with_genres: withGenresParam,
      sort_by: req.query.sort_by || 'popularity.desc',
      'primary_release_date.lte': todayIso,
    };

    if (req.query.releaseDateGte) {
      discoverParams['primary_release_date.gte'] = String(req.query.releaseDateGte);
    }

    const data = await tmdbGet('/discover/movie', discoverParams);

    return res.status(200).json({
      success: true,
      region: regionCheck.region,
      genreIds: parsedIds,
      data,
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to discover TMDB movies by genre.');
  }
};

const getNowPlayingMovies = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const todayIso = getTodayIsoDate();
    const data = await tmdbGet('/movie/now_playing', {
      region: regionCheck.region,
      page: pageCheck.page,
    });

    const filteredResults = filterReleasedOnly(data.results || [], todayIso);

    return res.status(200).json({
      success: true,
      region: regionCheck.region,
      data: {
        ...data,
        results: filteredResults,
      },
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch now playing movies from TMDB.');
  }
};

const getPopularMovies = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const data = await tmdbGet('/movie/popular', {
      region: regionCheck.region,
      page: pageCheck.page,
    });

    return res.status(200).json({
      success: true,
      region: regionCheck.region,
      data,
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch popular movies from TMDB.');
  }
};

const getTopRatedMovies = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const data = await tmdbGet('/movie/top_rated', {
      region: regionCheck.region,
      page: pageCheck.page,
    });

    return res.status(200).json({
      success: true,
      region: regionCheck.region,
      data,
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch top rated movies from TMDB.');
  }
};

const getUpcomingMovies = async (req, res, next) => {
  try {
    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const todayIso = getTodayIsoDate();
    const data = await tmdbGet('/movie/upcoming', {
      region: regionCheck.region,
      page: pageCheck.page,
    });

    const upcomingOnly = (data.results || []).filter((item) => {
      const dateStr = (item.release_date || '').trim();
      return !dateStr || dateStr >= todayIso;
    });

    return res.status(200).json({
      success: true,
      region: regionCheck.region,
      data: {
        ...data,
        results: upcomingOnly,
      },
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch upcoming movies from TMDB.');
  }
};

const searchTmdbMovies = async (req, res, next) => {
  try {
    const query = String(req.query.q || req.query.query || '').trim();
    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Search query parameter "q" or "query" is required.',
      });
    }

    if (query.length > 120) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be 120 characters or fewer.',
      });
    }

    const pageCheck = parsePage(req.query.page);
    if (!pageCheck.valid) {
      return res.status(400).json({ success: false, message: pageCheck.message });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const data = await tmdbGet('/search/movie', {
      query,
      region: regionCheck.region,
      page: pageCheck.page,
    });

    return res.status(200).json({
      success: true,
      region: regionCheck.region,
      data,
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to search movies on TMDB.');
  }
};

const getTmdbMovieDetails = async (req, res, next) => {
  try {
    const { tmdbId } = req.params;
    if (!/^\d+$/.test(String(tmdbId))) {
      return res.status(400).json({
        success: false,
        message: 'Valid numeric tmdbId is required.',
      });
    }

    const regionCheck = parseRegion(req.query.region);
    if (!regionCheck.valid) {
      return res.status(400).json({ success: false, message: regionCheck.message });
    }

    const data = await tmdbGet(`/movie/${tmdbId}`, {
      region: regionCheck.region,
      append_to_response: 'videos,credits,similar,recommendations,watch/providers',
    });

    return res.status(200).json({
      success: true,
      region: regionCheck.region,
      data,
    });
  } catch (error) {
    return handleControllerError(res, next, error, 'Failed to fetch TMDB movie details.');
  }
};

module.exports = {
  getTrendingMovies,
  getTrendingDayMovies,
  getTrendingWeekMovies,
  getLatestReleasesMovies,
  discoverMoviesByGenre,
  getNowPlayingMovies,
  getPopularMovies,
  getTopRatedMovies,
  getUpcomingMovies,
  searchTmdbMovies,
  getTmdbMovieDetails,
};