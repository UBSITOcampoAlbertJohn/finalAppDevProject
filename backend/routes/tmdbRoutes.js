const express = require('express');
const router = express.Router();

const {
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
} = require('../controllers/tmdbController');

router.get('/trending', getTrendingMovies);
router.get('/trending/day', getTrendingDayMovies);
router.get('/trending/week', getTrendingWeekMovies);
router.get('/latest-releases', getLatestReleasesMovies);
router.get('/discover/genre', discoverMoviesByGenre);
router.get('/now-playing', getNowPlayingMovies);
router.get('/popular', getPopularMovies);
router.get('/top-rated', getTopRatedMovies);
router.get('/upcoming', getUpcomingMovies);
router.get('/search', searchTmdbMovies);
router.get('/movie/:tmdbId', getTmdbMovieDetails);

module.exports = router;