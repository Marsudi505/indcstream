/**
 * Ekstrak dan normalisasi link Vidlify, kode iframe, atau URL video langsung.
 */
export function parseVideoInput(raw) {
  const input = String(raw || '').trim();
  if (!input) return '';

  // 1. Jika user menempelkan kode HTML <iframe ... src="...">
  const iframeMatch = input.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const candidate = (iframeMatch ? iframeMatch[1] : input).trim();

  // 2. Jika hanya ID Vidlify (misal: 5ezTCnlaSo)
  if (/^[A-Za-z0-9_-]{6,24}$/.test(candidate)) {
    return `https://vidlify.to/e/${candidate}`;
  }

  // 3. Jika URL Vidlify (e/, v/, w/, watch/, atau root /{id})
  try {
    const url = new URL(candidate);
    if (/vidlify\.to$/i.test(url.hostname)) {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length === 1) {
        return `https://vidlify.to/e/${parts[0]}`;
      }
      if (parts.length >= 2 && ['e', 'embed', 'v', 'w', 'watch'].includes(parts[0].toLowerCase())) {
        return `https://vidlify.to/e/${parts[1]}`;
      }
    }
    return url.toString();
  } catch {
    return candidate;
  }
}

export function isDirectVideoUrl(url) {
  const clean = String(url || '').split('?')[0].toLowerCase();
  return /\.(mp4|webm|m4v|ogg|mov)$/.test(clean);
}

export function isVidlifyUrl(url) {
  return /vidlify\.to/i.test(String(url || ''));
}
