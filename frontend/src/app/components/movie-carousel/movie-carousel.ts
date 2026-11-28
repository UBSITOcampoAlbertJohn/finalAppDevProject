import { Component, ElementRef, ViewChild, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Movie } from '../../models/movie.model';

@Component({
  selector: 'app-movie-carousel',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './movie-carousel.html',
  styleUrl: './movie-carousel.css'
})
export class MovieCarouselComponent {
  title = input.required<string>();
  subtitle = input<string>('');
  sectionId = input<string>('');
  movies = input<Movie[]>([]);
  watchlistIds = input<string[]>([]);
  emptyMessage = input<string>('No movies in this shelf yet.');

  playTrailer = output<Movie>();
  toggleWatchlist = output<Movie>();

  @ViewChild('track') trackRef?: ElementRef<HTMLDivElement>;

  scrollLeft(): void {
    const el = this.trackRef?.nativeElement;
    if (!el) return;
    el.scrollBy({ left: -Math.max(el.clientWidth * 0.78, 320), behavior: 'smooth' });
  }

  scrollRight(): void {
    const el = this.trackRef?.nativeElement;
    if (!el) return;
    el.scrollBy({ left: Math.max(el.clientWidth * 0.78, 320), behavior: 'smooth' });
  }

  isSaved(movie: Movie): boolean {
    return (!!movie._id && this.watchlistIds().includes(movie._id)) || !!movie.watched;
  }

  onTrailerClick(event: Event, movie: Movie): void {
    event.preventDefault();
    event.stopPropagation();
    this.playTrailer.emit(movie);
  }

  onWatchlistClick(event: Event, movie: Movie): void {
    event.preventDefault();
    event.stopPropagation();
    this.toggleWatchlist.emit(movie);
  }

  onPosterError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = 'https://placehold.co/400x600/20242A/FFC400?text=Movie+Vault';
  }
}