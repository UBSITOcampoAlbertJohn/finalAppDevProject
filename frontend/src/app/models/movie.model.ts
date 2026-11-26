export type MovieCategory = 'Trending' | 'Top Rated' | 'Now Playing' | 'Coming Soon' | 'Featured';
export type MovieStatus = 'Published' | 'Draft';

export interface Movie {
  _id?: string;
  title: string;
  description: string;
  synopsis?: string;
  releaseDate: string;
  releaseYear?: number;
  genre: string[];
  rating: number;
  duration: number;
  director: string;
  cast: string[];
  posterUrl: string;
  backdropUrl?: string;
  trailerUrl?: string;
  category: MovieCategory;
  status: MovieStatus;
  watched?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  count?: number;
  message?: string;
  data: T;
  errors?: string[];
}