import { readMovies } from '../core/storage.js';
import { loadExtractor } from '../extractors/index.js';

function toCard(m) {
  return {
    id: m.slug,
    slug: m.slug,
    providerId: 'vidlify',
    providerName: 'Koleksi Pribadi',
    title: m.title,
    type: m.type || 'movie',
    poster: m.poster || '',
    backdrop: m.backdrop || '',
    year: m.year || '',
    quality: m.quality || 'HD',
    rating: m.rating || '',
    overview: m.overview || '',
    genres: m.genres || [],
    featured: Boolean(m.featured),
    episodesCount: m.episodes?.length || 0,
  };
}

export const vidlifyProvider = {
  id: 'vidlify',
  name: 'Koleksi Pribadi',
  description: 'Koleksi film & series yang Anda tambahkan lewat dashboard Vidlify',
  lang: 'id',
  type: 'builtin',
  builtin: true,
  supportedTypes: ['movie', 'series'],

  async getMainPage() {
    const movies = await readMovies();
    movies.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (movies.length === 0) return [];

    const sections = [
      { title: 'Koleksi Terbaru', items: movies.slice(0, 20).map(toCard) },
    ];

    const onlyMovies = movies.filter((m) => m.type !== 'series');
    const onlySeries = movies.filter((m) => m.type === 'series');
    if (onlyMovies.length > 0 && onlySeries.length > 0) {
      sections.push({ title: 'Film Pilihan', items: onlyMovies.slice(0, 20).map(toCard) });
      sections.push({ title: 'Series & Episode', items: onlySeries.slice(0, 20).map(toCard) });
    }

    return sections;
  },

  async search(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    const movies = await readMovies();
    return movies
      .filter((m) => {
        const hay = `${m.title} ${m.overview || ''} ${(m.genres || []).join(' ')} ${m.year || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .map(toCard);
  },

  async load(idOrSlug) {
    const movies = await readMovies();
    const m = movies.find((item) => item.slug === idOrSlug || item.id === idOrSlug);
    if (!m) return null;
    return {
      ...toCard(m),
      duration: m.duration || '',
      sources: m.sources || [],
      episodes: m.episodes || [],
    };
  },

  async loadLinks(idOrSlug, epNumber = 1) {
    const movie = await this.load(idOrSlug);
    if (!movie) return { links: [], subtitles: [] };

    const isSeries = movie.type === 'series' && movie.episodes.length > 0;
    const activeEp = isSeries
      ? movie.episodes.find((e) => Number(e.number) === Number(epNumber)) || movie.episodes[0]
      : null;

    const rawSources = isSeries ? (activeEp?.sources || []) : (movie.sources || []);
    const allLinks = [];
    const allSubs = [];

    for (const src of rawSources) {
      const extracted = await loadExtractor(src.url, {
        label: src.label || 'Vidlify',
        quality: src.quality || movie.quality || 'HD',
      });
      allLinks.push(...extracted.links);
      allSubs.push(...extracted.subtitles);
    }

    return { links: allLinks, subtitles: allSubs };
  },
};
