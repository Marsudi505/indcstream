/**
 * ExtractorApi registry bergaya CloudStream.
 * Mengubah berbagai link embed / host menjadi daftar ExtractorLink siap putar.
 */

export function normalizeVidlifyUrl(raw) {
  const input = String(raw || '').trim();
  if (!input) return '';
  const iframeMatch = input.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const candidate = (iframeMatch ? iframeMatch[1] : input).trim();
  if (/^[A-Za-z0-9_-]{6,24}$/.test(candidate)) {
    return `https://vidlify.to/e/${candidate}`;
  }
  try {
    const url = new URL(candidate);
    if (/vidlify\.to$/i.test(url.hostname)) {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length === 1) return `https://vidlify.to/e/${parts[0]}`;
      if (parts.length >= 2 && ['e', 'embed', 'v', 'w', 'watch'].includes(parts[0].toLowerCase())) {
        return `https://vidlify.to/e/${parts[1]}`;
      }
    }
    return url.toString();
  } catch {
    return candidate;
  }
}

function normalizeYouTubeUrl(raw) {
  try {
    const u = new URL(raw);
    if (/youtu\.be$/i.test(u.hostname)) {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (/youtube\.com$/i.test(u.hostname)) {
      if (u.pathname.startsWith('/embed/')) return u.toString();
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.startsWith('/shorts/')) {
        const id = u.pathname.split('/')[2];
        if (id) return `https://www.youtube.com/embed/${id}`;
      }
    }
  } catch {}
  return null;
}

export async function extractArchiveOrg(identifierOrUrl) {
  let identifier = String(identifierOrUrl || '').trim();
  const m = identifier.match(/archive\.org\/(?:details|embed)\/([^/?#]+)/i);
  if (m) identifier = m[1];
  if (!identifier) return { links: [], subtitles: [] };

  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return { links: [], subtitles: [] };
  const meta = await res.json();
  const files = Array.isArray(meta?.files) ? meta.files : [];

  const links = [];
  const subtitles = [];

  for (const f of files) {
    const name = String(f?.name || '');
    const lower = name.toLowerCase();
    if (!name || name.startsWith('_')) continue;

    if (lower.endsWith('.vtt') || lower.endsWith('.srt')) {
      subtitles.push({
        label: name.split('/').pop(),
        lang: 'en',
        url: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURI(name)}`,
      });
      continue;
    }

    if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.m3u8')) {
      const format = String(f.format || '').toUpperCase();
      const height = f.height ? `${f.height}p` : (format.includes('512KB') ? 'SD' : 'MP4');
      links.push({
        name: `Archive (${height})`,
        url: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURI(name)}`,
        quality: height,
        isHls: lower.endsWith('.m3u8'),
        isDirectVideo: !lower.endsWith('.m3u8'),
        isIframe: false,
        sizeBytes: Number(f.size || 0),
      });
    }
  }

  links.sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0));
  return { links: links.slice(0, 6), subtitles };
}

export async function loadExtractor(rawUrl, options = {}) {
  const normalized = normalizeVidlifyUrl(rawUrl);
  if (!normalized) return { links: [], subtitles: [] };

  const label = options.label || 'Server';
  const quality = options.quality || 'HD';

  if (/vidlify\.to/i.test(normalized)) {
    return {
      links: [{
        name: label === 'Server' ? 'Vidlify' : label,
        url: normalized,
        quality,
        isIframe: true,
        isHls: false,
        isDirectVideo: false,
      }],
      subtitles: [],
    };
  }

  const ytEmbed = normalizeYouTubeUrl(normalized);
  if (ytEmbed) {
    return {
      links: [{
        name: label === 'Server' ? 'YouTube' : label,
        url: ytEmbed,
        quality,
        isIframe: true,
        isHls: false,
        isDirectVideo: false,
      }],
      subtitles: [],
    };
  }

  if (/archive\.org\/(?:details|embed)\//i.test(normalized)) {
    const res = await extractArchiveOrg(normalized);
    if (res.links.length > 0) return res;
  }

  const cleanPath = normalized.split('?')[0].toLowerCase();
  const isHls = cleanPath.endsWith('.m3u8') || /m3u8/i.test(options.type || '');
  const isDirectVideo = /\.(mp4|webm|m4v|ogg|mov)$/.test(cleanPath);

  return {
    links: [{
      name: label,
      url: normalized,
      quality: isHls ? 'HLS' : quality,
      isHls,
      isDirectVideo,
      isIframe: !isHls && !isDirectVideo,
    }],
    subtitles: Array.isArray(options.subtitles) ? options.subtitles : [],
  };
}
