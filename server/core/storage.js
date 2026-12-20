import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '../..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const MOVIES_FILE = path.join(DATA_DIR, 'movies.json');
export const EXTENSIONS_FILE = path.join(DATA_DIR, 'extensions.json');

async function ensureJsonFile(filePath, defaultContent) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, JSON.stringify(defaultContent, null, 2) + '\n', 'utf-8');
  }
}

async function atomicWriteJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = path.join(path.dirname(filePath), `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf-8');
  await fs.rename(tmp, filePath);
}

export async function readMovies() {
  await ensureJsonFile(MOVIES_FILE, []);
  try {
    const parsed = JSON.parse(await fs.readFile(MOVIES_FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeMovies(movies) {
  await atomicWriteJson(MOVIES_FILE, movies);
}

const DEFAULT_EXTENSIONS_STATE = {
  disabledBuiltins: [],
  repos: [],
  extensions: [],
};

export async function readExtensionsState() {
  await ensureJsonFile(EXTENSIONS_FILE, DEFAULT_EXTENSIONS_STATE);
  try {
    const parsed = JSON.parse(await fs.readFile(EXTENSIONS_FILE, 'utf-8'));
    return {
      disabledBuiltins: Array.isArray(parsed?.disabledBuiltins) ? parsed.disabledBuiltins : [],
      repos: Array.isArray(parsed?.repos) ? parsed.repos : [],
      extensions: Array.isArray(parsed?.extensions) ? parsed.extensions : [],
    };
  } catch {
    return { ...DEFAULT_EXTENSIONS_STATE };
  }
}

export async function writeExtensionsState(state) {
  await atomicWriteJson(EXTENSIONS_FILE, state);
}

export function slugify(input) {
  const base = String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || `item-${crypto.randomBytes(3).toString('hex')}`;
}

export function makeUniqueSlug(title, existingMovies, ignoreId = null) {
  const base = slugify(title);
  let candidate = base;
  let counter = 2;
  while (existingMovies.some((m) => m.slug === candidate && m.id !== ignoreId)) {
    candidate = `${base}-${counter++}`;
  }
  return candidate;
}

export function sanitizeMoviePayload(body, existingMovies, existingItem = null) {
  const title = String(body.title || '').trim();
  if (!title) throw new Error('Judul film wajib diisi.');

  const type = body.type === 'series' ? 'series' : 'movie';
  const sources = Array.isArray(body.sources)
    ? body.sources
        .filter((s) => s && String(s.url || '').trim())
        .map((s, idx) => ({
          label: String(s.label || `Server ${idx + 1}`).trim(),
          url: String(s.url).trim(),
          quality: String(s.quality || 'HD').trim(),
        }))
    : [];

  const episodes = Array.isArray(body.episodes)
    ? body.episodes
        .filter((ep) => ep && (String(ep.url || '').trim() || (Array.isArray(ep.sources) && ep.sources.length)))
        .map((ep, idx) => {
          const epSources = Array.isArray(ep.sources) && ep.sources.length
            ? ep.sources
                .filter((s) => s && String(s.url || '').trim())
                .map((s, sIdx) => ({
                  label: String(s.label || `Server ${sIdx + 1}`).trim(),
                  url: String(s.url).trim(),
                  quality: String(s.quality || 'HD').trim(),
                }))
            : [{
                label: 'Vidlify',
                url: String(ep.url || '').trim(),
                quality: String(ep.quality || body.quality || 'HD').trim(),
              }];
          return {
            number: Number(ep.number) || idx + 1,
            title: String(ep.title || `Episode ${idx + 1}`).trim(),
            sources: epSources,
          };
        })
    : [];

  if (type === 'movie' && sources.length === 0) {
    throw new Error('Minimal satu link sumber video wajib diisi.');
  }
  if (type === 'series' && episodes.length === 0) {
    throw new Error('Minimal satu episode dengan link video wajib diisi.');
  }

  const now = Date.now();
  const id = existingItem?.id || crypto.randomBytes(6).toString('hex');
  const slug = body.slug
    ? makeUniqueSlug(body.slug, existingMovies, id)
    : existingItem?.slug || makeUniqueSlug(title, existingMovies, id);

  const genres = Array.isArray(body.genres)
    ? body.genres.map((g) => String(g).trim()).filter(Boolean)
    : String(body.genres || '')
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean);

  return {
    id,
    slug,
    title,
    type,
    overview: String(body.overview || '').trim(),
    poster: String(body.poster || '').trim(),
    backdrop: String(body.backdrop || '').trim(),
    year: String(body.year || '').trim(),
    duration: String(body.duration || '').trim(),
    quality: String(body.quality || 'HD').trim(),
    rating: String(body.rating || '').trim(),
    genres,
    featured: Boolean(body.featured),
    sources,
    episodes,
    createdAt: existingItem?.createdAt || now,
    updatedAt: now,
  };
}
