import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  ROOT_DIR,
  readExtensionsState,
  writeExtensionsState,
  slugify,
} from './core/storage.js';
import { vidlifyProvider } from './providers/vidlify.js';
import { archiveProvider } from './providers/archive.js';
import { nasaProvider } from './providers/nasa.js';
import { createM3uProvider } from './providers/m3u.js';
import { createJsonFeedProvider } from './providers/jsonFeed.js';

const CUSTOM_DIR = path.join(ROOT_DIR, 'server', 'providers', 'custom');
const BUILTIN_PROVIDERS = [vidlifyProvider, archiveProvider, nasaProvider];
const customCache = new Map();

export const PUBLIC_EXTENSION_CATALOG = [
  {
    id: 'iptv-org-movies',
    name: 'IPTV-org Movies',
    description: 'Saluran film gratis 24 jam (Pluto, Plex, 30A Classic) dari iptv-org/iptv',
    lang: 'en',
    type: 'm3u',
    url: 'https://iptv-org.github.io/iptv/categories/movies.m3u',
  },
  {
    id: 'iptv-org-id',
    name: 'IPTV-org Indonesia',
    description: 'Saluran TV publik Indonesia resmi dari iptv-org/iptv',
    lang: 'id',
    type: 'm3u',
    url: 'https://iptv-org.github.io/iptv/countries/id.m3u',
  },
  {
    id: 'iptv-org-animation',
    name: 'IPTV-org Animation',
    description: 'Saluran animasi & kartun gratis dari iptv-org/iptv',
    lang: 'en',
    type: 'm3u',
    url: 'https://iptv-org.github.io/iptv/categories/animation.m3u',
  },
  {
    id: 'iptv-org-kids',
    name: 'IPTV-org Kids',
    description: 'Saluran anak & keluarga dari iptv-org/iptv',
    lang: 'en',
    type: 'm3u',
    url: 'https://iptv-org.github.io/iptv/categories/kids.m3u',
  },
  {
    id: 'iptv-org-music',
    name: 'IPTV-org Music',
    description: 'Saluran musik live 24 jam dari iptv-org/iptv',
    lang: 'en',
    type: 'm3u',
    url: 'https://iptv-org.github.io/iptv/categories/music.m3u',
  },
  {
    id: 'iptv-org-sports',
    name: 'IPTV-org Sports',
    description: 'Saluran olahraga publik dari iptv-org/iptv',
    lang: 'en',
    type: 'm3u',
    url: 'https://iptv-org.github.io/iptv/categories/sports.m3u',
  },
];

async function loadCustomProvider(ext) {
  const filePath = path.join(CUSTOM_DIR, `${ext.id}.mjs`);
  const stat = await fs.stat(filePath);
  const hit = customCache.get(ext.id);
  if (hit && hit.mtimeMs === stat.mtimeMs) return hit.provider;

  const url = `${pathToFileURL(filePath).href}?t=${stat.mtimeMs}`;
  const mod = await import(url);
  const provider = mod.default || mod.provider;
  if (!provider || typeof provider.getMainPage !== 'function') {
    throw new Error(`Provider kustom "${ext.id}" harus mengekspor getMainPage().`);
  }
  const normalized = {
    id: ext.id,
    name: ext.name || provider.name || ext.id,
    description: ext.description || provider.description || 'Ekstensi JS Kustom',
    lang: ext.lang || provider.lang || 'id',
    type: 'custom-js',
    builtin: false,
    supportedTypes: provider.supportedTypes || ['movie', 'series'],
    getMainPage: (...a) => provider.getMainPage(...a),
    search: (...a) => (typeof provider.search === 'function' ? provider.search(...a) : []),
    load: (...a) => (typeof provider.load === 'function' ? provider.load(...a) : null),
    loadLinks: (...a) => (typeof provider.loadLinks === 'function' ? provider.loadLinks(...a) : { links: [], subtitles: [] }),
  };
  customCache.set(ext.id, { mtimeMs: stat.mtimeMs, provider: normalized });
  return normalized;
}

export async function getAllProviders() {
  const state = await readExtensionsState();
  const disabledSet = new Set(state.disabledBuiltins || []);
  const list = [];

  for (const p of BUILTIN_PROVIDERS) {
    list.push({
      meta: {
        id: p.id,
        name: p.name,
        description: p.description,
        lang: p.lang,
        type: p.type,
        builtin: true,
        enabled: !disabledSet.has(p.id),
        supportedTypes: p.supportedTypes,
        sourceUrl: '',
      },
      instance: p,
    });
  }

  for (const ext of state.extensions || []) {
    try {
      let instance = null;
      if (ext.type === 'm3u') instance = createM3uProvider(ext);
      else if (ext.type === 'json-feed') instance = createJsonFeedProvider(ext);
      else if (ext.type === 'custom-js') instance = await loadCustomProvider(ext);
      if (!instance) continue;

      list.push({
        meta: {
          id: ext.id,
          name: ext.name,
          description: ext.description || instance.description,
          lang: ext.lang || 'id',
          type: ext.type,
          builtin: false,
          enabled: ext.enabled !== false,
          supportedTypes: instance.supportedTypes || ['movie'],
          sourceUrl: ext.url || '',
        },
        instance,
      });
    } catch (err) {
      list.push({
        meta: {
          id: ext.id,
          name: ext.name || ext.id,
          description: `Error memuat ekstensi: ${err.message}`,
          lang: ext.lang || 'id',
          type: ext.type,
          builtin: false,
          enabled: false,
          error: err.message,
          supportedTypes: ['movie'],
          sourceUrl: ext.url || '',
        },
        instance: null,
      });
    }
  }

  return list;
}

export async function getProviderById(providerId) {
  const all = await getAllProviders();
  const found = all.find((p) => p.meta.id === providerId);
  return found?.instance ? found : null;
}

export async function getHomeData(providerFilter = 'all') {
  const all = await getAllProviders();
  const active = all.filter(
    (p) => p.meta.enabled && p.instance && (providerFilter === 'all' || p.meta.id === providerFilter)
  );

  const settled = await Promise.allSettled(
    active.map(async (p) => {
      const sections = await p.instance.getMainPage();
      return (sections || []).map((sec) => ({
        ...sec,
        providerId: p.meta.id,
        providerName: p.meta.name,
      }));
    })
  );

  const sections = [];
  for (const r of settled) {
    if (r.status === 'fulfilled' && Array.isArray(r.value)) {
      sections.push(...r.value);
    }
  }

  return {
    providers: all.map((p) => p.meta),
    sections,
  };
}

export async function globalSearch(query, providerFilter = 'all') {
  const q = String(query || '').trim();
  if (!q) return [];
  const all = await getAllProviders();
  const active = all.filter(
    (p) => p.meta.enabled && p.instance && (providerFilter === 'all' || p.meta.id === providerFilter)
  );

  const settled = await Promise.allSettled(
    active.map(async (p) => {
      const items = await p.instance.search(q);
      return {
        providerId: p.meta.id,
        providerName: p.meta.name,
        items: items || [],
      };
    })
  );

  return settled
    .filter((r) => r.status === 'fulfilled' && r.value.items.length > 0)
    .map((r) => r.value);
}

export async function toggleProvider(id, enabled) {
  const state = await readExtensionsState();
  const isBuiltin = BUILTIN_PROVIDERS.some((p) => p.id === id);

  if (isBuiltin) {
    const set = new Set(state.disabledBuiltins || []);
    if (enabled) set.delete(id);
    else set.add(id);
    state.disabledBuiltins = Array.from(set);
  } else {
    const target = (state.extensions || []).find((e) => e.id === id);
    if (!target) throw new Error('Ekstensi tidak ditemukan.');
    target.enabled = Boolean(enabled);
  }

  await writeExtensionsState(state);
  return { ok: true };
}

export async function installExtension(payload) {
  const name = String(payload.name || '').trim();
  const type = payload.type;
  if (!name) throw new Error('Nama ekstensi wajib diisi.');
  if (!['m3u', 'json-feed', 'custom-js'].includes(type)) {
    throw new Error('Tipe ekstensi harus m3u, json-feed, atau custom-js.');
  }

  const state = await readExtensionsState();
  const id = slugify(payload.id || name);
  if (BUILTIN_PROVIDERS.some((b) => b.id === id)) {
    throw new Error(`ID "${id}" bentrok dengan provider bawaan.`);
  }

  const entry = {
    id,
    name,
    description: String(payload.description || '').trim(),
    lang: String(payload.lang || 'id').trim(),
    type,
    url: String(payload.url || '').trim(),
    content: type === 'm3u' ? String(payload.content || '') : undefined,
    data: type === 'json-feed' && payload.data ? payload.data : undefined,
    enabled: true,
    installedAt: Date.now(),
  };

  if (type === 'm3u' && !entry.url && !entry.content) {
    throw new Error('URL M3U atau teks playlist wajib diisi.');
  }
  if (type === 'json-feed' && !entry.url && !entry.data) {
    throw new Error('URL JSON Feed wajib diisi.');
  }
  if (type === 'custom-js') {
    const code = String(payload.code || '').trim();
    if (!code) throw new Error('Kode JS Provider wajib diisi.');
    await fs.mkdir(CUSTOM_DIR, { recursive: true });
    await fs.writeFile(path.join(CUSTOM_DIR, `${id}.mjs`), code + '\n', 'utf-8');
  }

  state.extensions = (state.extensions || []).filter((e) => e.id !== id);
  state.extensions.push(entry);
  await writeExtensionsState(state);
  return entry;
}

export async function removeExtension(id) {
  const state = await readExtensionsState();
  const target = (state.extensions || []).find((e) => e.id === id);
  if (!target) throw new Error('Ekstensi tidak ditemukan atau merupakan provider bawaan.');

  state.extensions = state.extensions.filter((e) => e.id !== id);
  await writeExtensionsState(state);

  if (target.type === 'custom-js') {
    customCache.delete(id);
    await fs.unlink(path.join(CUSTOM_DIR, `${id}.mjs`)).catch(() => {});
  }
  return { ok: true };
}

export async function getExtensionsOverview() {
  const state = await readExtensionsState();
  const all = await getAllProviders();
  return {
    providers: all.map((p) => p.meta),
    repos: state.repos || [],
    catalog: PUBLIC_EXTENSION_CATALOG,
  };
}

function normalizeRepoUrl(input) {
  let clean = String(input || '').trim();
  if (/^cloudstreamrepo:\/\//i.test(clean)) {
    clean = 'https://' + clean.slice('cloudstreamrepo://'.length);
  }
  if (!/^https?:\/\//i.test(clean)) {
    throw new Error('URL repository harus diawali https://, http://, atau cloudstreamrepo://');
  }
  return clean;
}

function mapRepoPlugin(p) {
  if (!p || !p.name || !p.url) return null;
  const rawUrl = String(p.url).trim();
  const lowerUrl = rawUrl.toLowerCase();
  const inferredType = p.type
    || (lowerUrl.endsWith('.cs3') ? 'cs3' : (lowerUrl.endsWith('.m3u') || lowerUrl.endsWith('.m3u8') ? 'm3u' : ''));

  const supported = ['m3u', 'json-feed'].includes(inferredType);
  if (!supported && inferredType !== 'cs3') return null;

  return {
    id: slugify(p.id || p.internalName || p.name),
    name: String(p.name),
    description: String(p.description || ''),
    lang: String(p.lang || p.language || 'id'),
    type: inferredType,
    url: rawUrl,
    supported,
  };
}

export async function addRepository(repoUrl) {
  const cleanUrl = normalizeRepoUrl(repoUrl);

  const res = await fetch(cleanUrl, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Gagal mengambil manifest repository (${res.status})`);
  const manifest = await res.json();

  let rawPlugins = [];
  if (Array.isArray(manifest)) {
    rawPlugins = manifest;
  } else if (Array.isArray(manifest?.plugins)) {
    rawPlugins = manifest.plugins;
  } else if (Array.isArray(manifest?.pluginLists)) {
    const settled = await Promise.allSettled(
      manifest.pluginLists.slice(0, 5).map(async (listUrl) => {
        const subRes = await fetch(String(listUrl), { signal: AbortSignal.timeout(10000) });
        if (!subRes.ok) return [];
        const subJson = await subRes.json();
        return Array.isArray(subJson) ? subJson : (Array.isArray(subJson?.plugins) ? subJson.plugins : []);
      })
    );
    for (const r of settled) {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) rawPlugins.push(...r.value);
    }
  }

  const plugins = rawPlugins.map(mapRepoPlugin).filter(Boolean);

  const repoEntry = {
    id: slugify(manifest?.name || cleanUrl),
    name: String(manifest?.name || new URL(cleanUrl).hostname),
    description: String(manifest?.description || ''),
    url: cleanUrl,
    plugins,
    updatedAt: Date.now(),
  };

  const state = await readExtensionsState();
  state.repos = (state.repos || []).filter((r) => r.url !== cleanUrl);
  state.repos.push(repoEntry);
  await writeExtensionsState(state);
  return repoEntry;
}

export async function removeRepository(repoUrl) {
  const state = await readExtensionsState();
  state.repos = (state.repos || []).filter((r) => r.url !== repoUrl);
  await writeExtensionsState(state);
  return { ok: true };
}
