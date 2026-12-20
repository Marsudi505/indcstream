import { extractArchiveOrg } from '../extractors/index.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
let homeCache = { ts: 0, data: null };

function mapDocToCard(doc) {
  const id = doc.identifier;
  return {
    id,
    slug: id,
    providerId: 'archive',
    providerName: 'Internet Archive',
    title: String(doc.title || id),
    type: 'movie',
    poster: `https://archive.org/services/img/${encodeURIComponent(id)}`,
    backdrop: `https://archive.org/services/img/${encodeURIComponent(id)}`,
    year: String(doc.year || ''),
    quality: 'PUBLIC',
    rating: '',
    overview: Array.isArray(doc.description)
      ? doc.description.join(' ').slice(0, 260)
      : String(doc.description || '').slice(0, 260),
    genres: Array.isArray(doc.subject) ? doc.subject.slice(0, 3) : [],
  };
}

async function queryArchive(q, rows = 15) {
  const url = new URL('https://archive.org/advancedsearch.php');
  url.searchParams.set('q', q);
  url.searchParams.append('fl[]', 'identifier');
  url.searchParams.append('fl[]', 'title');
  url.searchParams.append('fl[]', 'year');
  url.searchParams.append('fl[]', 'description');
  url.searchParams.append('fl[]', 'subject');
  url.searchParams.append('sort[]', 'downloads desc');
  url.searchParams.set('rows', String(rows));
  url.searchParams.set('page', '1');
  url.searchParams.set('output', 'json');

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Archive API error ${res.status}`);
  const data = await res.json();
  return (data?.response?.docs || []).map(mapDocToCard);
}

export const archiveProvider = {
  id: 'archive',
  name: 'Internet Archive',
  description: 'Katalog film domain publik & animasi klasik resmi dari archive.org',
  lang: 'en',
  type: 'builtin',
  builtin: true,
  supportedTypes: ['movie'],

  async getMainPage() {
    if (homeCache.data && Date.now() - homeCache.ts < CACHE_TTL_MS) {
      return homeCache.data;
    }
    try {
      const [classics, sciFi] = await Promise.all([
        queryArchive('mediatype:movies AND collection:feature_films AND format:MPEG4', 12),
        queryArchive('mediatype:movies AND collection:classic_cartoons AND format:MPEG4', 12),
      ]);
      const sections = [];
      if (classics.length) sections.push({ title: 'Archive: Film Klasik Populer', items: classics });
      if (sciFi.length) sections.push({ title: 'Archive: Animasi Klasik', items: sciFi });
      homeCache = { ts: Date.now(), data: sections };
      return sections;
    } catch {
      return homeCache.data || [];
    }
  },

  async search(query) {
    const clean = String(query || '').replace(/[()":]/g, ' ').trim();
    if (!clean) return [];
    return queryArchive(`mediatype:movies AND format:MPEG4 AND (${clean})`, 16);
  },

  async load(identifier) {
    const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const meta = await res.json();
    const m = meta?.metadata || {};
    if (!m.identifier && !m.title) return null;

    const desc = Array.isArray(m.description) ? m.description.join('\n') : String(m.description || '');
    const cleanDesc = desc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const genres = Array.isArray(m.subject)
      ? m.subject.slice(0, 4)
      : String(m.subject || '').split(/[,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 4);

    return {
      id: identifier,
      slug: identifier,
      providerId: 'archive',
      providerName: 'Internet Archive',
      title: String(m.title || identifier),
      type: 'movie',
      poster: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
      backdrop: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
      year: String(m.year || ''),
      duration: String(m.runtime || ''),
      quality: 'MP4',
      rating: '',
      overview: cleanDesc || 'Film domain publik dari Internet Archive.',
      genres,
      episodes: [],
    };
  },

  async loadLinks(identifier) {
    return extractArchiveOrg(identifier);
  },
};
