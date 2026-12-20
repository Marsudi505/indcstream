const CACHE_TTL_MS = 5 * 60 * 1000;
let homeCache = { ts: 0, data: null };

function toHttpsUrl(raw) {
  const s = String(raw || '').trim().replace(/^http:\/\//i, 'https://');
  return encodeURI(decodeURI(s));
}

function mapNasaItem(item) {
  const d = item?.data?.[0] || {};
  const nasaId = d.nasa_id;
  if (!nasaId) return null;
  const preview = (item?.links || []).find((l) => l.rel === 'preview')?.href || '';
  const year = d.date_created ? String(d.date_created).slice(0, 4) : '';
  return {
    id: nasaId,
    slug: nasaId,
    providerId: 'nasa',
    providerName: 'NASA Video',
    title: String(d.title || nasaId),
    type: 'movie',
    poster: preview ? toHttpsUrl(preview) : '',
    backdrop: preview ? toHttpsUrl(preview) : '',
    year,
    quality: 'HD',
    rating: '',
    overview: String(d.description || '').slice(0, 320),
    genres: Array.isArray(d.keywords) ? d.keywords.slice(0, 3) : ['Dokumenter', 'Sains'],
  };
}

async function queryNasa(q, pageSize = 14) {
  const url = new URL('https://images-api.nasa.gov/search');
  url.searchParams.set('q', q);
  url.searchParams.set('media_type', 'video');
  url.searchParams.set('page_size', String(pageSize));
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`NASA API error ${res.status}`);
  const json = await res.json();
  return (json?.collection?.items || []).map(mapNasaItem).filter(Boolean);
}

export const nasaProvider = {
  id: 'nasa',
  name: 'NASA Video',
  description: 'Dokumenter & video luar angkasa HD resmi domain publik dari images-api.nasa.gov',
  lang: 'en',
  type: 'builtin',
  builtin: true,
  supportedTypes: ['movie'],

  async getMainPage() {
    if (homeCache.data && Date.now() - homeCache.ts < CACHE_TTL_MS) {
      return homeCache.data;
    }
    try {
      const [earth, artemis] = await Promise.all([
        queryNasa('earth from space 4k', 12),
        queryNasa('apollo moon', 12),
      ]);
      const sections = [];
      if (earth.length) sections.push({ title: 'NASA: Pemandangan Bumi & Antariksa', items: earth });
      if (artemis.length) sections.push({ title: 'NASA: Misi Apollo & Bulan', items: artemis });
      homeCache = { ts: Date.now(), data: sections };
      return sections;
    } catch {
      return homeCache.data || [];
    }
  },

  async search(query) {
    const clean = String(query || '').trim();
    if (!clean) return [];
    return queryNasa(clean, 16);
  },

  async load(nasaId) {
    const url = new URL('https://images-api.nasa.gov/search');
    url.searchParams.set('nasa_id', nasaId);
    url.searchParams.set('media_type', 'video');
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const json = await res.json();
    const raw = json?.collection?.items?.[0];
    const mapped = mapNasaItem(raw);
    if (!mapped) return null;
    const fullDesc = raw?.data?.[0]?.description || mapped.overview;
    return {
      ...mapped,
      overview: String(fullDesc || 'Video publik resmi NASA.'),
      episodes: [],
    };
  },

  async loadLinks(nasaId) {
    const res = await fetch(`https://images-api.nasa.gov/asset/${encodeURIComponent(nasaId)}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { links: [], subtitles: [] };
    const json = await res.json();
    const items = json?.collection?.items || [];

    const links = [];
    const subtitles = [];
    for (const entry of items) {
      const href = String(entry?.href || '');
      const lower = href.toLowerCase();
      if (lower.endsWith('.vtt') || lower.endsWith('.srt')) {
        subtitles.push({ label: 'English', lang: 'en', url: toHttpsUrl(href) });
        continue;
      }
      if (lower.endsWith('.mp4')) {
        const quality = lower.includes('~orig')
          ? 'ORIG'
          : lower.includes('~large')
            ? '720p'
            : lower.includes('~medium')
              ? '480p'
              : '360p';
        links.push({
          name: `NASA (${quality})`,
          url: toHttpsUrl(href),
          quality,
          isDirectVideo: true,
          isHls: false,
          isIframe: false,
        });
      }
    }

    const order = { ORIG: 4, '720p': 3, '480p': 2, '360p': 1 };
    links.sort((a, b) => (order[b.quality] || 0) - (order[a.quality] || 0));
    return { links: links.slice(0, 4), subtitles };
  },
};
