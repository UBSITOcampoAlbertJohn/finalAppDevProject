import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MovieService } from '../../services/movie.service';
import { Movie, MovieCategory, MovieStatus } from '../../models/movie.model';

@Component({
  selector: 'app-vault-manager',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './vault-manager.html',
  styleUrl: './vault-manager.css'
})
export class VaultManagerComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  movieService = inject(MovieService);

  editingId = signal<string | null>(null);
  searchQuery = signal<string>('');
  selectedCategoryFilter = signal<string>('All');

  readonly categories: MovieCategory[] = ['Featured', 'Trending', 'Top Rated'];
  readonly statuses: MovieStatus[] = ['Published', 'Draft'];

  movieForm = this.fb.nonNullable.group({
    title: ['', Validators.required],
    director: ['', Validators.required],
    releaseDate: ['2024-01-01', Validators.required],
    genreInput: ['Sci-Fi', Validators.required],
    rating: [8, [Validators.required, Validators.min(1), Validators.max(10)]],
    duration: [120, [Validators.required, Validators.min(1)]],
    castInput: [''],
    posterUrl: [''],
    description: ['', Validators.required],
    category: ['Featured' as MovieCategory, Validators.required],
    status: ['Published' as MovieStatus, Validators.required],
    watched: [false]
  });

  filteredMovies = computed(() => {
    const movies = this.movieService.movies();
    const query = this.searchQuery().toLowerCase().trim();
    const cat = this.selectedCategoryFilter();

    return movies.filter((m) => {
      const matchesCat = cat === 'All' || m.category === cat;
      const matchesQuery =
        !query ||
        m.title.toLowerCase().includes(query) ||
        m.director.toLowerCase().includes(query) ||
        (m.genre || []).some((g) => g.toLowerCase().includes(query));
      return matchesCat && matchesQuery;
    });
  });

  totalWatchedCount = computed(() => this.movieService.movies().filter((m) => m.watched).length);

  ngOnInit(): void {
    this.movieService.loadMovies();

    const editId = this.route.snapshot.queryParamMap.get('edit');
    if (editId) {
      this.movieService.getMovieById(editId).subscribe((res) => {
        const movie = 'data' in res ? res.data : res;
        if (movie) this.startEdit(movie);
      });
    }
  }

  onSubmit(): void {
    if (this.movieForm.invalid) {
      this.movieForm.markAllAsTouched();
      return;
    }

    const raw = this.movieForm.getRawValue();
    const payload: Partial<Movie> = {
      title: raw.title,
      director: raw.director,
      releaseDate: raw.releaseDate,
      genre: raw.genreInput.split(',').map((g) => g.trim()).filter(Boolean),
      rating: raw.rating,
      duration: raw.duration,
      cast: raw.castInput.split(',').map((c) => c.trim()).filter(Boolean),
      posterUrl: raw.posterUrl,
      description: raw.description,
      category: raw.category,
      status: raw.status,
      watched: raw.watched
    };

    const id = this.editingId();
    if (id) {
      this.movieService.updateMovie(id, payload).subscribe(() => {
        this.movieService.loadMovies();
        this.resetForm();
      });
    } else {
      this.movieService.addMovie(payload).subscribe(() => {
        this.movieService.loadMovies();
        this.resetForm();
      });
    }
  }

  startEdit(movie: Movie): void {
    this.editingId.set(movie._id || null);
    this.movieForm.patchValue({
      title: movie.title,
      director: movie.director,
      releaseDate: movie.releaseDate ? movie.releaseDate.slice(0, 10) : '2024-01-01',
      genreInput: (movie.genre || []).join(', '),
      rating: movie.rating,
      duration: movie.duration || 120,
      castInput: (movie.cast || []).join(', '),
      posterUrl: movie.posterUrl || '',
      description: movie.description || movie.synopsis || '',
      category: movie.category || 'Featured',
      status: movie.status || 'Published',
      watched: !!movie.watched
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  toggleQuickWatched(movie: Movie): void {
    if (!movie._id) return;
    this.movieService.updateMovie(movie._id, { watched: !movie.watched }).subscribe(() => {
      this.movieService.loadMovies();
    });
  }

  deleteMovie(id?: string): void {
    if (!id) return;
    if (confirm('Delete this movie from the vault?')) {
      this.movieService.deleteMovie(id).subscribe(() => {
        if (this.editingId() === id) this.resetForm();
        this.movieService.loadMovies();
      });
    }
  }

  resetForm(): void {
    this.editingId.set(null);
    this.movieForm.reset({
      title: '',
      director: '',
      releaseDate: '2024-01-01',
      genreInput: 'Sci-Fi',
      rating: 8,
      duration: 120,
      castInput: '',
      posterUrl: '',
      description: '',
      category: 'Featured',
      status: 'Published',
      watched: false
    });
  }
}