import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Movie, MovieCategory, MovieStatus } from '../models/movie.model';

export type { Movie, MovieCategory, MovieStatus };

export interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

@Injectable({
  providedIn: 'root',
})
export class MovieService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/movies`;

  movies = signal<Movie[]>([]);
  watchlistIds = signal<string[]>([]);
  searchTerm = signal<string>('');
  loading = signal<boolean>(false);
  error = signal<string | null>(null);

  savedMovieIds = computed(() => this.watchlistIds());

  fetchMovies(): void {
    this.loading.set(true);
    this.error.set(null);

    this.http.get<Movie[] | ApiResponse<Movie[]>>(this.apiUrl).subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : res.data ?? [];
        this.movies.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load movies.');
        this.loading.set(false);
      },
    });
  }

  loadMovies(): void {
    this.fetchMovies();
  }

  getMovieById(id: string): Observable<Movie | ApiResponse<Movie>> {
    return this.http.get<Movie | ApiResponse<Movie>>(`${this.apiUrl}/${id}`);
  }

  addMovie(movie: Movie): Observable<Movie | ApiResponse<Movie>> {
    return this.http.post<Movie | ApiResponse<Movie>>(this.apiUrl, movie).pipe(
      tap(() => this.fetchMovies())
    );
  }

  updateMovie(id: string, changes: Partial<Movie>): Observable<Movie | ApiResponse<Movie>> {
    return this.http.put<Movie | ApiResponse<Movie>>(`${this.apiUrl}/${id}`, changes).pipe(
      tap(() => this.fetchMovies())
    );
  }

  deleteMovie(id: string): Observable<unknown> {
    return this.http.delete(`${this.apiUrl}/${id}`).pipe(
      tap(() => {
        this.movies.update((list) => list.filter((m) => m._id !== id));
        this.watchlistIds.update((ids) => ids.filter((savedId) => savedId !== id));
      })
    );
  }

  isInWatchlist(movieId: string): boolean {
    return this.watchlistIds().includes(movieId);
  }

  toggleWatchlist(movie: Movie): void {
    const id = movie._id;
    if (!id) return;

    this.watchlistIds.update((ids) =>
      ids.includes(id) ? ids.filter((savedId) => savedId !== id) : [...ids, id]
    );
  }
}