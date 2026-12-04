import { Injectable, computed, inject, signal, WritableSignal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import {
  Observable,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Movie,
  TmdbCountryWatchProviders,
  TmdbGenreId,
  TmdbMovieDetails,
  TmdbMovieResult,
  TmdbPagedResponse,
  TmdbProxyResponse,
  TmdbShelfState,
} from '../models/movie.model';

export type {
  TmdbCountryWatchProviders,
  TmdbGenreId,
  TmdbMovieDetails,
  TmdbMovieResult,
  TmdbPagedResponse,
  TmdbProxyResponse,
  TmdbShelfState,
} from '../models/movie.model';

export const TMDB_GENRE_IDS = {
  ACTION: 28 as TmdbGenreId,
  HORROR: 27 as TmdbGenreId,
  THRILLER: 53 as TmdbGenreId,
  SCIENCE_FICTION: 878 as TmdbGenreId,
  COMEDY: 35 as TmdbGenreId,
} as const;

const SUPPORTED_GENRE_IDS = new Set<TmdbGenreId>([28, 27, 53, 878, 35]);

const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

function createEmptyShelf(): TmdbShelfState {
  return {
    items: [],
    page: 0,
    totalPages: 0,
    totalResults: 0,
    loading: false,
    error: null,
  };
}

@Injectable({
  providedIn: 'root',
})
export class TmdbService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiBaseUrl}/api/tmdb`;
  private cacheTtlMs = 3 * 60 * 1000;
  private pagedCache = new Map<string, CacheEntry<TmdbPagedResponse>>();
  private detailsCache = new Map<string, CacheEntry<TmdbMovieDetails>>();
  private inflightRequests = new Map<string, Observable<unknown>>();
  private searchQueries$ = new Subject<string>();
  private searchRequestSeq = 0;
  private shelfRequestSeq = new Map<string, number>();

  // Dedicated per-category shelf signals
  trendingTodayState = signal<TmdbShelfState>(createEmptyShelf());
  trendingWeekState = signal<TmdbShelfState>(createEmptyShelf());
  latestReleasesState = signal<TmdbShelfState>(createEmptyShelf());
  nowPlayingState = signal<TmdbShelfState>(createEmptyShelf());
  popularState = signal<TmdbShelfState>(createEmptyShelf());
  topRatedState = signal<TmdbShelfState>(createEmptyShelf());
  upcomingState = signal<TmdbShelfState>(createEmptyShelf());
  genreShelvesState = signal<Record<string, TmdbShelfState>>({});

  // Search signals
  searchQuery = signal<string>('');
  searchResults = signal<TmdbMovieResult[]>([]);
  searchPage = signal<number>(0);
  searchTotalPages = signal<number>(0);
  searchTotalResults = signal<number>(0);
  searchLoading = signal<boolean>(false);
  searchError = signal<string | null>(null);

  // Detail signals
  selectedMovieDetails = signal<TmdbMovieDetails | null>(null);
  detailsLoading = signal<boolean>(false);
  detailsError = signal<string | null>(null);

  // Convenience collection signals
  trendingToday = computed(() => this.trendingTodayState().items);
  trendingWeek = computed(() => this.trendingWeekState().items);
  trending = computed(() => this.trendingWeekState().items);
  latestReleases = computed(() => this.latestReleasesState().items);
  nowPlaying = computed(() => this.nowPlayingState().items);
  popular = computed(() => this.popularState().items);
  topRated = computed(() => this.topRatedState().items);
  upcoming = computed(() => this.upcomingState().items);

  anyLoading = computed(
    () =>
      this.trendingTodayState().loading ||
      this.trendingWeekState().loading ||
      this.latestReleasesState().loading ||
      this.nowPlayingState().loading ||
      this.popularState().loading ||
      this.topRatedState().loading ||
      this.upcomingState().loading
  );

  constructor() {
    this.searchQueries$
      .pipe(
        map((q) => (q || '').trim()),
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((query) => {
          const seq = ++this.searchRequestSeq;

          if (!query) {
            this.resetSearchState();
            return of(null);
          }

          this.searchLoading.set(true);
          this.searchError.set(null);

          return this.searchMovies(query, 1).pipe(
            map((res) => ({ seq, res })),
            catchError((err: Error) => {
              if (seq === this.searchRequestSeq) {
                this.searchError.set(err.message || 'Failed to search TMDB movies.');
                this.searchLoading.set(false);
              }
              return of(null);
            })
          );
        })
      )
      .subscribe((payload) => {
        if (!payload || payload.seq !== this.searchRequestSeq) return;
        const { res } = payload;
        this.searchResults.set(res.results || []);
        this.searchPage.set(res.page || 1);
        this.searchTotalPages.set(res.total_pages || 0);
        this.searchTotalResults.set(res.total_results || 0);
        this.searchLoading.set(false);
      });
  }

  // --- Dedicated Discovery Methods ---

  getTrendingDay(page = 1, region?: string, forceRefresh = false): Observable<TmdbPagedResponse> {
    return this.fetchPaged('/trending/day', page, region, forceRefresh);
  }

  getTrendingWeek(page = 1, region?: string, forceRefresh = false): Observable<TmdbPagedResponse> {
    return this.fetchPaged('/trending/week', page, region, forceRefresh);
  }

  getTrending(page = 1, region?: string, forceRefresh = false): Observable<TmdbPagedResponse> {
    return this.getTrendingWeek(page, region, forceRefresh);
  }

  getLatestReleases(page = 1, region?: string, forceRefresh = false): Observable<TmdbPagedResponse> {
    return this.fetchPaged('/latest-releases', page, region, forceRefresh);
  }

  getNowPlaying(page = 1, region?: string, forceRefresh = false): Observable<TmdbPagedResponse> {
    return this.fetchPaged('/now-playing', page, region, forceRefresh);
  }

  getPopular(page = 1, region?: string, forceRefresh = false): Observable<TmdbPagedResponse> {
    return this.fetchPaged('/popular', page, region, forceRefresh);
  }

  getTopRated(page = 1, region?: string, forceRefresh = false): Observable<TmdbPagedResponse> {
    return this.fetchPaged('/top-rated', page, region, forceRefresh);
  }

  getUpcoming(page = 1, region?: string, forceRefresh = false): Observable<TmdbPagedResponse> {
    return this.fetchPaged('/upcoming', page, region, forceRefresh);
  }

  getMoviesByGenre(
    genreIds: TmdbGenreId | readonly TmdbGenreId[] | string,
    page = 1,
    region?: string,
    forceRefresh = false
  ): Observable<TmdbPagedResponse> {
    const normalized = this.normalizeAndValidateGenres(genreIds);
    if (!normalized) {
      return throwError(
        () =>
          new Error(
            'Unsupported or invalid genre ID. Supported IDs: 28 (Action), 27 (Horror), 53 (Thriller), 878 (Sci-Fi), 35 (Comedy).'
          )
      );
    }

    const safePage = this.sanitizePage(page);
    const cacheKey = `genre:${normalized.paramValue}:page=${safePage}:region=${region || 'default'}`;

    return this.dedupePagedRequest(cacheKey, forceRefresh, () => {
      let params = new HttpParams()
        .set('genreIds', normalized.paramValue)
        .set('page', String(safePage));
      if (region) params = params.set('region', region.trim().toUpperCase());

      return this.http
        .get<TmdbProxyResponse<TmdbPagedResponse>>(`${this.apiUrl}/discover/genre`, { params })
        .pipe(
          map((res) => this.unwrapProxyData(res, 'Failed to discover movies by genre.')),
          tap((data) => this.setCachedEntry(this.pagedCache, cacheKey, data)),
          catchError((err) => this.handleHttpError(err, 'Failed to discover movies by genre.'))
        );
    });
  }

  // --- Signal-Backed Shelf Loaders & Pagination ---

  loadTrendingToday(page = 1, region?: string, forceRefresh = false): void {
    this.runShelfRequest(
      'shelf:trending-today',
      this.trendingTodayState,
      page,
      forceRefresh,
      (p) => this.getTrendingDay(p, region, forceRefresh),
      'Failed to load trending movies today.'
    );
  }

  loadTrendingWeek(page = 1, region?: string, forceRefresh = false): void {
    this.runShelfRequest(
      'shelf:trending-week',
      this.trendingWeekState,
      page,
      forceRefresh,
      (p) => this.getTrendingWeek(p, region, forceRefresh),
      'Failed to load trending movies this week.'
    );
  }

  loadLatestReleases(page = 1, region?: string, forceRefresh = false): void {
    this.runShelfRequest(
      'shelf:latest-releases',
      this.latestReleasesState,
      page,
      forceRefresh,
      (p) => this.getLatestReleases(p, region, forceRefresh),
      'Failed to load latest movie releases.'
    );
  }

  loadNowPlaying(page = 1, region?: string, forceRefresh = false): void {
    this.runShelfRequest(
      'shelf:now-playing',
      this.nowPlayingState,
      page,
      forceRefresh,
      (p) => this.getNowPlaying(p, region, forceRefresh),
      'Failed to load now playing movies.'
    );
  }

  loadPopular(page = 1, region?: string, forceRefresh = false): void {
    this.runShelfRequest(
      'shelf:popular',
      this.popularState,
      page,
      forceRefresh,
      (p) => this.getPopular(p, region, forceRefresh),
      'Failed to load popular movies.'
    );
  }

  loadTopRated(page = 1, region?: string, forceRefresh = false): void {
    this.runShelfRequest(
      'shelf:top-rated',
      this.topRatedState,
      page,
      forceRefresh,
      (p) => this.getTopRated(p, region, forceRefresh),
      'Failed to load top rated movies.'
    );
  }

  loadUpcoming(page = 1, region?: string, forceRefresh = false): void {
    this.runShelfRequest(
      'shelf:upcoming',
      this.upcomingState,
      page,
      forceRefresh,
      (p) => this.getUpcoming(p, region, forceRefresh),
      'Failed to load upcoming movies.'
    );
  }

  loadGenreShelf(
    shelfKey: string,
    genreIds: TmdbGenreId | readonly TmdbGenreId[] | string,
    page = 1,
    region?: string,
    forceRefresh = false
  ): void {
    const cleanKey = String(shelfKey || '').trim();
    if (!cleanKey) return;

    const seqKey = `genre-shelf:${cleanKey}`;
    const seq = this.nextSeq(seqKey);
    const safePage = this.sanitizePage(page);
    const shouldReplace = safePage === 1 || forceRefresh;
    const current = this.genreShelvesState()[cleanKey] ?? createEmptyShelf();

    this.genreShelvesState.update((mapState) => ({
      ...mapState,
      [cleanKey]: {
        ...current,
        items: shouldReplace ? [] : current.items,
        loading: true,
        error: null,
      },
    }));

    this.getMoviesByGenre(genreIds, safePage, region, forceRefresh).subscribe({
      next: (data) => {
        if (this.shelfRequestSeq.get(seqKey) !== seq) return;
        const baseItems = shouldReplace ? [] : (this.genreShelvesState()[cleanKey]?.items ?? []);
        const merged = this.mergeUniqueMovies(baseItems, data.results || []);
        this.genreShelvesState.update((mapState) => ({
          ...mapState,
          [cleanKey]: {
            items: merged,
            page: data.page || safePage,
            totalPages: data.total_pages || 0,
            totalResults: data.total_results || merged.length,
            loading: false,
            error: null,
          },
        }));
      },
      error: (err: Error) => {
        if (this.shelfRequestSeq.get(seqKey) !== seq) return;
        this.genreShelvesState.update((mapState) => ({
          ...mapState,
          [cleanKey]: {
            ...(mapState[cleanKey] ?? createEmptyShelf()),
            loading: false,
            error: err.message || 'Failed to load genre movies.',
          },
        }));
      },
    });
  }

  refreshAllShelves(region?: string): void {
    this.loadTrendingToday(1, region, true);
    this.loadTrendingWeek(1, region, true);
    this.loadLatestReleases(1, region, true);
    this.loadNowPlaying(1, region, true);
    this.loadPopular(1, region, true);
    this.loadTopRated(1, region, true);
    this.loadUpcoming(1, region, true);
  }

  // --- Search & Details ---

  queueSearch(query: string): void {
    const raw = query ?? '';
    this.searchQuery.set(raw);
    if (!raw.trim()) {
      ++this.searchRequestSeq;
      this.resetSearchState();
    }
    this.searchQueries$.next(raw);
  }

  searchMovies(query: string, page = 1, region?: string): Observable<TmdbPagedResponse> {
    const trimmed = (query || '').trim();
    if (!trimmed) {
      return of({ page: 1, results: [], total_pages: 0, total_results: 0 });
    }

    const safePage = this.sanitizePage(page);
    const cacheKey = `search:${trimmed.toLowerCase()}:page=${safePage}:region=${region || 'default'}`;

    return this.dedupePagedRequest(cacheKey, false, () => {
      let params = new HttpParams().set('q', trimmed).set('page', String(safePage));
      if (region) params = params.set('region', region.trim().toUpperCase());

      return this.http
        .get<TmdbProxyResponse<TmdbPagedResponse>>(`${this.apiUrl}/search`, { params })
        .pipe(
          map((res) => this.unwrapProxyData(res, 'Failed to search TMDB movies.')),
          tap((data) => this.setCachedEntry(this.pagedCache, cacheKey, data)),
          catchError((err) => this.handleHttpError(err, 'Failed to search TMDB movies.'))
        );
    });
  }

  runSearch(query: string, page = 1, region?: string): void {
    const trimmed = (query || '').trim();
    const seq = ++this.searchRequestSeq;
    this.searchQuery.set(query ?? '');

    if (!trimmed) {
      this.resetSearchState();
      return;
    }

    const safePage = this.sanitizePage(page);
    const shouldReplace = safePage === 1;

    this.searchLoading.set(true);
    this.searchError.set(null);
    if (shouldReplace) {
      this.searchResults.set([]);
    }

    this.searchMovies(trimmed, safePage, region).subscribe({
      next: (res) => {
        if (seq !== this.searchRequestSeq) return;
        const baseList = shouldReplace ? [] : this.searchResults();
        const nextList = this.mergeUniqueMovies(baseList, res.results || []);
        this.searchResults.set(nextList);
        this.searchPage.set(res.page || safePage);
        this.searchTotalPages.set(res.total_pages || 0);
        this.searchTotalResults.set(res.total_results || nextList.length);
        this.searchLoading.set(false);
      },
      error: (err: Error) => {
        if (seq !== this.searchRequestSeq) return;
        this.searchError.set(err.message || 'Failed to search TMDB movies.');
        this.searchLoading.set(false);
      },
    });
  }

  getMovieDetails(
    tmdbId: number | string,
    region?: string,
    forceRefresh = false
  ): Observable<TmdbMovieDetails> {
    const normalizedId = String(tmdbId ?? '').trim();
    if (!/^\d+$/.test(normalizedId)) {
      return throwError(() => new Error('Invalid TMDB movie ID.'));
    }

    const cacheKey = `details:${normalizedId}:region=${region || 'default'}`;
    if (!forceRefresh) {
      const cached = this.getCachedEntry(this.detailsCache, cacheKey);
      if (cached) return of(cached);
    }

    const existingInflight = this.inflightRequests.get(cacheKey) as
      | Observable<TmdbMovieDetails>
      | undefined;
    if (existingInflight && !forceRefresh) {
      return existingInflight;
    }

    let params = new HttpParams();
    if (region) params = params.set('region', region.trim().toUpperCase());

    const req$ = this.http
      .get<TmdbProxyResponse<TmdbMovieDetails>>(`${this.apiUrl}/movie/${normalizedId}`, { params })
      .pipe(
        map((res) => this.unwrapProxyData(res, 'Failed to load TMDB movie details.')),
        tap((data) => this.setCachedEntry(this.detailsCache, cacheKey, data)),
        catchError((err) => this.handleHttpError(err, 'Failed to load TMDB movie details.')),
        finalize(() => this.inflightRequests.delete(cacheKey)),
        shareReplay(1)
      );

    this.inflightRequests.set(cacheKey, req$);
    return req$;
  }

  loadMovieDetails(tmdbId: number | string, region?: string, forceRefresh = false): void {
    this.detailsLoading.set(true);
    this.detailsError.set(null);
    this.selectedMovieDetails.set(null);

    this.getMovieDetails(tmdbId, region, forceRefresh).subscribe({
      next: (details) => {
        this.selectedMovieDetails.set(details);
        this.detailsLoading.set(false);
      },
      error: (err: Error) => {
        this.detailsError.set(err.message || 'Unable to load movie details.');
        this.detailsLoading.set(false);
      },
    });
  }

  // --- Image, Trailer, Watch Provider & Vault Mapping Helpers ---

  getPosterUrl(path: string | null | undefined, size: 'w342' | 'w500' | 'original' = 'w500'): string {
    if (!path || !path.trim()) {
      return 'https://placehold.co/500x750/20242A/FFC400?text=No+Poster';
    }
    const clean = path.trim();
    return clean.startsWith('http') ? clean : `https://image.tmdb.org/t/p/${size}${clean}`;
  }

  getBackdropUrl(
    path: string | null | undefined,
    size: 'w780' | 'w1280' | 'original' = 'w1280'
  ): string {
    if (!path || !path.trim()) {
      return 'https://placehold.co/1280x720/20242A/FFC400?text=Movie+Vault';
    }
    const clean = path.trim();
    return clean.startsWith('http') ? clean : `https://image.tmdb.org/t/p/${size}${clean}`;
  }

  extractTrailerKey(details: TmdbMovieDetails | null | undefined): string | null {
    const videos = details?.videos?.results || [];
    const youtubeVideos = videos.filter((v) => v.site === 'YouTube' && Boolean(v.key));
    const bestMatch =
      youtubeVideos.find((v) => v.type === 'Trailer' && Boolean(v.official)) ||
      youtubeVideos.find((v) => v.type === 'Trailer') ||
      youtubeVideos.find((v) => v.type === 'Teaser') ||
      youtubeVideos[0];
    return bestMatch ? bestMatch.key : null;
  }

  extractTrailerUrl(details: TmdbMovieDetails | null | undefined): string {
    const key = this.extractTrailerKey(details);
    return key ? `https://www.youtube.com/watch?v=${key}` : '';
  }

  extractWatchProviders(
    details: TmdbMovieDetails | null | undefined,
    preferredRegion = 'PH'
  ): TmdbCountryWatchProviders | null {
    const mapByCountry = details?.['watch/providers']?.results;
    if (!mapByCountry) return null;
    const regionCode = preferredRegion.toUpperCase();
    return mapByCountry[regionCode] || mapByCountry['US'] || null;
  }

  mapToVaultMovie(
    item: TmdbMovieResult | TmdbMovieDetails,
    category: Movie['category'] = 'Trending'
  ): Movie {
    const details = item as TmdbMovieDetails;
    const director =
      details.credits?.crew?.find((c) => c.job === 'Director')?.name || 'Unknown';
    const cast = details.credits?.cast?.slice(0, 8).map((c) => c.name) || [];
    const genres = details.genres?.length
      ? details.genres.map((g) => g.name)
      : (item.genre_ids || []).map((id) => TMDB_GENRE_MAP[id]).filter(Boolean);
    const releaseDate = item.release_date || '';
    const parsedYear = releaseDate ? Number(releaseDate.slice(0, 4)) : undefined;

    return {
      tmdbId: item.id,
      source: 'tmdb',
      title: item.title || 'Untitled Movie',
      description: item.overview || 'No synopsis available.',
      synopsis: item.overview || 'No synopsis available.',
      releaseDate,
      releaseYear: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : undefined,
      genre: genres.length ? genres : ['Drama'],
      rating: Number((item.vote_average || 0).toFixed(1)),
      duration: details.runtime || 120,
      director,
      cast,
      posterUrl: this.getPosterUrl(item.poster_path, 'w500'),
      backdropUrl: this.getBackdropUrl(item.backdrop_path, 'w1280'),
      trailerUrl: details.videos ? this.extractTrailerUrl(details) : '',
      category,
      status: 'Published',
    };
  }

  // --- Internal Helpers ---

  private resetSearchState(): void {
    this.searchResults.set([]);
    this.searchPage.set(0);
    this.searchTotalPages.set(0);
    this.searchTotalResults.set(0);
    this.searchLoading.set(false);
    this.searchError.set(null);
  }

  private nextSeq(key: string): number {
    const updated = (this.shelfRequestSeq.get(key) ?? 0) + 1;
    this.shelfRequestSeq.set(key, updated);
    return updated;
  }

  private fetchPaged(
    endpoint: string,
    page = 1,
    region?: string,
    forceRefresh = false
  ): Observable<TmdbPagedResponse> {
    const safePage = this.sanitizePage(page);
    const cacheKey = `paged:${endpoint}:page=${safePage}:region=${region || 'default'}`;

    return this.dedupePagedRequest(cacheKey, forceRefresh, () => {
      let params = new HttpParams().set('page', String(safePage));
      if (region) params = params.set('region', region.trim().toUpperCase());

      return this.http
        .get<TmdbProxyResponse<TmdbPagedResponse>>(`${this.apiUrl}${endpoint}`, { params })
        .pipe(
          map((res) => this.unwrapProxyData(res, `Failed to load ${endpoint} from TMDB.`)),
          tap((data) => this.setCachedEntry(this.pagedCache, cacheKey, data)),
          catchError((err) => this.handleHttpError(err, `Failed to load ${endpoint} from TMDB.`))
        );
    });
  }

  private dedupePagedRequest(
    cacheKey: string,
    forceRefresh: boolean,
    factory: () => Observable<TmdbPagedResponse>
  ): Observable<TmdbPagedResponse> {
    if (!forceRefresh) {
      const cached = this.getCachedEntry(this.pagedCache, cacheKey);
      if (cached) return of(cached);
    }

    const existingInflight = this.inflightRequests.get(cacheKey) as
      | Observable<TmdbPagedResponse>
      | undefined;
    if (existingInflight && !forceRefresh) {
      return existingInflight;
    }

    const req$ = factory().pipe(
      finalize(() => this.inflightRequests.delete(cacheKey)),
      shareReplay(1)
    );

    this.inflightRequests.set(cacheKey, req$);
    return req$;
  }

  private runShelfRequest(
    seqKey: string,
    targetSignal: WritableSignal<TmdbShelfState>,
    page: number,
    forceRefresh: boolean,
    requestFn: (safePage: number) => Observable<TmdbPagedResponse>,
    fallbackError: string
  ): void {
    const seq = this.nextSeq(seqKey);
    const safePage = this.sanitizePage(page);
    const shouldReplace = safePage === 1 || forceRefresh;
    const prev = targetSignal();

    targetSignal.set({
      ...prev,
      items: shouldReplace ? [] : prev.items,
      loading: true,
      error: null,
    });

    requestFn(safePage).subscribe({
      next: (data) => {
        if (this.shelfRequestSeq.get(seqKey) !== seq) return;
        const baseItems = shouldReplace ? [] : targetSignal().items;
        const items = this.mergeUniqueMovies(baseItems, data.results || []);
        targetSignal.set({
          items,
          page: data.page || safePage,
          totalPages: data.total_pages || 0,
          totalResults: data.total_results || items.length,
          loading: false,
          error: null,
        });
      },
      error: (err: Error) => {
        if (this.shelfRequestSeq.get(seqKey) !== seq) return;
        targetSignal.set({
          ...targetSignal(),
          loading: false,
          error: err.message || fallbackError,
        });
      },
    });
  }

  private mergeUniqueMovies(
    existing: TmdbMovieResult[],
    incoming: TmdbMovieResult[]
  ): TmdbMovieResult[] {
    const seen = new Set(existing.map((m) => m.id));
    const combined = [...existing];
    for (const item of incoming) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
    return combined;
  }

  private sanitizePage(page: number): number {
    const num = Number(page);
    if (!Number.isFinite(num) || num < 1) return 1;
    return Math.min(500, Math.floor(num));
  }

  private normalizeAndValidateGenres(
    genreIds: TmdbGenreId | readonly TmdbGenreId[] | string
  ): { ids: TmdbGenreId[]; paramValue: string } | null {
    if (typeof genreIds === 'number') {
      return SUPPORTED_GENRE_IDS.has(genreIds as TmdbGenreId)
        ? { ids: [genreIds as TmdbGenreId], paramValue: String(genreIds) }
        : null;
    }

    if (Array.isArray(genreIds)) {
      if (!genreIds.length) return null;
      const validated: TmdbGenreId[] = [];
      for (const id of genreIds) {
        if (typeof id !== 'number' || !Number.isInteger(id) || !SUPPORTED_GENRE_IDS.has(id as TmdbGenreId)) {
          return null;
        }
        validated.push(id as TmdbGenreId);
      }
      return { ids: validated, paramValue: validated.join(',') };
    }

    if (typeof genreIds === 'string') {
      const trimmed = genreIds.trim();
      if (!trimmed) return null;
      const joiner = trimmed.includes('|') ? '|' : ',';
      const parts = trimmed.split(joiner);
      const validated: TmdbGenreId[] = [];

      for (const part of parts) {
        const cleanPart = part.trim();
        if (!/^\d+$/.test(cleanPart)) return null;
        const num = Number(cleanPart);
        if (!SUPPORTED_GENRE_IDS.has(num as TmdbGenreId)) return null;
        validated.push(num as TmdbGenreId);
      }

      return validated.length ? { ids: validated, paramValue: validated.join(joiner) } : null;
    }

    return null;
  }

  private unwrapProxyData<T>(res: TmdbProxyResponse<T>, fallbackMessage: string): T {
    if (!res || res.success === false || !res.data) {
      throw new Error(res?.message || fallbackMessage);
    }
    return res.data;
  }

  private handleHttpError(err: unknown, fallbackMessage: string): Observable<never> {
    if (err instanceof HttpErrorResponse) {
      const serverMessage =
        (err.error && typeof err.error === 'object' && 'message' in err.error
          ? String(err.error.message)
          : '') || err.message;
      return throwError(() => new Error(serverMessage || fallbackMessage));
    }
    if (err instanceof Error) {
      return throwError(() => err);
    }
    return throwError(() => new Error(fallbackMessage));
  }

  private getCachedEntry<T>(mapStore: Map<string, CacheEntry<T>>, key: string): T | null {
    const entry = mapStore.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      mapStore.delete(key);
      return null;
    }
    return entry.value;
  }

  private setCachedEntry<T>(mapStore: Map<string, CacheEntry<T>>, key: string, value: T): void {
    mapStore.set(key, {
      value,
      expiresAt: Date.now() + this.cacheTtlMs,
    });
  }
}