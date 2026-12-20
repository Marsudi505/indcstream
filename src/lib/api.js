const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI5MjdjYTNlNTIyYThkMzI0ZmI0MGY5ZjQ5NjdiYzAyYSIsIm5iZiI6MTc4NDY0NTg3NS4xMDA5OTk4LCJzdWIiOiI2YTVmODhmM2Q3Y2EyNDVhZmUwOTA5OWYiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0';

export const IMG_POSTER = 'https://image.tmdb.org/t/p/w500';
export const IMG_BACKDROP = 'https://image.tmdb.org/t/p/original';

const TMDB_GENRE_MAP = {
  28: 'Aksi',
  12: 'Petualangan',
  16: 'Animasi',
  35: 'Komedi',
  80: 'Kriminal',
  18: 'Drama',
  878: 'Sci-Fi',
  10749: 'Romantis',
  53: 'Thriller',
  9648: 'Misteri',
  10751: 'Keluarga',
  99: 'Dokumenter',
  10402: 'Musik',
  10752: 'Perang',
  27: 'Horor',
  14: 'Fantasi',
  36: 'Sejarah',
  37: 'Western',
  10759: 'Aksi & Petualangan',
  10765: 'Sci-Fi & Fantasi',
};

async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request gagal (${res.status})`);
  }
  return data;
}

function authHeaders(auth) {
  return {
    'x-admin-username': auth?.username || '',
    'x-admin-password': auth?.password || '',
  };
}

// ─── CloudStream-style Provider & Extractor API ─────────────────────────────
export async function fetchHome(provider = 'all') {
  return requestJson(`/api/home?provider=${encodeURIComponent(provider)}`);
}

export async function searchAllProviders(query, provider = 'all') {
  return requestJson(`/api/search?q=${encodeURIComponent(query)}&provider=${encodeURIComponent(provider)}`);
}

export async function fetchProviderDetail(providerId, id) {
  const data = await requestJson(`/api/detail/${encodeURIComponent(providerId)}/${encodeURIComponent(id)}`);
  return data.item;
}

export async function fetchProviderLinks(providerId, id, ep = 1) {
  return requestJson(`/api/links/${encodeURIComponent(providerId)}/${encodeURIComponent(id)}?ep=${encodeURIComponent(ep)}`);
}

// ─── Extension & Repository Manager ─────────────────────────────────────────
export async function fetchExtensions() {
  return requestJson('/api/extensions');
}

export async function installExtensionApi(payload, auth) {
  return requestJson('/api/extensions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(auth) },
    body: JSON.stringify(payload),
  });
}

export async function toggleExtensionApi(id, enabled, auth) {
  return requestJson(`/api/extensions/${encodeURIComponent(id)}/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(auth) },
    body: JSON.stringify({ enabled }),
  });
}

export async function testExtensionApi(id) {
  return requestJson(`/api/extensions/${encodeURIComponent(id)}/test`, {
    method: 'POST',
  });
}

export async function removeExtensionApi(id, auth) {
  return requestJson(`/api/extensions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(auth),
  });
}

export async function addRepoApi(url, auth) {
  return requestJson('/api/repos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(auth) },
    body: JSON.stringify({ url }),
  });
}

export async function removeRepoApi(url, auth) {
  return requestJson('/api/repos', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', ...authHeaders(auth) },
    body: JSON.stringify({ url }),
  });
}

// ─── Koleksi Pribadi (CRUD Vidlify Movies) ───────────────────────────────────
export async function fetchMovies() {
  const data = await requestJson('/api/movies');
  return data.movies || [];
}

export async function verifyAdminAuth(username, password) {
  return requestJson('/api/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

export async function createMovie(payload, auth) {
  const data = await requestJson('/api/movies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(auth) },
    body: JSON.stringify(payload),
  });
  return data.movie;
}

export async function updateMovie(slug, payload, auth) {
  const data = await requestJson(`/api/movies/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(auth) },
    body: JSON.stringify(payload),
  });
  return data.movie;
}

export async function deleteMovie(slug, auth) {
  return requestJson(`/api/movies/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    headers: authHeaders(auth),
  });
}

export async function searchTmdbMetadata(query) {
  const url = new URL(`${TMDB_BASE}/search/multi`);
  url.searchParams.set('query', query);
  url.searchParams.set('language', 'id-ID');
  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${TMDB_TOKEN}`,
      accept: 'application/json',
    },
  });
  if (!res.ok) throw new Error(`TMDB error ${res.status}`);
  const data = await res.json();
  return (data.results || [])
    .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
    .slice(0, 6)
    .map((item) => ({
      tmdbId: item.id,
      title: item.title || item.name || '',
      type: item.media_type === 'tv' ? 'series' : 'movie',
      overview: item.overview || '',
      poster: item.poster_path ? `${IMG_POSTER}${item.poster_path}` : '',
      backdrop: item.backdrop_path ? `${IMG_BACKDROP}${item.backdrop_path}` : '',
      year: (item.release_date || item.first_air_date || '').split('-')[0] || '',
      rating: item.vote_average ? item.vote_average.toFixed(1) : '',
      genres: (item.genre_ids || []).map((id) => TMDB_GENRE_MAP[id]).filter(Boolean),
    }));
}
