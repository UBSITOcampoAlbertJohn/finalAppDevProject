export type MovieCategory =
  | 'Trending'
  | 'Top Rated'
  | 'Now Playing'
  | 'Coming Soon'
  | 'Featured'
  | 'Action'
  | 'Comedy'
  | 'Drama'
  | 'Sci-Fi'
  | string;

export type MovieStatus = 'Published' | 'Draft' | 'Available' | 'Upcoming' | 'Archived' | string;

export interface Movie {
  _id?: string;
  tmdbId?: number;
  source?: 'vault' | 'tmdb';
  title: string;
  description?: string;
  synopsis?: string;
  releaseDate?: string;
  releaseYear?: number;
  genre: string | string[];
  rating: number;
  duration: number | string;
  director?: string;
  cast: string[];
  posterUrl?: string;
  backdropUrl?: string;
  trailerUrl?: string;
  trailer?: string;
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

export type TmdbGenreId = 28 | 27 | 53 | 878 | 35;

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbMovieResult {
  id: number;
  title: string;
  original_title?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  genre_ids?: number[];
  adult?: boolean;
  original_language?: string;
  video?: boolean;
}

export interface TmdbPagedResponse {
  page: number;
  results: TmdbMovieResult[];
  total_pages: number;
  total_results: number;
}

export interface TmdbVideo {
  id: string;
  iso_639_1?: string;
  iso_3166_1?: string;
  key: string;
  name: string;
  site: string;
  size?: number;
  type: string;
  official?: boolean;
  published_at?: string;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  original_name?: string;
  character: string;
  profile_path: string | null;
  order?: number;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  original_name?: string;
  job: string;
  department: string;
  profile_path?: string | null;
}

export interface TmdbWatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority?: number;
}

export interface TmdbCountryWatchProviders {
  link?: string;
  flatrate?: TmdbWatchProvider[];
  rent?: TmdbWatchProvider[];
  buy?: TmdbWatchProvider[];
  ads?: TmdbWatchProvider[];
  free?: TmdbWatchProvider[];
}

export interface TmdbMovieDetails extends TmdbMovieResult {
  runtime: number | null;
  tagline?: string | null;
  status?: string;
  budget?: number;
  revenue?: number;
  homepage?: string | null;
  imdb_id?: string | null;
  genres: TmdbGenre[];
  production_companies?: {
    id: number;
    name: string;
    logo_path: string | null;
    origin_country: string;
  }[];
  videos?: {
    results: TmdbVideo[];
  };
  credits?: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  similar?: TmdbPagedResponse;
  recommendations?: TmdbPagedResponse;
  'watch/providers'?: {
    results: Record<string, TmdbCountryWatchProviders>;
  };
}

export interface TmdbProxyResponse<T> {
  success: boolean;
  window?: 'day' | 'week' | string;
  region?: string;
  genreIds?: number[];
  releaseWindow?: {
    from: string;
    to: string;
  };
  code?: string;
  message?: string;
  data: T;
}

export interface TmdbShelfState {
  items: TmdbMovieResult[];
  page: number;
  totalPages: number;
  totalResults: number;
  loading: boolean;
  error: string | null;
}