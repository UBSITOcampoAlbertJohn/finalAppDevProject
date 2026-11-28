import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MovieService } from '../../services/movie.service';
import { Movie } from '../../models/movie.model';

@Component({
  selector: 'app-movie-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './movie-detail.html',
  styleUrl: './movie-detail.css'
})
export class MovieDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private sanitizer = inject(DomSanitizer);
  movieService = inject(MovieService);

  movie = signal<Movie | null>(null);
  loading = signal(true);
  inWatchlist = signal(false);
  showTrailer = signal(false);

  private readonly WATCHLIST_KEY = 'movie_vault_watchlist';

  formattedDuration = computed(() => {
    const mins = this.movie()?.duration;
    if (!mins) return null;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  });

  releaseYear = computed(() => {
    const raw = this.movie()?.releaseDate;
    return raw ? new Date(raw).getFullYear() : '';
  });

  trailerEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const m = this.movie() as (Movie & { trailerUrl?: string }) | null;
    const rawUrl = m?.trailerUrl;
    if (!rawUrl) return null;

    const ytMatch = rawUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?/]+)/);
    const embed = ytMatch ? `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1` : rawUrl;
    return this.sanitizer.bypassSecurityTrustResourceUrl(embed);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.movieService.getMovieById(id).subscribe({
        next: (res) => {
          const data = 'data' in res ? res.data : res;
          this.movie.set(data);
          this.syncWatchlistState(data?._id);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
        }
      });
    } else {
      this.loading.set(false);
    }
  }

  private getStoredWatchlist(): string[] {
    try {
      return JSON.parse(localStorage.getItem(this.WATCHLIST_KEY) || '[]');
    } catch {
      return [];
    }
  }

  private syncWatchlistState(id?: string): void {
    if (!id) return;
    this.inWatchlist.set(this.getStoredWatchlist().includes(id));
  }

  toggleWatchlist(): void {
    const current = this.movie();
    if (!current?._id) return;

    const list = this.getStoredWatchlist();
    const exists = list.includes(current._id);
    const updated = exists ? list.filter((item) => item !== current._id) : [...list, current._id];

    localStorage.setItem(this.WATCHLIST_KEY, JSON.stringify(updated));
    this.inWatchlist.set(!exists);
  }

  toggleWatched(): void {
    const current = this.movie();
    if (!current?._id) return;

    const nextWatched = !current.watched;
    this.movieService.updateMovie(current._id, { watched: nextWatched }).subscribe({
      next: () => {
        this.movie.set({ ...current, watched: nextWatched });
      }
    });
  }

  openTrailer(): void {
    if (this.trailerEmbedUrl()) {
      this.showTrailer.set(true);
    }
  }

  closeTrailer(): void {
    this.showTrailer.set(false);
  }

  deleteMovie(): void {
    const current = this.movie();
    if (!current?._id) return;

    if (confirm(`Remove "${current.title}" from your vault?`)) {
      this.movieService.deleteMovie(current._id).subscribe(() => {
        this.router.navigate(['/browse']);
      });
    }
  }
}