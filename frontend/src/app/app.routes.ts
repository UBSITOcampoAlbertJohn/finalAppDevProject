import { Routes } from '@angular/router';
import { BrowseVaultComponent } from './components/browse-vault/browse-vault';
import { MovieDetailComponent } from './components/movie-detail/movie-detail';
import { VaultManagerComponent } from './components/vault-manager/vault-manager';

export const routes: Routes = [
  { path: '', redirectTo: 'browse', pathMatch: 'full' },
  { path: 'browse', component: BrowseVaultComponent },
  { path: 'movie/:id', component: MovieDetailComponent },
  { path: 'manage', component: VaultManagerComponent },
  { path: '**', redirectTo: 'browse' }
];