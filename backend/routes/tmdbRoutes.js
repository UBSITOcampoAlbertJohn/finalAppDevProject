const express = require('express');
const router = express.Router();

const {
  getTrendingMovies,
  getNowPlayingMovies,
  getPopularMovies,
  getTopRatedMovies,
  getUpcomingMovies,
  searchTmdbMovies,
  getTmdbMovieDetails,
} = require('../controllers/tmdbController');

router.get('/trending', getTrendingMovies);
router.get('/now-playing', getNowPlayingMovies);
router.get('/popular', getPopularMovies);
router.get('/top-rated', getTopRatedMovies);
router.get('/upcoming', getUpcomingMovies);
router.get('/search', searchTmdbMovies);
router.get('/movie/:tmdbId', getTmdbMovieDetails);

module.exports = router;