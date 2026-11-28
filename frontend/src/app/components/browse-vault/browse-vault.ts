import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MovieService } from '../../services/movie.service';
import { Movie } from '../../models/movie.model';
import { MovieCarouselComponent } from '../movie-carousel/movie-carousel';

@Component({
  selector: 'app-browse-vault',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, MovieCarouselComponent],
  templateUrl: './browse-vault.html',
  styleUrl: './browse-vault.css'
})
export class BrowseVaultComponent implements OnInit {
  movieService = inject(MovieService);
  private sanitizer = inject(DomSanitizer);

  selectedGenre = signal('All');
  selectedStatus = signal('All');
  activeTrailerMovie = signal<Movie | null>(null);

  searchQuery = this.movieService.searchTerm;

  publishedMovies = computed(() =>
    this.movieService.movies().filter((m) => m.status !== 'Draft')
  );

  heroMovie = computed<Movie | null>(() => {
    const list = this.publishedMovies();
    if (list.length === 0) return null;

    return (
      list.find((m) => m.category === 'Featured' && !!m.backdropUrl) ||
      list.find((m) => m.category === 'Featured') ||
      [...list].sort((a, b) => b.rating - a.rating)[0]
    );
  });

  trendingMovies = computed(() =>
    this.publishedMovies().filter((m) => m.category === 'Trending' || m.category === 'Featured')
  );

  latestReleases = computed(() =>
    this.publishedMovies().filter((m) => m.category === 'Now Playing')
  );

  topRatedMovies = computed(() =>
    [...this.publishedMovies()]
      .filter((m) => m.category === 'Top Rated' || m.rating >= 8.4)
      .sort((a, b) => b.rating - a.rating)
  );

  upcomingMovies = computed(() =>
    this.publishedMovies().filter((m) => m.category === 'Coming Soon')
  );

  actionAdventureMovies = computed(() =>
    this.publishedMovies().filter((m) =>
      (m.genre || []).some((g) => ['Action', 'Adventure'].includes(g))
    )
  );

  sciFiMovies = computed(() =>
    this.publishedMovies().filter((m) =>
      (m.genre || []).some((g) => ['Sci-Fi', 'Science Fiction'].includes(g))
    )
  );

  thrillerHorrorMovies = computed(() =>
    this.publishedMovies().filter((m) =>
      (m.genre || []).some((g) => ['Thriller', 'Horror', 'Crime'].includes(g))
    )
  );

  comedyFamilyMovies = computed(() =>
    this.publishedMovies().filter((m) =>
      (m.genre || []).some((g) => ['Comedy', 'Family', 'Animation'].includes(g))
    )
  );

  recentlyAddedMovies = computed(() =>
    [...this.publishedMovies()].slice(0, 10)
  );

  genres = computed(() => {
    const all = this.movieService.movies().flatMap((m) => m.genre || []);
    return ['All', ...Array.from(new Set(all))];
  });

  hasActiveFilters = computed(
    () =>
      this.searchQuery().trim() !== '' ||
      this.selectedGenre() !== 'All' ||
      this.selectedStatus() !== 'All'
  );

  filteredMovies = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const genre = this.selectedGenre();
    const status = this.selectedStatus();

    return this.movieService.movies().filter((movie) => {
      const matchesQuery =
        !query ||
        movie.title.toLowerCase().includes(query) ||
        movie.director.toLowerCase().includes(query) ||
        (movie.genre || []).some((g) => g.toLowerCase().includes(query));
      const matchesGenre = genre === 'All' || (movie.genre || []).includes(genre);
      const isWatchlisted = this.movieService.isInWatchlist(movie);
      const matchesStatus =
        status === 'All' ||
        (status === 'Watched' && !!movie.watched) ||
        (status === 'Watchlist' && isWatchlisted);

      return matchesQuery && matchesGenre && matchesStatus;
    });
  });

  safeTrailerEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const movie = this.activeTrailerMovie();
    if (!movie?.trailerUrl) return null;

    const videoId = this.extractYouTubeId(movie.trailerUrl);
    if (!videoId) return null;

    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`
    );
  });

  ngOnInit(): void {
    this.movieService.loadMovies();
  }

  openTrailer(movie: Movie): void {
    this.activeTrailerMovie.set(movie);
  }

  closeTrailer(): void {
    this.activeTrailerMovie.set(null);
  }

  resetFilters(): void {
    this.movieService.searchTerm.set('');
    this.selectedGenre.set('All');
    this.selectedStatus.set('All');
  }

  onGridPosterError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = 'https://placehold.co/400x600/20242A/FFC400?text=No+Poster';
  }

  private extractYouTubeId(url: string): string | null {
    const regExp = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
    const match = url.match(regExp);
    return match ? match[1] : null;
  }
}