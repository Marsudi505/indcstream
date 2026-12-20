import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  readMovies,
  writeMovies,
  sanitizeMoviePayload,
} from './server/core/storage.js';
import {
  getAllProviders,
  getProviderById,
  getHomeData,
  globalSearch,
  toggleProvider,
  installExtension,
  removeExtension,
  getExtensionsOverview,
  addRepository,
  removeRepository,
} from './server/pluginManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.join(__dirname, '.env');
if (fsSync.existsSync(envPath)) {
  const lines = fsSync.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (!(key in process.env)) process.env[key] = val;
    }
  }
}

const PORT = Number(process.env.SERVER_PORT || process.env.PORT) || 3000;
const PUBLIC_URL = (process.env.PUBLIC_URL || 'https://indcstream.xmpdns.com').replace(/\/+$/, '');
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'sudi';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'sudi123';
const DIST_DIR = path.join(__dirname, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Ukuran request terlalu besar'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const str = Buffer.concat(chunks).toString('utf-8');
        resolve(str ? JSON.parse(str) : {});
      } catch {
        reject(new Error('Body JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

function safeEqual(aStr, bStr) {
  if (typeof aStr !== 'string' || typeof bStr !== 'string' || !aStr) return false;
  const a = Buffer.from(aStr);
  const b = Buffer.from(bStr);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAdminAuthorized(username, password) {
  return safeEqual(username, ADMIN_USERNAME) && safeEqual(password, ADMIN_PASSWORD);
}

function getRequestAuth(req, body = {}) {
  return {
    username: body.username ?? req.headers['x-admin-username'] ?? '',
    password: body.password ?? req.headers['x-admin-password'] ?? '',
  };
}

function requireAdmin(req, res) {
  const { username, password } = getRequestAuth(req);
  if (!isAdminAuthorized(username, password)) {
    sendJson(res, 401, { error: 'Akses ditolak. Username atau password salah.' });
    return false;
  }
  return true;
}

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function renderSpaHtml(urlPath) {
  const indexFile = path.join(DIST_DIR, 'index.html');
  let html = await fs.readFile(indexFile, 'utf-8');
  const cleanPath = urlPath.split('?')[0];

  // Dukungan OG preview untuk /watch/:slug, /watch/:provider/:id, /detail/:slug, /detail/:provider/:id
  const twoSeg = cleanPath.match(/^\/(?:watch|detail)\/([^/]+)\/([^/]+)$/);
  const oneSeg = !twoSeg ? cleanPath.match(/^\/(?:watch|detail)\/([^/]+)$/) : null;

  let movie = null;
  if (twoSeg) {
    const prov = await getProviderById(decodeURIComponent(twoSeg[1]));
    if (prov?.instance) {
      movie = await prov.instance.load(decodeURIComponent(twoSeg[2])).catch(() => null);
    }
  } else if (oneSeg) {
    const movies = await readMovies();
    const key = decodeURIComponent(oneSeg[1]);
    movie = movies.find((m) => m.slug === key || m.id === key) || null;
  }

  if (movie) {
    const title = escapeHtmlAttr(`${movie.title} - IndcStream`);
    const desc = escapeHtmlAttr(movie.overview || `Tonton ${movie.title} di IndcStream`);
    const img = escapeHtmlAttr(movie.backdrop || movie.poster || '');
    const fullUrl = escapeHtmlAttr(`${PUBLIC_URL}${cleanPath}`);
    html = html
      .replace(/<title>.*?<\/title>/i, `<title>${title}</title>`)
      .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${title}" />`)
      .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${desc}" />`)
      .replace(
        '</head>',
        `  <meta property="og:url" content="${fullUrl}" />\n${img ? `  <meta property="og:image" content="${img}" />\n` : ''}</head>`
      );
  }

  return Buffer.from(html, 'utf-8');
}

async function serveStatic(req, res, urlPath) {
  let reqPath = decodeURIComponent(urlPath.split('?')[0]);
  if (reqPath === '/') reqPath = '/index.html';

  const resolved = path.resolve(DIST_DIR, '.' + reqPath);
  const distPrefix = DIST_DIR.endsWith(path.sep) ? DIST_DIR : DIST_DIR + path.sep;

  if (!resolved.startsWith(distPrefix) && resolved !== DIST_DIR) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const stat = await fs.stat(resolved);
    if (stat.isFile() && reqPath !== '/index.html') {
      const ext = path.extname(resolved).toLowerCase();
      const content = await fs.readFile(resolved);
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Content-Length': content.length,
      });
      res.end(content);
      return;
    }
  } catch {
    // Fallback ke index.html untuk SPA
  }

  try {
    const htmlBuf = await renderSpaHtml(urlPath);
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': htmlBuf.length,
    });
    res.end(htmlBuf);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend belum di-build. Jalankan "npm run build" terlebih dahulu.');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, app: 'IndcStream', time: Date.now() });
    }

    if (pathname === '/api/auth/verify' && req.method === 'POST') {
      const body = await readBody(req);
      const { username, password } = getRequestAuth(req, body);
      const ok = isAdminAuthorized(username, password);
      return sendJson(res, ok ? 200 : 401, {
        ok,
        error: ok ? null : 'Username atau password admin salah.',
      });
    }

    // ─── CloudStream-style Provider & Home Endpoints ───────────────────────────
    if (pathname === '/api/providers' && req.method === 'GET') {
      const all = await getAllProviders();
      return sendJson(res, 200, { providers: all.map((p) => p.meta) });
    }

    if (pathname === '/api/home' && req.method === 'GET') {
      const providerId = url.searchParams.get('provider') || 'all';
      const data = await getHomeData(providerId);
      return sendJson(res, 200, data);
    }

    if (pathname === '/api/search' && req.method === 'GET') {
      const q = url.searchParams.get('q') || '';
      const providerId = url.searchParams.get('provider') || 'all';
      const groups = await globalSearch(q, providerId);
      return sendJson(res, 200, { query: q, groups });
    }

    if (pathname.startsWith('/api/detail/') && req.method === 'GET') {
      const rest = pathname.slice('/api/detail/'.length).split('/');
      if (rest.length < 2) return sendJson(res, 400, { error: 'Format: /api/detail/:providerId/:id' });
      const providerId = decodeURIComponent(rest[0]);
      const itemId = decodeURIComponent(rest.slice(1).join('/'));
      const prov = await getProviderById(providerId);
      if (!prov?.instance) return sendJson(res, 404, { error: 'Provider tidak ditemukan.' });
      const item = await prov.instance.load(itemId);
      if (!item) return sendJson(res, 404, { error: 'Konten tidak ditemukan.' });
      return sendJson(res, 200, { item });
    }

    if (pathname.startsWith('/api/links/') && req.method === 'GET') {
      const rest = pathname.slice('/api/links/'.length).split('/');
      if (rest.length < 2) return sendJson(res, 400, { error: 'Format: /api/links/:providerId/:id' });
      const providerId = decodeURIComponent(rest[0]);
      const itemId = decodeURIComponent(rest.slice(1).join('/'));
      const ep = Number(url.searchParams.get('ep')) || 1;
      const prov = await getProviderById(providerId);
      if (!prov?.instance) return sendJson(res, 404, { error: 'Provider tidak ditemukan.' });
      const result = await prov.instance.loadLinks(itemId, ep);
      return sendJson(res, 200, result);
    }

    // ─── Extension & Repository Manager ───────────────────────────────────────
    if (pathname === '/api/extensions' && req.method === 'GET') {
      return sendJson(res, 200, await getExtensionsOverview());
    }

    if (pathname === '/api/extensions' && req.method === 'POST') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      const ext = await installExtension(body);
      return sendJson(res, 201, { extension: ext });
    }

    if (pathname.startsWith('/api/extensions/') && pathname.endsWith('/toggle') && req.method === 'POST') {
      if (!requireAdmin(req, res)) return;
      const id = decodeURIComponent(pathname.slice('/api/extensions/'.length, -'/toggle'.length));
      const body = await readBody(req);
      return sendJson(res, 200, await toggleProvider(id, body.enabled));
    }

    if (pathname.startsWith('/api/extensions/') && pathname.endsWith('/test') && req.method === 'POST') {
      const id = decodeURIComponent(pathname.slice('/api/extensions/'.length, -'/test'.length));
      const prov = await getProviderById(id);
      if (!prov?.instance) return sendJson(res, 404, { error: 'Provider tidak ditemukan atau gagal dimuat.' });
      const sections = await prov.instance.getMainPage();
      const totalItems = sections.reduce((acc, s) => acc + (s.items?.length || 0), 0);
      return sendJson(res, 200, { ok: true, sectionsCount: sections.length, totalItems });
    }

    if (pathname.startsWith('/api/extensions/') && req.method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      const id = decodeURIComponent(pathname.slice('/api/extensions/'.length));
      return sendJson(res, 200, await removeExtension(id));
    }

    if (pathname === '/api/repos' && req.method === 'POST') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      const repo = await addRepository(body.url);
      return sendJson(res, 201, { repo });
    }

    if (pathname === '/api/repos' && req.method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      return sendJson(res, 200, await removeRepository(body.url));
    }

    // ─── Koleksi Pribadi (CRUD Vidlify Movies) ────────────────────────────────
    if (pathname === '/api/movies' && req.method === 'GET') {
      const movies = await readMovies();
      movies.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return sendJson(res, 200, { movies });
    }

    if (pathname.startsWith('/api/movies/') && req.method === 'GET') {
      const key = decodeURIComponent(pathname.slice('/api/movies/'.length));
      const movies = await readMovies();
      const found = movies.find((m) => m.slug === key || m.id === key);
      if (!found) return sendJson(res, 404, { error: 'Film tidak ditemukan.' });
      return sendJson(res, 200, { movie: found });
    }

    if (pathname === '/api/movies' && req.method === 'POST') {
      if (!requireAdmin(req, res)) return;
      const body = await readBody(req);
      const movies = await readMovies();
      const item = sanitizeMoviePayload(body, movies);
      movies.unshift(item);
      await writeMovies(movies);
      return sendJson(res, 201, { movie: item });
    }

    if (pathname.startsWith('/api/movies/') && req.method === 'PUT') {
      if (!requireAdmin(req, res)) return;
      const key = decodeURIComponent(pathname.slice('/api/movies/'.length));
      const body = await readBody(req);
      const movies = await readMovies();
      const idx = movies.findIndex((m) => m.slug === key || m.id === key);
      if (idx === -1) return sendJson(res, 404, { error: 'Film tidak ditemukan.' });
      const updated = sanitizeMoviePayload(body, movies, movies[idx]);
      movies[idx] = updated;
      await writeMovies(movies);
      return sendJson(res, 200, { movie: updated });
    }

    if (pathname.startsWith('/api/movies/') && req.method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      const key = decodeURIComponent(pathname.slice('/api/movies/'.length));
      const movies = await readMovies();
      const filtered = movies.filter((m) => m.slug !== key && m.id !== key);
      if (filtered.length === movies.length) {
        return sendJson(res, 404, { error: 'Film tidak ditemukan.' });
      }
      await writeMovies(filtered);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
    }

    await serveStatic(req, res, pathname);
  } catch (err) {
    sendJson(res, 400, { error: err?.message || 'Terjadi kesalahan server.' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`IndcStream server berjalan di http://0.0.0.0:${PORT}`);
});
