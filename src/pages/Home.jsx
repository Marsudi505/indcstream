import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { fetchHome } from '../lib/api';
import { getHistory, clearHistory } from '../lib/storage';
import MovieRow from '../components/MovieRow';
import ShareButton from '../components/ShareButton';
import { buildMediaLinks } from '../components/MovieCard';
import { LoaderCircle, Play, PlusCircle, Puzzle, RefreshCw, History, Trash2 } from 'lucide-react';

export default function Home() {
  const [activeProvider, setActiveProvider] = useState('all');
  const [providers, setProviders] = useState([]);
  const [sections, setSections] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async (provider = activeProvider) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchHome(provider);
      setProviders((res.providers || []).filter((p) => p.enabled));
      setSections(res.sections || []);
      setHistory(getHistory());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(activeProvider);
  }, [activeProvider]);

  const hero = useMemo(() => {
    for (const sec of sections) {
      const featured = (sec.items || []).find((i) => i.featured);
      if (featured) return featured;
    }
    return sections[0]?.items?.[0] || null;
  }, [sections]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LoaderCircle className="w-8 h-8 text-red-600 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
        <p className="text-zinc-400">Gagal memuat konten: {error}</p>
        <button
          onClick={() => load(activeProvider)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-medium transition-colors"
        >
          <RefreshCw className="w-4 h-4" /> Coba Lagi
        </button>
      </div>
    );
  }

  const heroImage = hero?.backdrop || hero?.poster;
  const heroLinks = hero ? buildMediaLinks(hero) : null;

  return (
    <div>
      {hero && (
        <div className="relative h-[42vh] sm:h-[52vh] overflow-hidden bg-zinc-950">
          {heroImage ? (
            <img
              src={heroImage}
              alt={hero.title}
              className="w-full h-full object-cover opacity-75"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-red-950/40 via-zinc-900 to-[#0b0c0f]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c0f] via-[#0b0c0f]/65 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-10 max-w-7xl mx-auto">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {hero.providerName && (
                <span className="px-2 py-0.5 bg-zinc-800/90 border border-zinc-700 rounded text-[11px] font-medium text-zinc-200">
                  {hero.providerName}
                </span>
              )}
              {hero.quality && (
                <span className="px-2 py-0.5 bg-red-600 rounded text-[11px] font-bold uppercase">
                  {hero.quality}
                </span>
              )}
              {hero.year && <span className="text-xs text-zinc-300">{hero.year}</span>}
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold mb-2 drop-shadow-lg line-clamp-2">
              {hero.title}
            </h1>
            <p className="text-zinc-300 text-sm sm:text-base line-clamp-3 max-w-xl mb-5">
              {hero.overview || 'Siap diputar langsung di IndcStream.'}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={heroLinks.watchPath}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-semibold transition-colors"
              >
                <Play className="w-4 h-4 fill-white" /> Tonton Sekarang
              </Link>
              <Link
                to={heroLinks.detailPath}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-zinc-800/90 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-sm font-medium transition-colors"
              >
                Info Detail
              </Link>
              <ShareButton
                url={`${window.location.origin}${heroLinks.watchPath}`}
                title={hero.title}
                compact
              />
            </div>
          </div>
        </div>
      )}

      {/* Source / Provider Switcher ala CloudStream */}
      <div className="max-w-7xl mx-auto px-4 pt-6 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveProvider('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                activeProvider === 'all'
                  ? 'bg-red-600 border-red-600 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              Semua Sumber
            </button>
            {providers.map((p) => (
              <button
                key={p.id}
                onClick={() => setActiveProvider(p.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  activeProvider === p.id
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/extensions"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-xs text-zinc-300"
            >
              <Puzzle className="w-3.5 h-3.5 text-red-500" /> Atur Ekstensi
            </Link>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-xs text-zinc-300"
            >
              <PlusCircle className="w-3.5 h-3.5 text-red-500" /> Tambah Vidlify
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-6 pb-8">
        {history.length > 0 && activeProvider === 'all' && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3 px-4">
              <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                <History className="w-5 h-5 text-red-500" /> Lanjut Nonton
              </h2>
              <button
                onClick={() => {
                  clearHistory();
                  setHistory([]);
                }}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300"
              >
                <Trash2 className="w-3.5 h-3.5" /> Bersihkan
              </button>
            </div>
            <MovieRow title="" items={history.slice(0, 12)} />
          </div>
        )}

        {sections.length === 0 ? (
          <div className="max-w-xl mx-auto px-4 py-16 text-center">
            <p className="text-zinc-400 text-sm mb-4">
              Belum ada konten dari sumber yang dipilih. Tambahkan film Vidlify di Kelola Film atau aktifkan ekstensi lain.
            </p>
            <div className="flex justify-center gap-3">
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white"
              >
                <PlusCircle className="w-4 h-4" /> Tambah Film Vidlify
              </Link>
              <Link
                to="/extensions"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs font-medium text-zinc-200"
              >
                <Puzzle className="w-4 h-4" /> Kelola Ekstensi
              </Link>
            </div>
          </div>
        ) : (
          sections.map((sec, idx) => (
            <MovieRow
              key={`${sec.providerId}-${sec.title}-${idx}`}
              title={sec.title}
              subtitle={sec.providerName}
              items={sec.items}
            />
          ))
        )}
      </div>
    </div>
  );
}
