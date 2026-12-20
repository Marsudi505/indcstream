import { Film } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-zinc-800 bg-[#0b0c0f]">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col items-center gap-2 text-center">
          <Link to="/" className="flex items-center gap-2">
            <Film className="w-5 h-5 text-red-600" />
            <span className="font-bold">
              Indc<span className="text-red-600">Stream</span>
            </span>
          </Link>
          <p className="text-zinc-500 text-xs">
            Media Center Berbasis Ekstensi &amp; Koleksi Vidlify
          </p>
        </div>
      </div>
    </footer>
  );
}
