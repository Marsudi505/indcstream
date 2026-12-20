import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchExtensions,
  installExtensionApi,
  toggleExtensionApi,
  testExtensionApi,
  removeExtensionApi,
  addRepoApi,
  removeRepoApi,
  verifyAdminAuth,
} from '../lib/api';
import { getSavedAdminAuth, saveAdminAuth } from '../lib/storage';
import {
  Puzzle,
  Plus,
  Trash2,
  Power,
  FlaskConical,
  LoaderCircle,
  Lock,
  FolderGit2,
  CheckCircle2,
  RefreshCw,
  Info,
} from 'lucide-react';

const CUSTOM_JS_TEMPLATE = `// Contoh MainAPI Provider untuk IndcStream (ESM)
import { loadExtractor } from '../../extractors/index.js';

export default {
  name: 'Provider Kustom',
  description: 'Sumber video modular bergaya CloudStream',
  lang: 'id',
  supportedTypes: ['movie'],

  async getMainPage() {
    return [
      {
        title: 'Pilihan Editor',
        items: [
          {
            id: 'contoh-1',
            slug: 'contoh-1',
            providerId: 'provider-kustom',
            providerName: 'Provider Kustom',
            title: 'Big Buck Bunny (Demo)',
            type: 'movie',
            poster: 'https://upload.wikimedia.org/wikipedia/commons/c/c5/Big_buck_bunny_poster_big.jpg',
            year: '2008',
            quality: 'HD',
          },
        ],
      },
    ];
  },

  async search(query) {
    const pages = await this.getMainPage();
    return pages.flatMap((p) => p.items).filter((i) => i.title.toLowerCase().includes(query.toLowerCase()));
  },

  async load(id) {
    return {
      id,
      slug: id,
      providerId: 'provider-kustom',
      providerName: 'Provider Kustom',
      title: 'Big Buck Bunny (Demo)',
      type: 'movie',
      poster: 'https://upload.wikimedia.org/wikipedia/commons/c/c5/Big_buck_bunny_poster_big.jpg',
      overview: 'Contoh film domain publik dari provider JS kustom.',
      year: '2008',
      quality: 'HD',
    };
  },

  async loadLinks() {
    return loadExtractor('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', {
      label: 'Direct MP4',
      quality: '1080p',
    });
  },
};`;

const REPO_JSON_EXAMPLE = `{
  "name": "Repo Video Saya",
  "description": "Daftar playlist & JSON feed pribadi",
  "plugins": [
    {
      "id": "koleksi-1",
      "name": "Koleksi Film Pribadi",
      "description": "Katalog JSON feed",
      "lang": "id",
      "type": "json-feed",
      "url": "https://domainanda.com/feed.json"
    },
    {
      "id": "tv-publik",
      "name": "Playlist M3U",
      "lang": "id",
      "type": "m3u",
      "url": "https://domainanda.com/playlist.m3u"
    }
  ]
}`;

export default function Extensions({ initialTab = 'extensions' }) {
  const [tab, setTab] = useState(initialTab);
  const [providers, setProviders] = useState([]);
  const [repos, setRepos] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState('');
  const [notice, setNotice] = useState(null);

  const [auth, setAuth] = useState(getSavedAdminAuth());
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  const [repoUrl, setRepoUrl] = useState('');
  const [addingRepo, setAddingRepo] = useState(false);
  const [extType, setExtType] = useState('m3u');
  const [extName, setExtName] = useState('');
  const [extDesc, setExtDesc] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [extContent, setExtContent] = useState('');
  const [extCode, setExtCode] = useState(CUSTOM_JS_TEMPLATE);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchExtensions();
      setProviders(data.providers || []);
      setRepos(data.repos || []);
      setCatalog(data.catalog || []);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdminUnlock = async (e) => {
    e.preventDefault();
    try {
      const u = usernameInput.trim();
      await verifyAdminAuth(u, passwordInput);
      saveAdminAuth(u, passwordInput);
      setAuth({ username: u, password: passwordInput });
      setPasswordInput('');
      setNotice({ type: 'success', text: 'Akses admin aktif untuk kelola ekstensi & repository.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleToggle = async (p) => {
    if (!auth) {
      setNotice({ type: 'error', text: 'Login admin terlebih dahulu untuk mengubah status ekstensi.' });
      return;
    }
    try {
      await toggleExtensionApi(p.id, !p.enabled, auth);
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleTest = async (p) => {
    setTestingId(p.id);
    setNotice(null);
    try {
      const res = await testExtensionApi(p.id);
      setNotice({
        type: 'success',
        text: `Ekstensi "${p.name}" aktif: ${res.sectionsCount} baris beranda, ${res.totalItems} item.`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: `Tes "${p.name}" gagal: ${err.message}` });
    } finally {
      setTestingId('');
    }
  };

  const handleInstall = async (e) => {
    e.preventDefault();
    if (!auth) return;
    setSubmitting(true);
    setNotice(null);
    try {
      await installExtensionApi(
        {
          name: extName,
          description: extDesc,
          type: extType,
          url: extUrl,
          content: extType === 'm3u' ? extContent : undefined,
          code: extType === 'custom-js' ? extCode : undefined,
        },
        auth
      );
      setExtName('');
      setExtDesc('');
      setExtUrl('');
      setExtContent('');
      setNotice({ type: 'success', text: 'Ekstensi berhasil dipasang & langsung aktif.' });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddRepo = async (e) => {
    e.preventDefault();
    if (!auth || !repoUrl.trim()) return;
    setAddingRepo(true);
    setNotice(null);
    try {
      const res = await addRepoApi(repoUrl.trim(), auth);
      setRepoUrl('');
      setNotice({
        type: 'success',
        text: `Repository "${res.repo?.name}" berhasil ditambahkan (${res.repo?.plugins?.length || 0} entri ditemukan).`,
      });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setAddingRepo(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            {tab === 'repos' ? (
              <FolderGit2 className="w-6 h-6 text-red-500" />
            ) : (
              <Puzzle className="w-6 h-6 text-red-500" />
            )}
            {tab === 'repos' ? 'Tambah & Kelola Repository' : 'Ekstensi Terpasang'}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Pasang repository Anda sendiri (`plugins.json` / `repo.json` / `cloudstreamrepo://`) atau kelola ekstensi aktif.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/extensions"
            onClick={() => setTab('extensions')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              tab === 'extensions'
                ? 'bg-red-600 border-red-600 text-white'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white'
            }`}
          >
            <Puzzle className="w-3.5 h-3.5" /> Ekstensi ({providers.length})
          </Link>
          <Link
            to="/repos"
            onClick={() => setTab('repos')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              tab === 'repos'
                ? 'bg-red-600 border-red-600 text-white'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white'
            }`}
          >
            <FolderGit2 className="w-3.5 h-3.5" /> Tambah Repo ({repos.length})
          </Link>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
              : 'bg-red-950/50 border-red-700/60 text-red-300'
          }`}
        >
          {notice.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {!auth && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold mb-1 flex items-center gap-2">
            <Lock className="w-4 h-4 text-red-500" /> Login Admin Diperlukan untuk Tambah / Ubah
          </h2>
          <p className="text-xs text-zinc-400 mb-3">
            Masuk dengan username &amp; password admin untuk menambahkan repository sendiri atau memasang/menonaktifkan ekstensi.
          </p>
          <form onSubmit={handleAdminUnlock} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Username admin..."
              required
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm"
            />
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Password admin..."
              required
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white shrink-0"
            >
              Masuk Admin
            </button>
          </form>
        </div>
      )}

      {tab === 'repos' ? (
        <div className="space-y-6">
          {/* Form Tambah Repository Sendiri */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Plus className="w-4 h-4 text-red-500" /> Tambah Repository Baru
            </h2>
            <p className="text-xs text-zinc-400">
              Tempel URL <code className="text-zinc-200">https://.../plugins.json</code>, <code className="text-zinc-200">repo.json</code>, atau link <code className="text-zinc-200">cloudstreamrepo://...</code>.
            </p>
            <form onSubmit={handleAddRepo} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://raw.githubusercontent.com/.../plugins.json atau cloudstreamrepo://..."
                required
                className="flex-1 px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm"
              />
              <button
                type="submit"
                disabled={!auth || addingRepo}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg text-xs font-semibold text-white shrink-0"
              >
                {addingRepo && <LoaderCircle className="w-3.5 h-3.5 animate-spin" />}
                {addingRepo ? 'Memuat...' : 'Tambah Repository'}
              </button>
            </form>
          </div>

          {/* Daftar Repository Tersimpan */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold">Repository Tersimpan ({repos.length})</h2>
            {repos.length === 0 ? (
              <p className="text-xs text-zinc-500">Belum ada repository yang ditambahkan.</p>
            ) : (
              <div className="space-y-4">
                {repos.map((r) => (
                  <div key={r.url} className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-zinc-100">{r.name}</h3>
                        {r.description && <p className="text-xs text-zinc-400 mt-0.5">{r.description}</p>}
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">{r.url}</p>
                      </div>
                      {auth && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await addRepoApi(r.url, auth);
                              setNotice({ type: 'success', text: `Repository "${r.name}" diperbarui.` });
                              load();
                            }}
                            title="Refresh Repository"
                            className="p-1.5 bg-zinc-800 hover:bg-zinc-700 rounded text-zinc-300"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await removeRepoApi(r.url, auth);
                              load();
                            }}
                            title="Hapus Repository"
                            className="p-1.5 bg-zinc-800 hover:bg-red-600 rounded text-zinc-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {r.plugins?.length === 0 ? (
                      <p className="text-xs text-zinc-500">Tidak ada plugin di manifest ini.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-zinc-800">
                        {r.plugins.map((pl) => {
                          const installed = providers.some((p) => p.id === pl.id);
                          const isSupported = pl.supported !== false && ['m3u', 'json-feed'].includes(pl.type);
                          return (
                            <div key={pl.id} className="p-3 bg-zinc-900 border border-zinc-800 rounded-lg flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-zinc-200 truncate">{pl.name}</p>
                                <p className="text-[11px] text-zinc-500 truncate">
                                  {pl.type.toUpperCase()} &bull; {pl.lang || 'id'}
                                </p>
                              </div>
                              {isSupported ? (
                                <button
                                  type="button"
                                  disabled={!auth || installed}
                                  onClick={async () => {
                                    await installExtensionApi(pl, auth);
                                    setNotice({ type: 'success', text: `Ekstensi "${pl.name}" dipasang.` });
                                    load();
                                  }}
                                  className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 ${
                                    installed
                                      ? 'bg-zinc-800 text-zinc-500'
                                      : 'bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white'
                                  }`}
                                >
                                  {installed ? 'Terpasang' : 'Install'}
                                </button>
                              ) : (
                                <span className="text-[10px] px-2 py-1 rounded bg-amber-950/60 border border-amber-700/40 text-amber-300 shrink-0">
                                  Android APK (.cs3)
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Panduan Buat Format Repo JSON Sendiri */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Info className="w-4 h-4 text-red-500" /> Format JSON untuk Membuat Repository Sendiri
            </h2>
            <p className="text-xs text-zinc-400">
              Simpan JSON berikut di GitHub Raw / Gist / server Anda dengan tipe <code className="text-zinc-200">m3u</code> atau <code className="text-zinc-200">json-feed</code>, lalu tempel URL-nya di form di atas:
            </p>
            <pre className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-xl text-[11px] text-zinc-300 overflow-x-auto font-mono">
              {REPO_JSON_EXAMPLE}
            </pre>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Daftar Ekstensi Terpasang */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
            <h2 className="text-lg font-bold mb-4">Ekstensi Terpasang ({providers.length})</h2>
            {loading ? (
              <div className="flex justify-center py-8">
                <LoaderCircle className="w-6 h-6 text-red-600 animate-spin" />
              </div>
            ) : (
              <div className="space-y-3">
                {providers.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-zinc-950 border border-zinc-800 rounded-xl"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-zinc-100">{p.name}</h3>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 uppercase">
                          {p.type}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 uppercase">
                          {p.lang}
                        </span>
                        {p.builtin && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-600/30">
                            Bawaan
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">{p.description}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTest(p)}
                        disabled={testingId === p.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs text-zinc-200"
                      >
                        {testingId === p.id ? (
                          <LoaderCircle className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FlaskConical className="w-3.5 h-3.5" />
                        )}
                        Tes
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggle(p)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          p.enabled
                            ? 'bg-emerald-600/20 border-emerald-600/50 text-emerald-300'
                            : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {p.enabled ? 'Aktif' : 'Nonaktif'}
                      </button>

                      {!p.builtin && auth && (
                        <button
                          type="button"
                          onClick={async () => {
                            await removeExtensionApi(p.id, auth);
                            load();
                          }}
                          className="p-1.5 bg-zinc-800 hover:bg-red-600 rounded-lg text-zinc-300"
                          title="Hapus Ekstensi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {auth && (
            <>
              {catalog.length > 0 && (
                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold">Katalog Ekstensi Publik (Siap Pasang)</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Playlist legal &amp; terbuka dari ekosistem CloudStream / iptv-org — klik Install untuk memasang ke IndcStream.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {catalog.map((item) => {
                      const installed = providers.some((p) => p.id === item.id);
                      return (
                        <div key={item.id} className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-xl flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-semibold text-zinc-100">{item.name}</h3>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 uppercase">
                                {item.lang}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-400 mt-1">{item.description}</p>
                          </div>
                          <button
                            type="button"
                            disabled={installed}
                            onClick={async () => {
                              await installExtensionApi(item, auth);
                              setNotice({ type: 'success', text: `Ekstensi "${item.name}" berhasil dipasang!` });
                              load();
                            }}
                            className={`w-full py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              installed
                                ? 'bg-zinc-800 text-zinc-500 cursor-default'
                                : 'bg-red-600 hover:bg-red-700 text-white'
                            }`}
                          >
                            {installed ? 'Sudah Terpasang' : 'Install Ekstensi'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Pasang Ekstensi Manual */}
              <form onSubmit={handleInstall} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Plus className="w-4 h-4 text-red-500" /> Pasang Ekstensi Manual
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Tipe Ekstensi</label>
                    <select
                      value={extType}
                      onChange={(e) => setExtType(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs"
                    >
                      <option value="m3u">Playlist M3U / IPTV</option>
                      <option value="json-feed">JSON Feed Katalog</option>
                      <option value="custom-js">Custom JS Provider (MainAPI)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Nama Sumber *</label>
                    <input
                      type="text"
                      required
                      value={extName}
                      onChange={(e) => setExtName(e.target.value)}
                      placeholder="Contoh: TV Publik / Koleksi 2"
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <input
                  type="text"
                  value={extDesc}
                  onChange={(e) => setExtDesc(e.target.value)}
                  placeholder="Deskripsi singkat (opsional)..."
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs"
                />

                {(extType === 'm3u' || extType === 'json-feed') && (
                  <input
                    type="url"
                    value={extUrl}
                    onChange={(e) => setExtUrl(e.target.value)}
                    placeholder={extType === 'm3u' ? 'URL file .m3u / .m3u8 playlist...' : 'URL endpoint JSON...'}
                    required={extType === 'json-feed' || !extContent.trim()}
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs"
                  />
                )}

                {extType === 'm3u' && (
                  <textarea
                    rows={4}
                    value={extContent}
                    onChange={(e) => setExtContent(e.target.value)}
                    placeholder="Atau tempel isi #EXTM3U langsung di sini jika tidak memakai URL..."
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs font-mono"
                  />
                )}

                {extType === 'custom-js' && (
                  <textarea
                    rows={10}
                    value={extCode}
                    onChange={(e) => setExtCode(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs font-mono"
                  />
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white"
                >
                  {submitting ? 'Memasang...' : 'Pasang & Aktifkan Ekstensi'}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
