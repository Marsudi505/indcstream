import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchMovies,
  verifyAdminAuth,
  createMovie,
  updateMovie,
  deleteMovie,
  searchTmdbMetadata,
} from '../lib/api';
import { getSavedAdminAuth, saveAdminAuth } from '../lib/storage';
import { parseVideoInput, isVidlifyUrl } from '../lib/vidlify';
import ShareButton from '../components/ShareButton';
import {
  Lock,
  Plus,
  Trash2,
  Edit3,
  ExternalLink,
  Search,
  Sparkles,
  CheckCircle2,
  LoaderCircle,
  LogOut,
  Eye,
} from 'lucide-react';

const EMPTY_FORM = {
  title: '',
  type: 'movie',
  overview: '',
  poster: '',
  backdrop: '',
  year: '',
  duration: '',
  quality: 'HD',
  rating: '',
  genres: '',
  featured: false,
  sources: [{ label: 'Vidlify Utama', url: '', quality: 'HD' }],
  episodes: [{ number: 1, title: 'Episode 1', url: '', quality: 'HD' }],
};

export default function Admin() {
  const [auth, setAuth] = useState(getSavedAdminAuth());
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authed, setAuthed] = useState(false);
  const [authError, setAuthError] = useState('');
  const [checkingAuth, setCheckingAuth] = useState(Boolean(getSavedAdminAuth()));

  const [movies, setMovies] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [editingSlug, setEditingSlug] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  // TMDB auto-fill state
  const [tmdbQuery, setTmdbQuery] = useState('');
  const [tmdbResults, setTmdbResults] = useState([]);
  const [tmdbLoading, setTmdbLoading] = useState(false);

  const loadMovies = async () => {
    setLoadingList(true);
    try {
      setMovies(await fetchMovies());
    } catch {}
    setLoadingList(false);
  };

  useEffect(() => {
    const saved = getSavedAdminAuth();
    if (!saved) {
      setCheckingAuth(false);
      return;
    }
    verifyAdminAuth(saved.username, saved.password)
      .then(() => {
        setAuthed(true);
        setAuth(saved);
        loadMovies();
      })
      .catch(() => {
        saveAdminAuth('', '');
        setAuth(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setCheckingAuth(true);
    try {
      const u = usernameInput.trim();
      await verifyAdminAuth(u, passwordInput);
      saveAdminAuth(u, passwordInput);
      setAuth({ username: u, password: passwordInput });
      setAuthed(true);
      setPasswordInput('');
      loadMovies();
    } catch (err) {
      setAuthError(err.message || 'Username atau password salah.');
    } finally {
      setCheckingAuth(false);
    }
  };

  const handleLogout = () => {
    saveAdminAuth('', '');
    setAuth(null);
    setAuthed(false);
  };

  const handleTmdbSearch = async (e) => {
    e.preventDefault();
    if (!tmdbQuery.trim()) return;
    setTmdbLoading(true);
    try {
      const results = await searchTmdbMetadata(tmdbQuery.trim());
      setTmdbResults(results);
    } catch {
      setTmdbResults([]);
    } finally {
      setTmdbLoading(false);
    }
  };

  const applyTmdbItem = (item) => {
    setForm((prev) => ({
      ...prev,
      title: item.title || prev.title,
      type: item.type || prev.type,
      overview: item.overview || prev.overview,
      poster: item.poster || prev.poster,
      backdrop: item.backdrop || prev.backdrop,
      year: item.year || prev.year,
      rating: item.rating || prev.rating,
      genres: item.genres?.length ? item.genres.join(', ') : prev.genres,
    }));
    setTmdbResults([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        ...form,
        sources: form.sources.map((s) => ({
          ...s,
          url: parseVideoInput(s.url),
        })),
        episodes: form.episodes.map((ep, idx) => ({
          number: Number(ep.number) || idx + 1,
          title: ep.title || `Episode ${idx + 1}`,
          url: parseVideoInput(ep.url),
          quality: ep.quality || form.quality,
        })),
      };

      const saved = editingSlug
        ? await updateMovie(editingSlug, payload, auth)
        : await createMovie(payload, auth);

      setNotice({
        type: 'success',
        text: editingSlug ? `Berhasil memperbarui "${saved.title}".` : `Film "${saved.title}" berhasil ditambahkan!`,
        slug: saved.slug,
      });
      setForm(EMPTY_FORM);
      setEditingSlug(null);
      setPreviewUrl('');
      await loadMovies();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (movie) => {
    setEditingSlug(movie.slug);
    setForm({
      title: movie.title || '',
      type: movie.type || 'movie',
      overview: movie.overview || '',
      poster: movie.poster || '',
      backdrop: movie.backdrop || '',
      year: movie.year || '',
      duration: movie.duration || '',
      quality: movie.quality || 'HD',
      rating: movie.rating || '',
      genres: (movie.genres || []).join(', '),
      featured: Boolean(movie.featured),
      sources: movie.sources?.length
        ? movie.sources
        : [{ label: 'Vidlify Utama', url: '', quality: 'HD' }],
      episodes: movie.episodes?.length
        ? movie.episodes.map((ep) => ({
            number: ep.number,
            title: ep.title,
            url: ep.sources?.[0]?.url || '',
            quality: ep.sources?.[0]?.quality || 'HD',
          }))
        : [{ number: 1, title: 'Episode 1', url: '', quality: 'HD' }],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (movie) => {
    if (!window.confirm(`Hapus "${movie.title}" dari koleksi?`)) return;
    try {
      await deleteMovie(movie.slug, auth);
      if (editingSlug === movie.slug) {
        setEditingSlug(null);
        setForm(EMPTY_FORM);
      }
      await loadMovies();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LoaderCircle className="w-8 h-8 text-red-600 animate-spin" />
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl">
          <div className="w-12 h-12 rounded-xl bg-red-600/15 border border-red-600/30 flex items-center justify-center mb-4">
            <Lock className="w-6 h-6 text-red-500" />
          </div>
          <h1 className="text-xl font-bold mb-1">Kelola Koleksi Film</h1>
          <p className="text-xs text-zinc-400 mb-5">
            Masukkan username &amp; password admin untuk menambah, mengedit, atau menghapus link film Vidlify.
          </p>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Username admin..."
              autoComplete="username"
              required
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-red-600"
            />
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Password admin..."
              autoComplete="current-password"
              required
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-red-600"
            />
            {authError && <p className="text-xs text-red-400">{authError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-semibold text-white transition-colors"
            >
              Masuk Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard Kelola Film (Vidlify)</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Upload film di <a href="https://vidlify.to" target="_blank" rel="noreferrer" className="text-red-400 hover:underline">vidlify.to</a>, lalu tempel link atau kode embed-nya di bawah.
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-xs text-zinc-300"
        >
          <LogOut className="w-3.5 h-3.5" /> Keluar
        </button>
      </div>

      {/* Auto-fill TMDB */}
      <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-red-500" />
          <h2 className="text-sm font-semibold">Isi Info Otomatis dari TMDB (Opsional)</h2>
        </div>
        <form onSubmit={handleTmdbSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={tmdbQuery}
              onChange={(e) => setTmdbQuery(e.target.value)}
              placeholder="Ketik judul film untuk ambil poster, sinopsis & tahun otomatis..."
              className="w-full pl-9 pr-4 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-red-600"
            />
          </div>
          <button
            type="submit"
            disabled={tmdbLoading}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-xs font-medium text-zinc-100 transition-colors"
          >
            {tmdbLoading ? 'Mencari...' : 'Cari TMDB'}
          </button>
        </form>

        {tmdbResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 mt-3">
            {tmdbResults.map((item) => (
              <button
                key={`${item.type}-${item.tmdbId}`}
                type="button"
                onClick={() => applyTmdbItem(item)}
                className="flex items-center gap-3 p-2 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-left transition-colors"
              >
                {item.poster ? (
                  <img src={item.poster} alt="" className="w-10 h-14 object-cover rounded shrink-0" />
                ) : (
                  <div className="w-10 h-14 bg-zinc-800 rounded shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-100 line-clamp-1">{item.title}</p>
                  <p className="text-[11px] text-zinc-500">
                    {item.year || '-'} &bull; {item.type === 'series' ? 'Series' : 'Film'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Form Tambah / Edit */}
      <form onSubmit={handleSubmit} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">
            {editingSlug ? 'Edit Film' : 'Tambah Film / Video Baru'}
          </h2>
          {editingSlug && (
            <button
              type="button"
              onClick={() => {
                setEditingSlug(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs text-zinc-400 hover:text-white"
            >
              Batal Edit
            </button>
          )}
        </div>

        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-sm flex flex-wrap items-center justify-between gap-2 ${
              notice.type === 'success'
                ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
                : 'bg-red-950/50 border-red-700/60 text-red-300'
            }`}
          >
            <span className="flex items-center gap-2">
              {notice.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {notice.text}
            </span>
            {notice.slug && (
              <div className="flex items-center gap-2">
                <ShareButton url={`${window.location.origin}/watch/${notice.slug}`} compact />
                <Link
                  to={`/watch/${notice.slug}`}
                  className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white"
                >
                  Buka Player
                </Link>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Judul Film / Video *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: Interstellar (2014)"
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Tipe</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
              >
                <option value="movie">Film</option>
                <option value="series">Series</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Kualitas</label>
              <input
                type="text"
                value={form.quality}
                onChange={(e) => setForm({ ...form, quality: e.target.value })}
                placeholder="1080p / 4K"
                className="w-full px-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Tahun</label>
              <input
                type="text"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
                placeholder="2025"
                className="w-full px-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">URL Poster (Opsional)</label>
            <input
              type="url"
              value={form.poster}
              onChange={(e) => setForm({ ...form, poster: e.target.value })}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">URL Backdrop / Banner (Opsional)</label>
            <input
              type="url"
              value={form.backdrop}
              onChange={(e) => setForm({ ...form, backdrop: e.target.value })}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Genre (pisahkan dengan koma)</label>
            <input
              type="text"
              value={form.genres}
              onChange={(e) => setForm({ ...form, genres: e.target.value })}
              placeholder="Aksi, Sci-Fi, Thriller"
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Durasi</label>
              <input
                type="text"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder="2j 15m"
                className="w-full px-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Rating</label>
              <input
                type="text"
                value={form.rating}
                onChange={(e) => setForm({ ...form, rating: e.target.value })}
                placeholder="8.5"
                className="w-full px-3 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs text-zinc-400 mb-1.5">Sinopsis / Catatan</label>
          <textarea
            rows={3}
            value={form.overview}
            onChange={(e) => setForm({ ...form, overview: e.target.value })}
            placeholder="Cerita singkat atau catatan untuk teman yang menonton..."
            className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 focus:outline-none focus:border-red-600"
          />
        </div>

        {/* Link Vidlify */}
        {form.type === 'movie' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-300">
                Link / Kode Embed Vidlify *
              </label>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    sources: [...form.sources, { label: `Server ${form.sources.length + 1}`, url: '', quality: 'HD' }],
                  })
                }
                className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Link Cadangan
              </button>
            </div>

            {form.sources.map((src, idx) => {
              const normalized = parseVideoInput(src.url);
              return (
                <div key={idx} className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={src.label}
                      onChange={(e) => {
                        const next = [...form.sources];
                        next[idx] = { ...next[idx], label: e.target.value };
                        setForm({ ...form, sources: next });
                      }}
                      placeholder="Nama Server"
                      className="sm:col-span-3 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100"
                    />
                    <input
                      type="text"
                      required={idx === 0}
                      value={src.url}
                      onChange={(e) => {
                        const next = [...form.sources];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setForm({ ...form, sources: next });
                      }}
                      placeholder='Tempel URL https://vidlify.to/e/... atau kode <iframe ...>'
                      className="sm:col-span-6 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100"
                    />
                    <input
                      type="text"
                      value={src.quality}
                      onChange={(e) => {
                        const next = [...form.sources];
                        next[idx] = { ...next[idx], quality: e.target.value };
                        setForm({ ...form, sources: next });
                      }}
                      placeholder="HD"
                      className="sm:col-span-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100"
                    />
                    <div className="sm:col-span-1 flex items-center justify-end gap-1">
                      {normalized && (
                        <button
                          type="button"
                          onClick={() => setPreviewUrl(previewUrl === normalized ? '' : normalized)}
                          title="Preview Player"
                          className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-zinc-300"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {form.sources.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm({ ...form, sources: form.sources.filter((_, i) => i !== idx) })
                          }
                          className="p-2 bg-zinc-800 hover:bg-red-600 rounded-lg text-zinc-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {normalized && (
                    <p className="text-[11px] text-zinc-500">
                      Embed URL:{' '}
                      <span className={isVidlifyUrl(normalized) ? 'text-emerald-400' : 'text-zinc-300'}>
                        {normalized}
                      </span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-300">Daftar Episode Vidlify *</label>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    episodes: [
                      ...form.episodes,
                      {
                        number: form.episodes.length + 1,
                        title: `Episode ${form.episodes.length + 1}`,
                        url: '',
                        quality: form.quality || 'HD',
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Episode
              </button>
            </div>

            {form.episodes.map((ep, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 bg-zinc-950 border border-zinc-800 rounded-xl">
                <input
                  type="number"
                  min={1}
                  value={ep.number}
                  onChange={(e) => {
                    const next = [...form.episodes];
                    next[idx] = { ...next[idx], number: e.target.value };
                    setForm({ ...form, episodes: next });
                  }}
                  className="sm:col-span-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100"
                />
                <input
                  type="text"
                  value={ep.title}
                  onChange={(e) => {
                    const next = [...form.episodes];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setForm({ ...form, episodes: next });
                  }}
                  placeholder="Judul Episode"
                  className="sm:col-span-3 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100"
                />
                <input
                  type="text"
                  required={idx === 0}
                  value={ep.url}
                  onChange={(e) => {
                    const next = [...form.episodes];
                    next[idx] = { ...next[idx], url: e.target.value };
                    setForm({ ...form, episodes: next });
                  }}
                  placeholder="Link Vidlify / kode iframe..."
                  className="sm:col-span-6 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100"
                />
                <div className="sm:col-span-1 flex justify-end">
                  {form.episodes.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, episodes: form.episodes.filter((_, i) => i !== idx) })
                      }
                      className="p-2 bg-zinc-800 hover:bg-red-600 rounded-lg text-zinc-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {previewUrl && (
          <div className="aspect-video w-full max-w-2xl bg-black rounded-xl overflow-hidden border border-zinc-800">
            <iframe
              src={previewUrl}
              title="Preview Vidlify"
              className="w-full h-full border-0"
              allowFullScreen
              allow="autoplay; fullscreen"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({ ...form, featured: e.target.checked })}
              className="accent-red-600 w-4 h-4"
            />
            Jadikan Banner Utama (Featured) di Beranda
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg text-sm font-semibold text-white transition-colors"
          >
            {saving && <LoaderCircle className="w-4 h-4 animate-spin" />}
            {editingSlug ? 'Simpan Perubahan' : 'Simpan & Buat Link Nonton'}
          </button>
        </div>
      </form>

      {/* Daftar Film */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
        <h2 className="text-lg font-bold mb-4">Daftar Film Tersimpan ({movies.length})</h2>
        {loadingList ? (
          <div className="flex justify-center py-8">
            <LoaderCircle className="w-6 h-6 text-red-600 animate-spin" />
          </div>
        ) : movies.length === 0 ? (
          <p className="text-sm text-zinc-500">Belum ada film yang ditambahkan.</p>
        ) : (
          <div className="space-y-3">
            {movies.map((m) => (
              <div
                key={m.id || m.slug}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-zinc-950 border border-zinc-800 rounded-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {m.poster ? (
                    <img src={m.poster} alt="" className="w-11 h-16 object-cover rounded-lg shrink-0" />
                  ) : (
                    <div className="w-11 h-16 bg-zinc-800 rounded-lg shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-zinc-100 truncate">{m.title}</h3>
                      {m.featured && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-red-600/20 text-red-400 rounded border border-red-600/30">
                          Featured
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 truncate">
                      /watch/{m.slug} &bull; {m.type === 'series' ? `${m.episodes?.length || 0} Episode` : m.quality || 'HD'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <ShareButton url={`${window.location.origin}/watch/${m.slug}`} title={m.title} compact />
                  <Link
                    to={`/watch/${m.slug}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs text-zinc-200"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Tonton
                  </Link>
                  <button
                    type="button"
                    onClick={() => startEdit(m)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs text-zinc-200"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(m)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-zinc-800 hover:bg-red-600 rounded-lg text-xs text-zinc-200"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
