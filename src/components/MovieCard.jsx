import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Copy, Check, Star, Film } from 'lucide-react';

export function buildMediaLinks(item) {
  const providerId = item.providerId || 'vidlify';
  const id = encodeURIComponent(item.slug || item.id);
  const detailPath = providerId === 'vidlify' ? `/detail/${id}` : `/detail/${encodeURIComponent(providerId)}/${id}`;
  const watchPath = providerId === 'vidlify' ? `/watch/${id}` : `/watch/${encodeURIComponent(providerId)}/${id}`;
  return { detailPath, watchPath };
}

export default function MovieCard({ item }) {
  const [copied, setCopied] = useState(false);
  const { detailPath, watchPath } = buildMediaLinks(item);
  const fullWatchUrl = `${window.location.origin}${watchPath}`;

  const handleCopy = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(fullWatchUrl);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="group relative">
      <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800/80">
        <Link to={detailPath} className="block w-full h-full">
          {item.poster ? (
            <img
              src={item.poster}
              alt={item.title}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600 p-3 text-center">
              <Film className="w-8 h-8 mb-2 opacity-40" />
              <span className="text-xs line-clamp-2">{item.title}</span>
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

          {item.quality && (
            <div className="absolute top-2 left-2 bg-red-600 px-2 py-0.5 rounded-md shadow">
              <span className="text-[10px] font-bold uppercase tracking-wide text-white">
                {item.type === 'series' ? `SERIES · ${item.quality}` : item.quality}
              </span>
            </div>
          )}

          {item.rating && (
            <div className="absolute top-2 right-2 bg-black/75 backdrop-blur-sm px-2 py-0.5 rounded-md flex items-center gap-1">
              <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
              <span className="text-xs font-medium">{item.rating}</span>
            </div>
          )}
        </Link>

        <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          <Link
            to={watchPath}
            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-white" /> Tonton
          </Link>
          <button
            type="button"
            onClick={handleCopy}
            title="Salin Link Nonton"
            className="p-1.5 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-200 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <Link to={detailPath} className="block mt-2 px-1">
        <h3 className="text-sm font-medium text-zinc-200 line-clamp-2 group-hover:text-red-400 transition-colors">
          {item.title}
        </h3>
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 mt-0.5 truncate">
          {item.year && <span>{item.year}</span>}
          {item.year && item.providerName && <span>&bull;</span>}
          {item.providerName && <span className="truncate">{item.providerName}</span>}
        </div>
      </Link>
    </div>
  );
}
