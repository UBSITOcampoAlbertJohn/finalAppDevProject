import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse, Movie } from '../models/movie.model';

const WATCHLIST_STORAGE_KEY = 'movie_vault_watchlist_ids';

@Injectable({
  providedIn: 'root'
})
export class MovieService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:4200/api/movies';

  movies = signal<Movie[]>([]);
  loading = signal<boolean>(false);
  searchTerm = signal<string>('');
  watchlistIds = signal<string[]>(this.readStoredWatchlist());

  watchlistMovies = computed(() => {
    const ids = new Set(this.watchlistIds());
    return this.movies().filter((m) => (m._id && ids.has(m._id)) || !!m.watched);
  });

  loadMovies(): void {
    this.loading.set(true);
    this.http.get<ApiResponse<Movie[]> | Movie[]>(this.apiUrl).subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : res.data || [];
        this.movies.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load movies:', err);
        this.loading.set(false);
      }
    });
  }

  getMovieById(id: string): Observable<ApiResponse<Movie> | Movie> {
    return this.http.get<ApiResponse<Movie> | Movie>(`${this.apiUrl}/${id}`);
  }

  addMovie(movie: Partial<Movie>): Observable<ApiResponse<Movie> | Movie> {
    return this.http.post<ApiResponse<Movie> | Movie>(this.apiUrl, movie);
  }

  updateMovie(id: string, movie: Partial<Movie>): Observable<ApiResponse<Movie> | Movie> {
    return this.http.put<ApiResponse<Movie> | Movie>(`${this.apiUrl}/${id}`, movie);
  }

  deleteMovie(id: string): Observable<unknown> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  isInWatchlist(movie: Movie): boolean {
    if (movie._id && this.watchlistIds().includes(movie._id)) {
      return true;
    }
    return !!movie.watched;
  }

  toggleWatchlist(movie: Movie): void {
    const id = movie._id;
    if (!id) return;

    const current = this.watchlistIds();
    const exists = current.includes(id);
    const updated = exists ? current.filter((item) => item !== id) : [...current, id];

    this.watchlistIds.set(updated);
    this.saveStoredWatchlist(updated);
  }

  private readStoredWatchlist(): string[] {
    try {
      const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  }

  private saveStoredWatchlist(ids: string[]): void {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Ignore storage quota errors
    }
  }
}