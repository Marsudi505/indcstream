import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MovieCard from './MovieCard';

export default function MovieRow({ title, subtitle, items }) {
  const scrollRef = useRef(null);

  const scroll = (dir) => {
    if (scrollRef.current) {
      const amount = scrollRef.current.clientWidth * 0.75;
      scrollRef.current.scrollBy({ left: dir === 'left' ? -amount : amount, behavior: 'smooth' });
    }
  };

  if (!items || items.length === 0) return null;

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3 px-4">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="text-lg font-bold text-zinc-100 truncate">{title}</h2>
          {subtitle && (
            <span className="text-xs text-zinc-500 shrink-0">{subtitle}</span>
          )}
        </div>
        <div className="flex gap-1 shrink-0">
          <button
            type="button"
            onClick={() => scroll('left')}
            className="p-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 transition-colors"
            aria-label="Geser Kiri"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll('right')}
            className="p-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 transition-colors"
            aria-label="Geser Kanan"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto px-4 pb-2"
        style={{ scrollbarWidth: 'none' }}
      >
        {items.map((item) => (
          <div key={`${item.providerId || 'v'}-${item.id || item.slug}`} className="w-[140px] sm:w-[165px] shrink-0">
            <MovieCard item={item} />
          </div>
        ))}
      </div>
    </div>
  );
}
