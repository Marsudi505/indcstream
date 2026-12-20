import { loadExtractor } from '../extractors/index.js';

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchJsonFeed(ext) {
  const hit = cache.get(ext.id);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.items;

  let raw = ext.data;
  if (ext.url) {
    const res = await fetch(ext.url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`Gagal memuat JSON feed (${res.status})`);
    raw = await res.json();
  }
  const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.movies) ? raw.movies : Array.isArray(raw?.items) ? raw.items : [];
  const items = arr.map((m, idx) => ({
    id: String(m.slug || m.id || idx + 1),
    slug: String(m.slug || m.id || idx + 1),
    providerId: ext.id,
    providerName: ext.name,
    title: String(m.title || m.name || `Video ${idx + 1}`),
    type: m.type === 'series' ? 'series' : 'movie',
    poster: String(m.poster || m.thumbnail || ''),
    backdrop: String(m.backdrop || m.poster || ''),
    year: String(m.year || ''),
    duration: String(m.duration || ''),
    quality: String(m.quality || 'HD'),
    rating: String(m.rating || ''),
    overview: String(m.overview || m.description || ''),
    genres: Array.isArray(m.genres) ? m.genres : [],
    sources: Array.isArray(m.sources) ? m.sources : (m.url ? [{ label: ext.name, url: m.url, quality: m.quality || 'HD' }] : []),
    episodes: Array.isArray(m.episodes) ? m.episodes : [],
  }));

  cache.set(ext.id, { ts: Date.now(), items });
  return items;
}

export function createJsonFeedProvider(ext) {
  return {
    id: ext.id,
    name: ext.name,
    description: ext.description || 'Ekstensi Feed JSON Eksternal',
    lang: ext.lang || 'id',
    type: 'json-feed',
    builtin: false,
    sourceUrl: ext.url || '',
    supportedTypes: ['movie', 'series'],

    async getMainPage() {
      const items = await fetchJsonFeed(ext);
      return items.length ? [{ title: ext.name, items: items.slice(0, 24) }] : [];
    },

    async search(query) {
      const q = String(query || '').trim().toLowerCase();
      if (!q) return [];
      const items = await fetchJsonFeed(ext);
      return items.filter((i) => `${i.title} ${i.overview} ${i.genres.join(' ')}`.toLowerCase().includes(q));
    },

    async load(id) {
      const items = await fetchJsonFeed(ext);
      return items.find((i) => i.id === id || i.slug === id) || null;
    },

    async loadLinks(id, epNumber = 1) {
      const item = await this.load(id);
      if (!item) return { links: [], subtitles: [] };
      const isSeries = item.type === 'series' && item.episodes.length > 0;
      const activeEp = isSeries
        ? item.episodes.find((e) => Number(e.number) === Number(epNumber)) || item.episodes[0]
        : null;
      const rawSources = isSeries ? (activeEp?.sources || (activeEp?.url ? [{ label: ext.name, url: activeEp.url }] : [])) : item.sources;

      const links = [];
      const subtitles = [];
      for (const s of rawSources) {
        const res = await loadExtractor(s.url, { label: s.label || ext.name, quality: s.quality || item.quality });
        links.push(...res.links);
        subtitles.push(...res.subtitles);
      }
      return { links, subtitles };
    },
  };
}
