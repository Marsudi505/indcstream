import { useState, useEffect } from 'react';
import { getLibrary, getHistory, setLibraryStatus, clearHistory, WATCH_STATUSES } from '../lib/storage';
import MovieCard from '../components/MovieCard';
import { Bookmark, Trash2 } from 'lucide-react';

export default function Library() {
  const [tab, setTab] = useState('all');
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);

  const refresh = () => {
    setItems(getLibrary());
    setHistory(getHistory());
  };

  useEffect(() => {
    refresh();
  }, []);

  const visibleItems =
    tab === 'history'
      ? history
      : tab === 'all'
        ? items
        : items.filter((i) => i.status === tab);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-red-500" /> Library &amp; Riwayat
        </h1>
        {tab === 'history' && history.length > 0 && (
          <button
            onClick={() => {
              clearHistory();
              refresh();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-xs text-zinc-300"
          >
            <Trash2 className="w-3.5 h-3.5" /> Bersihkan Riwayat
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { key: 'all', label: `Semua (${items.length})` },
          ...WATCH_STATUSES.map((s) => ({
            key: s.key,
            label: `${s.label} (${items.filter((i) => i.status === s.key).length})`,
          })),
          { key: 'history', label: `Riwayat (${history.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              tab === t.key
                ? 'bg-red-600 border-red-600 text-white'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {visibleItems.length === 0 ? (
        <div className="text-center text-zinc-500 py-20">
          <Bookmark className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>Belum ada judul pada kategori ini.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {visibleItems.map((item) => (
            <div key={`${item.providerId}-${item.id}`} className="relative group">
              <MovieCard item={item} />
              {tab !== 'history' && (
                <button
                  onClick={() => {
                    setLibraryStatus(item, null);
                    refresh();
                  }}
                  title="Hapus dari Library"
                  className="absolute top-2 right-2 p-1.5 bg-black/75 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 z-20"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
