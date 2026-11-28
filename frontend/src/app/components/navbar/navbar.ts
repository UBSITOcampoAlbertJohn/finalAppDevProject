import { Component, HostListener, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MovieService } from '../../services/movie.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, FormsModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css'
})
export class NavbarComponent {
  movieService = inject(MovieService);
  private router = inject(Router);

  isScrolled = signal<boolean>(false);
  searchOpen = signal<boolean>(false);
  mobileMenuOpen = signal<boolean>(false);

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.isScrolled.set(window.scrollY > 24);
  }

  toggleSearch(): void {
    this.searchOpen.update((v) => !v);
  }

  onSearchInput(value: string): void {
    this.movieService.searchTerm.set(value);
    if (this.router.url !== '/browse' && !this.router.url.startsWith('/browse#')) {
      this.router.navigate(['/browse']);
    }
  }

  clearSearch(): void {
    this.movieService.searchTerm.set('');
  }

  scrollToSection(fragment: string): void {
    this.mobileMenuOpen.set(false);
    this.router.navigate(['/browse'], { fragment }).then(() => {
      setTimeout(() => {
        const el = document.getElementById(fragment);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    });
  }
}