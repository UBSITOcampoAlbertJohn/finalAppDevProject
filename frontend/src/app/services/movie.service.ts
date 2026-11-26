import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse, Movie } from '../models/movie.model';

@Injectable({
  providedIn: 'root'
})
export class MovieService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:4200/api/movies';

  movies = signal<Movie[]>([]);

  loadMovies(): void {
    this.http.get<ApiResponse<Movie[]> | Movie[]>(this.apiUrl).subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : res.data || [];
        this.movies.set(list);
      },
      error: (err) => console.error('Failed to load movies:', err)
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
}