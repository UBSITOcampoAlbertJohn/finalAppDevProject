import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MovieService } from '../../services/movie.service';

@Component({
  selector: 'app-browse-vault',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './browse-vault.html',
  styleUrl: './browse-vault.css'
})
export class BrowseVaultComponent implements OnInit {
  movieService = inject(MovieService);

  searchQuery = signal('');
  selectedGenre = signal('All');
  selectedStatus = signal('All');

  genres = computed(() => {
    const all = this.movieService.movies().flatMap(m => m.genre || []);
    return ['All', ...Array.from(new Set(all))];
  });

  filteredMovies = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const genre = this.selectedGenre();
    const status = this.selectedStatus();

    return this.movieService.movies().filter(movie => {
      const matchesQuery =
        !query ||
        movie.title.toLowerCase().includes(query) ||
        movie.director.toLowerCase().includes(query);
      const matchesGenre = genre === 'All' || (movie.genre || []).includes(genre);
      const matchesStatus =
        status === 'All' ||
        (status === 'Watched' && !!movie.watched) ||
        (status === 'Watchlist' && !movie.watched);

      return matchesQuery && matchesGenre && matchesStatus;
    });
  });

  ngOnInit(): void {
    this.movieService.loadMovies();
  }
}