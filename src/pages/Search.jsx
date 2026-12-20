import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { searchAllProviders } from '../lib/api';
import MovieCard from '../components/MovieCard';
import { LoaderCircle, Search as SearchIcon } from 'lucide-react';

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const [input, setInput] = useState(q);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setInput(q);
    if (!q.trim()) {
      setGroups([]);
      return;
    }
    setLoading(true);
    searchAllProviders(q.trim())
      .then((res) => setGroups(res.groups || []))
      .catch(() => setGroups([]))
      .finally(() => setLoading(false));
  }, [q]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (input.trim()) {
      setSearchParams({ q: input.trim() });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <form onSubmit={handleSubmit} className="max-w-xl mb-8">
        <div className="relative">
          <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Cari judul di semua ekstensi aktif..."
            className="w-full pl-10 pr-24 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-red-600"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3.5 py-1.5 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white"
          >
            Cari
          </button>
        </div>
      </form>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <LoaderCircle className="w-8 h-8 text-red-600 animate-spin" />
        </div>
      ) : !q.trim() ? (
        <div className="text-center text-zinc-500 py-20">
          Ketik kata kunci untuk mencari di semua ekstensi yang aktif.
        </div>
      ) : groups.length === 0 ? (
        <div className="text-center text-zinc-500 py-20">
          Tidak ada hasil untuk &ldquo;{q}&rdquo;.
        </div>
      ) : (
        <div className="space-y-10">
          {groups.map((group) => (
            <div key={group.providerId}>
              <div className="flex items-baseline gap-2 mb-4">
                <h2 className="text-lg font-bold text-zinc-100">{group.providerName}</h2>
                <span className="text-xs text-zinc-500">({group.items.length} hasil)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {group.items.map((item) => (
                  <MovieCard key={`${group.providerId}-${item.id}`} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
