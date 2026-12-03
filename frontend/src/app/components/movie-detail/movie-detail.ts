import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Movie, TmdbCountryWatchProviders, TmdbMovieDetails } from '../../models/movie.model';
import { MovieService } from '../../services/movie.service';
import { TmdbService } from '../../services/tmdb.service';

const TMDB_ROUTE_PATTERN = /^tmdb-([1-9]\d*)$/;
const YOUTUBE_KEY_PATTERN = /^[A-Za-z0-9_-]{6,32}$/;

@Component({
  selector: 'app-movie-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './movie-detail.html',
  styleUrl: './movie-detail.css',
})
export class MovieDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private sanitizer = inject(DomSanitizer);
  movieService = inject(MovieService);
  private tmdbService = inject(TmdbService);

  isTmdbMode = signal<boolean>(false);
  vaultMovie = signal<Movie | null>(null);
  tmdbDetails = signal<TmdbMovieDetails | null>(null);
  loading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  savingToVault = signal<boolean>(false);
  vaultActionFeedback = signal<string | null>(null);

  readonly validTrailerKey = computed<string | null>(() => {
    const key = (this.tmdbService.extractTrailerKey(this.tmdbDetails()) || '').trim();
    return YOUTUBE_KEY_PATTERN.test(key) ? key : null;
  });

  readonly safeEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const key = this.validTrailerKey();
    if (!key) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube.com/embed/${key}?rel=0`
    );
  });

  readonly watchUrl = computed<string>(() => {
    if (this.isTmdbMode()) {
      const key = this.validTrailerKey();
      return key ? `https://www.youtube.com/watch?v=${key}` : '';
    }
    const m = this.vaultMovie();
    return m?.trailerUrl || m?.trailer || '';
  });

  readonly phProviders = computed<TmdbCountryWatchProviders | null>(() => {
    return this.tmdbService.extractWatchProviders(this.tmdbDetails(), 'PH');
  });

  readonly hasAnyPhProvider = computed<boolean>(() => {
    const p = this.phProviders();
    if (!p) return false;
    return Boolean(
      p.flatrate?.length ||
        p.rent?.length ||
        p.buy?.length ||
        p.ads?.length ||
        p.free?.length ||
        p.link
    );
  });

  // Duplicate check strictly uses tmdbId so distinct movies sharing a title are not blocked
  readonly alreadyInVault = computed<boolean>(() => {
    const tmdb = this.tmdbDetails();
    if (!tmdb) return false;
    return this.movieService.movies().some((m) => m.tmdbId === tmdb.id);
  });

  ngOnInit(): void {
    this.movieService.loadMovies();
    const rawId = String(this.route.snapshot.paramMap.get('id') || '').trim();
    if (!rawId) {
      this.errorMessage.set('Missing movie identifier.');
      return;
    }

    if (rawId.startsWith('tmdb-')) {
      const match = TMDB_ROUTE_PATTERN.exec(rawId);
      if (!match) {
        this.isTmdbMode.set(true);
        this.errorMessage.set('Invalid TMDB movie identifier.');
        return;
      }
      this.loadTmdbItem(Number(match[1]));
      return;
    }

    this.loadVaultItem(rawId);
  }

  private loadTmdbItem(tmdbId: number): void {
    this.isTmdbMode.set(true);
    this.loading.set(true);
    this.errorMessage.set(null);

    this.tmdbService.getMovieDetails(tmdbId).subscribe({
      next: (details) => {
        this.tmdbDetails.set(details);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.errorMessage.set(err.message || 'Unable to load TMDB movie details.');
        this.loading.set(false);
      },
    });
  }

  private loadVaultItem(id: string): void {
    this.isTmdbMode.set(false);
    this.loading.set(true);
    this.errorMessage.set(null);

    this.movieService.getMovieById(id).subscribe({
      next: (res) => {
        const movie = res && 'data' in res ? res.data : (res as Movie);
        this.vaultMovie.set(movie || null);
        if (!movie) {
          this.errorMessage.set('Movie not found in the vault.');
        }
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Movie not found in the vault.');
        this.loading.set(false);
      },
    });
  }

  saveTmdbMovieToVault(): void {
    const details = this.tmdbDetails();
    if (!details || this.savingToVault() || this.alreadyInVault()) return;

    this.savingToVault.set(true);
    this.vaultActionFeedback.set(null);

    const mapped = this.tmdbService.mapToVaultMovie(details, 'Trending');
    this.movieService.addMovie(mapped).subscribe({
      next: () => {
        this.savingToVault.set(false);
        this.vaultActionFeedback.set(`"${details.title}" was saved to your Movie Vault.`);
        this.movieService.loadMovies();
      },
      error: () => {
        this.savingToVault.set(false);
        this.vaultActionFeedback.set('Could not save this movie to the vault.');
      },
    });
  }

  toggleVaultWatchlist(movie: Movie): void {
    this.movieService.toggleWatchlist(movie);
  }

  deleteVaultMovie(): void {
    const movie = this.vaultMovie();
    if (!movie?._id) return;

    this.movieService.deleteMovie(movie._id).subscribe({
      next: () => {
        this.movieService.loadMovies();
        this.router.navigate(['/browse']);
      },
      error: () => {
        this.errorMessage.set('Failed to delete movie from the vault.');
      },
    });
  }

  getPoster(path: string | null | undefined): string {
    return this.tmdbService.getPosterUrl(path, 'w500');
  }
}