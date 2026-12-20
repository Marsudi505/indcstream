import { loadExtractor } from '../extractors/index.js';
import crypto from 'node:crypto';

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

function parseM3uText(text, providerId, providerName) {
  const lines = String(text || '').split(/\r?\n/);
  const items = [];
  let pending = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const logoMatch = line.match(/tvg-logo=["']([^"']+)["']/i);
      const groupMatch = line.match(/group-title=["']([^"']+)["']/i);
      const commaIdx = line.lastIndexOf(',');
      const title = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : 'Channel';
      const rawGroup = groupMatch ? groupMatch[1].trim() : 'Umum';
      const primaryGroup = rawGroup.split(';').map((s) => s.trim()).find((s) => s && s.toLowerCase() !== 'undefined') || 'Umum';

      pending = {
        title: title || 'Channel',
        poster: logoMatch ? logoMatch[1] : '',
        group: primaryGroup,
        geoBlocked: /\[geo-blocked\]/i.test(title),
      };
    } else if (!line.startsWith('#') && /^https?:\/\//i.test(line)) {
      const id = crypto.createHash('sha1').update(line).digest('hex').slice(0, 12);
      const info = pending || { title: line.split('/').pop() || 'Stream', poster: '', group: 'Umum', geoBlocked: false };
      const isHttps = line.toLowerCase().startsWith('https://');
      items.push({
        id,
        slug: id,
        providerId,
        providerName,
        title: info.title,
        type: 'movie',
        poster: info.poster,
        backdrop: info.poster,
        year: '',
        quality: line.toLowerCase().includes('.m3u8') ? 'HLS' : 'LIVE',
        rating: '',
        overview: `Kategori: ${info.group}${isHttps ? '' : ' (HTTP)'}`,
        genres: [info.group],
        streamUrl: line,
        isHttps,
        geoBlocked: info.geoBlocked,
      });
      pending = null;
    }
  }

  // Prioritaskan stream HTTPS dan yang tidak bertanda Geo-blocked
  items.sort((a, b) => {
    const scoreA = (a.isHttps ? 2 : 0) + (a.geoBlocked ? 0 : 1);
    const scoreB = (b.isHttps ? 2 : 0) + (b.geoBlocked ? 0 : 1);
    return scoreB - scoreA;
  });

  return items;
}

async function fetchPlaylistItems(ext) {
  const hit = cache.get(ext.id);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.items;

  let text = ext.content || '';
  if (ext.url) {
    const res = await fetch(ext.url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`Gagal memuat M3U (${res.status})`);
    text = await res.text();
  }
  const items = parseM3uText(text, ext.id, ext.name);
  cache.set(ext.id, { ts: Date.now(), items });
  return items;
}

export function createM3uProvider(ext) {
  return {
    id: ext.id,
    name: ext.name,
    description: ext.description || 'Ekstensi Playlist M3U / IPTV',
    lang: ext.lang || 'id',
    type: 'm3u',
    builtin: false,
    sourceUrl: ext.url || '',
    supportedTypes: ['movie'],

    async getMainPage() {
      const items = await fetchPlaylistItems(ext);
      const playable = items.filter((i) => i.isHttps);
      const source = playable.length > 0 ? playable : items;
      const groups = new Map();
      for (const item of source) {
        const g = item.genres?.[0] || 'Umum';
        if (!groups.has(g)) groups.set(g, []);
        if (groups.get(g).length < 24) groups.get(g).push(item);
      }
      return Array.from(groups.entries())
        .slice(0, 5)
        .map(([title, groupItems]) => ({
          title: `${ext.name}: ${title}`,
          items: groupItems,
        }));
    },

    async search(query) {
      const q = String(query || '').trim().toLowerCase();
      if (!q) return [];
      const items = await fetchPlaylistItems(ext);
      return items.filter((i) => `${i.title} ${i.genres?.join(' ')}`.toLowerCase().includes(q)).slice(0, 30);
    },

    async load(id) {
      const items = await fetchPlaylistItems(ext);
      return items.find((i) => i.id === id) || null;
    },

    async loadLinks(id) {
      const item = await this.load(id);
      if (!item?.streamUrl) return { links: [], subtitles: [] };
      return loadExtractor(item.streamUrl, { label: ext.name, quality: item.quality || 'HLS' });
    },
  };
}
