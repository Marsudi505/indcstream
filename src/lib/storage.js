const LIBRARY_KEY = 'indcstream_library_v1';
const HISTORY_KEY = 'indcstream_history_v1';
const ADMIN_AUTH_KEY = 'vidlify_flix_admin_auth';

export const WATCH_STATUSES = [
  { key: 'favorite', label: 'Favorit' },
  { key: 'watching', label: 'Sedang Ditonton' },
  { key: 'plan', label: 'Rencana Nonton' },
  { key: 'completed', label: 'Selesai' },
];

function itemKey(item) {
  return `${item?.providerId || 'vidlify'}:${item?.id || item?.slug}`;
}

export function getLibrary() {
  try {
    return JSON.parse(localStorage.getItem(LIBRARY_KEY)) || [];
  } catch {
    return [];
  }
}

export function getLibraryStatus(item) {
  const key = itemKey(item);
  const hit = getLibrary().find((x) => itemKey(x) === key);
  return hit?.status || null;
}

export function setLibraryStatus(item, status) {
  const key = itemKey(item);
  const list = getLibrary().filter((x) => itemKey(x) !== key);
  if (status) {
    list.unshift({
      id: item.id || item.slug,
      slug: item.slug || item.id,
      providerId: item.providerId || 'vidlify',
      providerName: item.providerName || 'Koleksi Pribadi',
      title: item.title,
      type: item.type || 'movie',
      poster: item.poster || '',
      year: item.year || '',
      quality: item.quality || '',
      rating: item.rating || '',
      status,
      updatedAt: Date.now(),
    });
  }
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(list));
  return status || null;
}

export function toggleFavorite(item) {
  const current = getLibraryStatus(item);
  return setLibraryStatus(item, current ? null : 'favorite');
}

export function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

export function addHistory(item, extra = {}) {
  const key = itemKey(item);
  const filtered = getHistory().filter((h) => itemKey(h) !== key);
  const next = [
    {
      id: item.id || item.slug,
      slug: item.slug || item.id,
      providerId: item.providerId || 'vidlify',
      providerName: item.providerName || 'Koleksi Pribadi',
      title: item.title,
      type: item.type || 'movie',
      poster: item.poster || '',
      year: item.year || '',
      quality: item.quality || '',
      rating: item.rating || '',
      ...extra,
      watchedAt: Date.now(),
    },
    ...filtered,
  ].slice(0, 30);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
}

export function getSavedAdminAuth() {
  try {
    const raw = sessionStorage.getItem(ADMIN_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.username && parsed?.password) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveAdminAuth(username, password) {
  try {
    if (username && password) {
      sessionStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify({ username, password }));
    } else {
      sessionStorage.removeItem(ADMIN_AUTH_KEY);
    }
  } catch {}
}
