import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { fetchProviderDetail } from '../lib/api';
import { getLibraryStatus, setLibraryStatus, WATCH_STATUSES } from '../lib/storage';
import ShareButton from '../components/ShareButton';
import { buildMediaLinks } from '../components/MovieCard';
import { ArrowLeft, Bookmark, Calendar, Clock, LoaderCircle, Play, Star, Film } from 'lucide-react';

export default function Detail() {
  const params = useParams();
  const providerId = params.providerId || 'vidlify';
  const itemId = params.id || params.slug;

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [libStatus, setLibStatus] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchProviderDetail(providerId, itemId)
      .then((res) => {
        setItem(res);
        setLibStatus(getLibraryStatus(res));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [providerId, itemId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LoaderCircle className="w-8 h-8 text-red-600 animate-spin" />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
        <p className="text-red-400">{error || 'Konten tidak ditemukan.'}</p>
        <Link to="/" className="text-sm text-zinc-400 hover:text-white underline">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const { watchPath } = buildMediaLinks(item);
  const watchUrl = `${window.location.origin}${watchPath}`;
  const banner = item.backdrop || item.poster;

  const handleStatusChange = (statusKey) => {
    const next = libStatus === statusKey ? null : statusKey;
    setLibraryStatus(item, next);
    setLibStatus(next);
  };

  return (
    <div>
      <div className="relative h-[28vh] sm:h-[38vh] overflow-hidden bg-zinc-950">
        {banner ? (
          <img src={banner} alt="" className="w-full h-full object-cover opacity-65" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-red-950/30 via-zinc-900 to-[#0b0c0f]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c0f] via-[#0b0c0f]/75 to-transparent" />
      </div>

      <div className="max-w-5xl mx-auto px-4 -mt-24 relative z-10 pb-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-sm text-zinc-300 hover:text-white mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Beranda
        </Link>

        <div className="flex flex-col sm:flex-row gap-6">
          <div className="w-40 sm:w-48 shrink-0">
            {item.poster ? (
              <img src={item.poster} alt={item.title} className="w-full aspect-[2/3] object-cover rounded-xl shadow-2xl border border-zinc-800" />
            ) : (
              <div className="w-full aspect-[2/3] bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-center text-zinc-600">
                <Film className="w-10 h-10 opacity-40" />
              </div>
            )}
          </div>

          <div className="flex-1 pt-2 sm:pt-8">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {item.providerName && (
                <span className="px-2 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-xs text-zinc-200">
                  {item.providerName}
                </span>
              )}
              {item.quality && (
                <span className="px-2 py-0.5 bg-red-600 rounded text-xs font-bold uppercase">
                  {item.quality}
                </span>
              )}
              <span className="px-2 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-xs text-zinc-300 uppercase">
                {item.type === 'series' ? 'Series' : 'Film'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold mb-2">{item.title}</h1>

            <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-400 mb-4">
              {item.year && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" /> {item.year}
                </span>
              )}
              {item.duration && (
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" /> {item.duration}
                </span>
              )}
              {item.rating && (
                <span className="flex items-center gap-1">
                  <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" /> {item.rating}
                </span>
              )}
              {item.genres?.length > 0 && (
                <span className="text-zinc-500">{item.genres.join(', ')}</span>
              )}
            </div>

            <p className="text-zinc-300 text-sm leading-relaxed mb-6">
              {item.overview || 'Sinopsis tidak tersedia.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-5">
              <Link
                to={watchPath}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-semibold transition-colors"
              >
                <Play className="w-4 h-4 fill-white" /> Tonton Sekarang
              </Link>
              <ShareButton url={watchUrl} title={item.title} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-500 inline-flex items-center gap-1 mr-1">
                <Bookmark className="w-3.5 h-3.5" /> Library:
              </span>
              {WATCH_STATUSES.map((st) => (
                <button
                  key={st.key}
                  onClick={() => handleStatusChange(st.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    libStatus === st.key
                      ? 'bg-red-600/20 border-red-600 text-red-400'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {item.type === 'series' && item.episodes?.length > 0 && (
          <div className="mt-10">
            <h2 className="text-lg font-bold mb-3">Daftar Episode ({item.episodes.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {item.episodes.map((ep) => (
                <Link
                  key={ep.number}
                  to={`${watchPath}?ep=${ep.number}`}
                  className="flex items-center justify-between p-3.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-red-600/60 rounded-xl transition-all"
                >
                  <div>
                    <p className="text-xs text-red-400 font-semibold">Episode {ep.number}</p>
                    <p className="text-sm font-medium text-zinc-200 line-clamp-1">{ep.title || `Episode ${ep.number}`}</p>
                  </div>
                  <Play className="w-4 h-4 text-zinc-400 shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
