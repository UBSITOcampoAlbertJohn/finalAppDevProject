import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Movie, MovieCategory, MovieStatus } from '../../models/movie.model';
import { ApiResponse, MovieService } from '../../services/movie.service';

function nonEmptyCommaListValidator(control: AbstractControl): ValidationErrors | null {
  const raw = String(control.value ?? '');
  const items = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? null : { requiredList: true };
}

@Component({
  selector: 'app-vault-manager',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './vault-manager.html',
  styleUrl: './vault-manager.css',
})
export class VaultManagerComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  movieService = inject(MovieService);

  readonly categories: MovieCategory[] = [
    'Trending',
    'Top Rated',
    'Now Playing',
    'Coming Soon',
    'Featured',
  ];
  readonly statuses: MovieStatus[] = ['Published', 'Draft'];

  editingId = signal<string | null>(null);
  searchQuery = signal<string>('');
  selectedCategoryFilter = signal<string>('All');
  submitting = signal<boolean>(false);
  statusMessage = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  movieForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.pattern(/\S+/)]],
    director: ['', [Validators.required, Validators.pattern(/\S+/)]],
    releaseDate: [this.defaultDate(), [Validators.required]],
    genreInput: ['Sci-Fi', [Validators.required, nonEmptyCommaListValidator]],
    rating: [8, [Validators.required, Validators.min(0), Validators.max(10)]],
    duration: [120, [Validators.required, Validators.min(1)]],
    castInput: [''],
    posterUrl: [
      'https://placehold.co/500x750/20242A/FFC400?text=Movie+Vault',
      [Validators.required, Validators.pattern(/\S+/)],
    ],
    description: ['', [Validators.required, Validators.pattern(/\S+/)]],
    category: ['Featured' as MovieCategory, [Validators.required]],
    status: ['Published' as MovieStatus, [Validators.required]],
    watched: [false],
  });

  filteredMovies = computed<Movie[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategoryFilter();

    return this.movieService.movies().filter((m) => {
      const matchesCat = cat === 'All' || (m.category || 'Featured') === cat;
      if (!matchesCat) return false;
      if (!query) return true;

      const titleMatch = (m.title || '').toLowerCase().includes(query);
      const directorMatch = (m.director || '').toLowerCase().includes(query);
      const genreMatch = this.toStringArray(m.genre).some((g) =>
        g.toLowerCase().includes(query)
      );
      return titleMatch || directorMatch || genreMatch;
    });
  });

  totalWatchedCount = computed<number>(
    () => this.movieService.movies().filter((m) => Boolean(m.watched)).length
  );

  ngOnInit(): void {
    this.movieService.loadMovies();

    const editId = this.route.snapshot.queryParamMap.get('edit');
    if (editId) {
      this.movieService.getMovieById(editId).subscribe({
        next: (res) => {
          const movie = this.unwrapMovie(res);
          if (movie) this.startEdit(movie);
        },
        error: () => {
          this.statusMessage.set({
            type: 'error',
            text: 'Could not load movie details for editing.',
          });
        },
      });
    }
  }

  toStringArray(value: string | string[] | undefined): string[] {
    if (!value) return [];
    if (Array.isArray(value)) {
      return value.map((v) => String(v).trim()).filter(Boolean);
    }
    return String(value)
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }

  formatGenres(genre: string | string[] | undefined): string {
    return this.toStringArray(genre).join(', ');
  }

  startEdit(movie: Movie): void {
    this.statusMessage.set(null);
    this.editingId.set(movie._id || null);

    const safeCategory: MovieCategory = this.categories.includes(movie.category)
      ? movie.category
      : 'Featured';
    const safeStatus: MovieStatus = this.statuses.includes(movie.status)
      ? movie.status
      : 'Published';

    this.movieForm.patchValue({
      title: movie.title || '',
      director: movie.director || '',
      releaseDate: movie.releaseDate
        ? String(movie.releaseDate).slice(0, 10)
        : this.defaultDate(),
      genreInput: this.formatGenres(movie.genre),
      rating: Number(movie.rating ?? 8),
      duration: Number(movie.duration) || 120,
      castInput: this.toStringArray(movie.cast).join(', '),
      posterUrl:
        movie.posterUrl ||
        'https://placehold.co/500x750/20242A/FFC400?text=Movie+Vault',
      description: movie.description || movie.synopsis || '',
      category: safeCategory,
      status: safeStatus,
      watched: Boolean(movie.watched),
    });
  }

  resetForm(): void {
    this.editingId.set(null);
    this.movieForm.reset({
      title: '',
      director: '',
      releaseDate: this.defaultDate(),
      genreInput: 'Sci-Fi',
      rating: 8,
      duration: 120,
      castInput: '',
      posterUrl: 'https://placehold.co/500x750/20242A/FFC400?text=Movie+Vault',
      description: '',
      category: 'Featured',
      status: 'Published',
      watched: false,
    });
  }

  onSubmit(): void {
    this.statusMessage.set(null);

    if (this.movieForm.invalid) {
      this.movieForm.markAllAsTouched();
      this.statusMessage.set({
        type: 'error',
        text: 'Please fix the highlighted validation errors before submitting.',
      });
      return;
    }

    const raw = this.movieForm.getRawValue();
    const genres = this.toStringArray(raw.genreInput);
    if (genres.length === 0) {
      this.movieForm.controls.genreInput.setErrors({ requiredList: true });
      this.movieForm.controls.genreInput.markAsTouched();
      return;
    }

    const payload: Movie = {
      title: raw.title.trim(),
      director: raw.director.trim(),
      releaseDate: raw.releaseDate,
      genre: genres,
      rating: Number(raw.rating),
      duration: Number(raw.duration),
      cast: this.toStringArray(raw.castInput),
      posterUrl: raw.posterUrl.trim(),
      description: raw.description.trim(),
      category: raw.category,
      status: raw.status,
      watched: Boolean(raw.watched),
    };

    this.submitting.set(true);
    const id = this.editingId();

    if (id) {
      this.movieService.updateMovie(id, payload).subscribe({
        next: () => {
          this.submitting.set(false);
          this.movieService.loadMovies();
          this.resetForm();
          this.statusMessage.set({
            type: 'success',
            text: 'Movie updated in vault.',
          });
        },
        error: (err) => {
          this.submitting.set(false);
          this.statusMessage.set({
            type: 'error',
            text: this.getErrorMessage(err, 'Failed to update movie.'),
          });
        },
      });
    } else {
      this.movieService.addMovie(payload).subscribe({
        next: () => {
          this.submitting.set(false);
          this.movieService.loadMovies();
          this.resetForm();
          this.statusMessage.set({
            type: 'success',
            text: 'Movie added to vault.',
          });
        },
        error: (err) => {
          this.submitting.set(false);
          this.statusMessage.set({
            type: 'error',
            text: this.getErrorMessage(err, 'Failed to add movie.'),
          });
        },
      });
    }
  }

  toggleQuickWatched(movie: Movie): void {
    if (!movie._id) return;
    this.movieService.updateMovie(movie._id, { watched: !movie.watched }).subscribe({
      next: () => this.movieService.loadMovies(),
      error: (err) =>
        this.statusMessage.set({
          type: 'error',
          text: this.getErrorMessage(err, 'Failed to toggle watched status.'),
        }),
    });
  }

  deleteMovie(id?: string): void {
    if (!id) return;
    if (!confirm('Delete this movie from the vault?')) return;

    this.movieService.deleteMovie(id).subscribe({
      next: () => {
        if (this.editingId() === id) this.resetForm();
        this.movieService.loadMovies();
        this.statusMessage.set({
          type: 'success',
          text: 'Movie removed from vault.',
        });
      },
      error: (err) =>
        this.statusMessage.set({
          type: 'error',
          text: this.getErrorMessage(err, 'Failed to delete movie.'),
        }),
    });
  }

  private defaultDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private unwrapMovie(res: Movie | ApiResponse<Movie> | undefined): Movie | null {
    if (!res) return null;
    if ('title' in res && res.title) return res;
    if ('data' in res && res.data) return res.data;
    return null;
  }

  private getErrorMessage(err: unknown, fallback: string): string {
    const payload = (err as { error?: { message?: string; errors?: string[] } })?.error;
    if (payload?.errors?.length) {
      return `${payload.message || 'Validation failed'}: ${payload.errors.join(', ')}`;
    }
    return payload?.message || fallback;
  }
}