import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { fetchProviderDetail, fetchProviderLinks } from '../lib/api';
import { addHistory, getLibraryStatus, setLibraryStatus } from '../lib/storage';
import VideoPlayer from '../components/VideoPlayer';
import ShareButton from '../components/ShareButton';
import { buildMediaLinks } from '../components/MovieCard';
import { ArrowLeft, Bookmark, LoaderCircle, Server, Subtitles } from 'lucide-react';

export default function Watch() {
  const params = useParams();
  const providerId = params.providerId || 'vidlify';
  const itemId = params.id || params.slug;

  const [searchParams, setSearchParams] = useSearchParams();
  const epParam = Number(searchParams.get('ep')) || 1;

  const [item, setItem] = useState(null);
  const [links, setLinks] = useState([]);
  const [subtitles, setSubtitles] = useState([]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchProviderDetail(providerId, itemId)
      .then((res) => {
        setItem(res);
        setSaved(Boolean(getLibraryStatus(res)));
        addHistory(res, { lastEpisode: epParam });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [providerId, itemId]);

  useEffect(() => {
    setLoadingLinks(true);
    setSourceIndex(0);
    fetchProviderLinks(providerId, itemId, epParam)
      .then((res) => {
        setLinks(res.links || []);
        setSubtitles(res.subtitles || []);
      })
      .catch(() => {
        setLinks([]);
        setSubtitles([]);
      })
      .finally(() => setLoadingLinks(false));

    if (item) addHistory(item, { lastEpisode: epParam });
  }, [providerId, itemId, epParam]);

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
        <p className="text-red-400">{error || 'Video tidak ditemukan.'}</p>
        <Link to="/" className="text-sm text-zinc-400 hover:text-white underline">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const isSeries = item.type === 'series' && item.episodes?.length > 0;
  const activeEpisode = isSeries
    ? item.episodes.find((e) => Number(e.number) === epParam) || item.episodes[0]
    : null;

  const currentSource = links[sourceIndex] || links[0] || null;
  const { detailPath, watchPath } = buildMediaLinks(item);
  const shareUrl = isSeries
    ? `${window.location.origin}${watchPath}?ep=${activeEpisode?.number || 1}`
    : `${window.location.origin}${watchPath}`;

  const handleToggleLibrary = () => {
    const next = saved ? null : 'watching';
    setLibraryStatus(item, next);
    setSaved(Boolean(next));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <Link
          to={detailPath}
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Info Detail
        </Link>

        <div className="flex items-center gap-2">
          <button
            onClick={handleToggleLibrary}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              saved
                ? 'bg-red-600/20 border-red-600 text-red-400'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-red-600'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            {saved ? 'Di Library' : 'Simpan'}
          </button>
          <ShareButton url={shareUrl} title={item.title} />
        </div>
      </div>

      <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 shadow-2xl mb-4">
        {loadingLinks ? (
          <div className="flex items-center justify-center h-full">
            <LoaderCircle className="w-8 h-8 text-red-600 animate-spin" />
          </div>
        ) : (
          <VideoPlayer source={currentSource} subtitles={subtitles} title={item.title} />
        )}
      </div>

      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          {item.providerName && (
            <span className="px-2 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-[11px] text-zinc-300">
              {item.providerName}
            </span>
          )}
          <h1 className="text-xl font-bold text-zinc-100">{item.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
          {isSeries && activeEpisode && (
            <span className="text-red-400 font-semibold">
              Episode {activeEpisode.number}{activeEpisode.title ? `: ${activeEpisode.title}` : ''}
            </span>
          )}
          {item.year && <span>&bull; {item.year}</span>}
          {item.duration && <span>&bull; {item.duration}</span>}
          {item.genres?.length > 0 && <span>&bull; {item.genres.join(', ')}</span>}
        </div>
        {item.overview && (
          <p className="text-sm text-zinc-400 mt-3 max-w-3xl leading-relaxed">{item.overview}</p>
        )}
      </div>

      {links.length > 0 && (
        <div className="mb-6">
          <p className="text-xs text-zinc-500 mb-2 flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5" /> Extractor / Sumber Pemutar ({links.length}):
          </p>
          <div className="flex flex-wrap gap-2">
            {links.map((src, idx) => (
              <button
                key={`${src.name}-${idx}`}
                onClick={() => setSourceIndex(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  sourceIndex === idx
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-white'
                }`}
              >
                {src.name || `Sumber ${idx + 1}`}
                {src.quality && <span className="ml-1 opacity-70">({src.quality})</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {subtitles.length > 0 && (
        <div className="mb-6 text-xs text-zinc-400 flex items-center gap-2">
          <Subtitles className="w-4 h-4 text-red-500" />
          <span>{subtitles.length} track subtitle tersedia pada pemutar video langsung.</span>
        </div>
      )}

      {isSeries && (
        <div className="mb-6">
          <p className="text-xs text-zinc-500 mb-2">Pilih Episode:</p>
          <div className="flex flex-wrap gap-2">
            {item.episodes.map((ep) => {
              const active = Number(ep.number) === Number(activeEpisode?.number);
              return (
                <button
                  key={ep.number}
                  onClick={() => setSearchParams({ ep: String(ep.number) })}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-white'
                  }`}
                >
                  Ep {ep.number}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
