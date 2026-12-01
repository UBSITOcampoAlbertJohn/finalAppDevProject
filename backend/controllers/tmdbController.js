const { tmdbGet, getDefaultRegion } = require('../config/tmdb');

const getTrendingMovies = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const region = req.query.region || getDefaultRegion();

    const data = await tmdbGet('/trending/movie/week', {
      region,
      page,
    });

    res.status(200).json({
      success: true,
      region,
      data,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch trending movies from TMDB',
    });
  }
};

const getNowPlayingMovies = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const region = req.query.region || getDefaultRegion();

    const data = await tmdbGet('/movie/now_playing', {
      region,
      page,
    });

    res.status(200).json({
      success: true,
      region,
      data,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch now playing movies from TMDB',
    });
  }
};

const getPopularMovies = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const region = req.query.region || getDefaultRegion();

    const data = await tmdbGet('/movie/popular', {
      region,
      page,
    });

    res.status(200).json({
      success: true,
      region,
      data,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch popular movies from TMDB',
    });
  }
};

const getTopRatedMovies = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const region = req.query.region || getDefaultRegion();

    const data = await tmdbGet('/movie/top_rated', {
      region,
      page,
    });

    res.status(200).json({
      success: true,
      region,
      data,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch top rated movies from TMDB',
    });
  }
};

const getUpcomingMovies = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const region = req.query.region || getDefaultRegion();

    const data = await tmdbGet('/movie/upcoming', {
      region,
      page,
    });

    res.status(200).json({
      success: true,
      region,
      data,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch upcoming movies from TMDB',
    });
  }
};

const searchTmdbMovies = async (req, res) => {
  try {
    const query = String(req.query.q || req.query.query || '').trim();
    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Search query parameter "q" or "query" is required',
      });
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const region = req.query.region || getDefaultRegion();

    const data = await tmdbGet('/search/movie', {
      query,
      region,
      page,
    });

    res.status(200).json({
      success: true,
      region,
      data,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to search movies on TMDB',
    });
  }
};

const getTmdbMovieDetails = async (req, res) => {
  try {
    const { tmdbId } = req.params;
    if (!/^\d+$/.test(String(tmdbId))) {
      return res.status(400).json({
        success: false,
        message: 'Valid numeric tmdbId is required',
      });
    }

    const data = await tmdbGet(`/movie/${tmdbId}`, {
      append_to_response: 'videos,credits,similar,recommendations,watch/providers',
    });

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch TMDB movie details',
    });
  }
};

module.exports = {
  getTrendingMovies,
  getNowPlayingMovies,
  getPopularMovies,
  getTopRatedMovies,
  getUpcomingMovies,
  searchTmdbMovies,
  getTmdbMovieDetails,
};