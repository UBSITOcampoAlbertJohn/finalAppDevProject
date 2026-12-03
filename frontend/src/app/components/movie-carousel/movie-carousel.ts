import { Component, ElementRef, computed, inject, input, output, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Movie, TmdbMovieResult, TmdbShelfState } from '../../models/movie.model';
import { TmdbService } from '../../services/tmdb.service';

export type CarouselItem = Movie | TmdbMovieResult;

export interface CarouselCardDisplay {
  key: string;
  title: string;
  yearOrDate: string;
  ratingText: string;
  posterUrl: string;
  detailRoute: string[];
  isTmdb: boolean;
  tmdbId?: number;
  raw: CarouselItem;
}

@Component({
  selector: 'app-movie-carousel',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './movie-carousel.html',
  styleUrl: './movie-carousel.css',
})
export class MovieCarouselComponent {
  private tmdbService = inject(TmdbService);

  title = input.required<string>();
  subtitle = input<string>('');
  movies = input<CarouselItem[]>([]);
  shelfState = input<TmdbShelfState | null>(null);
  emptyMessage = input<string>('No titles available in this shelf right now.');

  selectMovie = output<CarouselItem>();

  trackContainer = viewChild<ElementRef<HTMLElement>>('scrollTrack');

  skeletonIndices = [0, 1, 2, 3, 4, 5, 6];

  isLoading = computed(() => Boolean(this.shelfState()?.loading));
  errorMessage = computed(() => this.shelfState()?.error ?? null);

  cards = computed<CarouselCardDisplay[]>(() => {
    const state = this.shelfState();
    const rawList: CarouselItem[] = state ? state.items : this.movies();
    return (rawList || []).map((item, idx) => this.toDisplayCard(item, idx));
  });

  scrollByAmount(direction: -1 | 1): void {
    const el = this.trackContainer()?.nativeElement;
    if (!el) return;
    const step = Math.max(280, Math.floor(el.clientWidth * 0.8));
    el.scrollBy({
      left: direction * step,
      behavior: 'smooth',
    });
  }

  onCardActivate(card: CarouselCardDisplay): void {
    this.selectMovie.emit(card.raw);
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (!img) return;
    const fallback = this.tmdbService.getPosterUrl(null, 'w500');
    if (img.src !== fallback) {
      img.src = fallback;
    }
  }

  private toDisplayCard(item: CarouselItem, index: number): CarouselCardDisplay {
    const isTmdbItem = 'vote_average' in item || 'release_date' in item;

    if (isTmdbItem) {
      const tmdb = item as TmdbMovieResult;
      const year = tmdb.release_date ? tmdb.release_date.slice(0, 4) : '';
      const rating =
        typeof tmdb.vote_average === 'number' && tmdb.vote_average > 0
          ? tmdb.vote_average.toFixed(1)
          : '';
      const hasValidId = Number.isInteger(tmdb.id) && tmdb.id > 0;

      return {
        key: `tmdb-${tmdb.id}-${index}`,
        title: tmdb.title || 'Untitled',
        yearOrDate: year || tmdb.release_date || '',
        ratingText: rating,
        posterUrl: this.tmdbService.getPosterUrl(tmdb.poster_path, 'w500'),
        detailRoute: hasValidId ? ['/movie', `tmdb-${tmdb.id}`] : ['/browse'],
        isTmdb: true,
        tmdbId: hasValidId ? tmdb.id : undefined,
        raw: item,
      };
    }

    const vault = item as Movie;
    const yearText = vault.releaseYear
      ? String(vault.releaseYear)
      : vault.releaseDate
        ? vault.releaseDate.slice(0, 4)
        : '';
    const ratingText =
      typeof vault.rating === 'number' && vault.rating > 0 ? vault.rating.toFixed(1) : '';
    const routeId =
      vault._id ||
      (typeof vault.tmdbId === 'number' && Number.isInteger(vault.tmdbId) && vault.tmdbId > 0
        ? `tmdb-${vault.tmdbId}`
        : '');

    return {
      key: `vault-${vault._id || vault.tmdbId || index}-${index}`,
      title: vault.title || 'Untitled',
      yearOrDate: yearText,
      ratingText: ratingText,
      posterUrl: this.tmdbService.getPosterUrl(vault.posterUrl || null, 'w500'),
      detailRoute: routeId ? ['/movie', routeId] : ['/browse'],
      isTmdb: false,
      tmdbId: vault.tmdbId,
      raw: item,
    };
  }
}