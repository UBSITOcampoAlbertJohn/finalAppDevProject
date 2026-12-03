import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { TmdbMovieResult } from '../../models/movie.model';
import { TMDB_GENRE_IDS, TmdbService } from '../../services/tmdb.service';
import { MovieCarouselComponent } from '../movie-carousel/movie-carousel';

const YOUTUBE_KEY_PATTERN = /^[A-Za-z0-9_-]{6,32}$/;

@Component({
  selector: 'app-browse-vault',
  standalone: true,
  imports: [CommonModule, RouterLink, MovieCarouselComponent],
  templateUrl: './browse-vault.html',
  styleUrl: './browse-vault.css',
})
export class BrowseVaultComponent implements OnInit {
  private router = inject(Router);
  private sanitizer = inject(DomSanitizer);
  tmdbService = inject(TmdbService);

  readonly actionShelf = computed(
    () => this.tmdbService.genreShelvesState()['action'] ?? null
  );
  readonly horrorShelf = computed(
    () => this.tmdbService.genreShelvesState()['horror'] ?? null
  );
  readonly thrillerShelf = computed(
    () => this.tmdbService.genreShelvesState()['thriller'] ?? null
  );
  readonly sciFiShelf = computed(
    () => this.tmdbService.genreShelvesState()['scifi'] ?? null
  );
  readonly comedyShelf = computed(
    () => this.tmdbService.genreShelvesState()['comedy'] ?? null
  );

  // Dynamically select a featured hero from live TMDB discovery shelves without hardcoding
  readonly featuredMovie = computed<TmdbMovieResult | null>(() => {
    const candidates: TmdbMovieResult[] = [
      ...this.tmdbService.trendingTodayState().items,
      ...this.tmdbService.trendingWeekState().items,
      ...this.tmdbService.nowPlayingState().items,
      ...this.tmdbService.popularState().items,
    ];

    if (!candidates.length) return null;

    return (
      candidates.find((m) => Boolean(m.backdrop_path) && Boolean(m.overview?.trim())) ??
      candidates.find((m) => Boolean(m.backdrop_path)) ??
      candidates[0]
    );
  });

  heroImageFailed = signal<boolean>(false);

  readonly heroBackdropUrl = computed<string | null>(() => {
    if (this.heroImageFailed()) return null;
    const hero = this.featuredMovie();
    if (!hero) return null;
    const rawPath = hero.backdrop_path || hero.poster_path;
    return rawPath ? this.tmdbService.getBackdropUrl(rawPath, 'w1280') : null;
  });

  readonly isSearchActive = computed<boolean>(() => this.tmdbService.searchQuery().trim().length > 0);

  trailerModalOpen = signal<boolean>(false);
  trailerLoading = signal<boolean>(false);
  safeTrailerEmbedUrl = signal<SafeResourceUrl | null>(null);
  trailerWatchUrl = signal<string | null>(null);
  trailerMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.loadDiscoveryShelves();
  }

  loadDiscoveryShelves(forceRefresh = false): void {
    this.heroImageFailed.set(false);
    this.tmdbService.loadTrendingToday(1, undefined, forceRefresh);
    this.tmdbService.loadTrendingWeek(1, undefined, forceRefresh);
    this.tmdbService.loadLatestReleases(1, undefined, forceRefresh);
    this.tmdbService.loadNowPlaying(1, undefined, forceRefresh);
    this.tmdbService.loadPopular(1, undefined, forceRefresh);
    this.tmdbService.loadTopRated(1, undefined, forceRefresh);
    this.tmdbService.loadUpcoming(1, undefined, forceRefresh);

    this.tmdbService.loadGenreShelf('action', TMDB_GENRE_IDS.ACTION, 1, undefined, forceRefresh);
    this.tmdbService.loadGenreShelf('horror', TMDB_GENRE_IDS.HORROR, 1, undefined, forceRefresh);
    this.tmdbService.loadGenreShelf('thriller', TMDB_GENRE_IDS.THRILLER, 1, undefined, forceRefresh);
    this.tmdbService.loadGenreShelf('scifi', TMDB_GENRE_IDS.SCIENCE_FICTION, 1, undefined, forceRefresh);
    this.tmdbService.loadGenreShelf('comedy', TMDB_GENRE_IDS.COMEDY, 1, undefined, forceRefresh);
  }

  onSearchInput(value: string): void {
    this.tmdbService.queueSearch(value);
  }

  onSearchSubmit(event: Event, value: string): void {
    event.preventDefault();
    this.tmdbService.runSearch(value, 1);
  }

  clearSearch(inputEl?: HTMLInputElement): void {
    if (inputEl) {
      inputEl.value = '';
    }
    this.tmdbService.queueSearch('');
  }

  openHeroTrailer(movie: TmdbMovieResult): void {
    if (!Number.isInteger(movie.id) || movie.id <= 0) return;

    this.trailerModalOpen.set(true);
    this.trailerLoading.set(true);
    this.safeTrailerEmbedUrl.set(null);
    this.trailerWatchUrl.set(null);
    this.trailerMessage.set(null);

    this.tmdbService.getMovieDetails(movie.id).subscribe({
      next: (details) => {
        const key = (this.tmdbService.extractTrailerKey(details) || '').trim();
        this.trailerLoading.set(false);

        if (YOUTUBE_KEY_PATTERN.test(key)) {
          const embedUrl = `https://www.youtube.com/embed/${key}?autoplay=1&rel=0`;
          this.safeTrailerEmbedUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl));
          this.trailerWatchUrl.set(`https://www.youtube.com/watch?v=${key}`);
        } else {
          this.trailerMessage.set('No official trailer is currently available on TMDB for this title.');
        }
      },
      error: () => {
        this.trailerLoading.set(false);
        this.trailerMessage.set('Unable to load trailer details right now.');
      },
    });
  }

  closeHeroTrailer(): void {
    this.trailerModalOpen.set(false);
    this.trailerLoading.set(false);
    this.safeTrailerEmbedUrl.set(null);
    this.trailerWatchUrl.set(null);
    this.trailerMessage.set(null);
  }

  openMovieDetails(movie: TmdbMovieResult): void {
    if (!Number.isInteger(movie.id) || movie.id <= 0) return;
    this.router.navigate(['/movie', `tmdb-${movie.id}`]);
  }

  onHeroBackdropError(): void {
    this.heroImageFailed.set(true);
  }
}