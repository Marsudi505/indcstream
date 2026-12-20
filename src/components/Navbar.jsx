import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, Film, Bookmark, Puzzle, FolderGit2, PlusCircle, Menu, X } from 'lucide-react';

export default function Navbar() {
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
      setMobileOpen(false);
    }
  };

  const navLinkClass = (path) =>
    `text-sm transition-colors inline-flex items-center gap-1.5 ${
      location.pathname === path ? 'text-white font-medium' : 'text-zinc-400 hover:text-white'
    }`;

  return (
    <nav className="sticky top-0 z-50 bg-[#0b0c0f]/90 backdrop-blur-md border-b border-zinc-800">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <Film className="w-6 h-6 text-red-600" />
          <span className="text-lg font-bold tracking-tight">
            Indc<span className="text-red-600">Stream</span>
          </span>
        </Link>

        <form onSubmit={handleSearch} className="hidden sm:flex flex-1 max-w-md ml-4">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari di semua ekstensi..."
              className="w-full pl-9 pr-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-red-600 transition-colors"
            />
          </div>
        </form>

        <div className="hidden md:flex items-center gap-5 ml-auto">
          <Link to="/" className={navLinkClass('/')}>
            Beranda
          </Link>
          <Link to="/library" className={navLinkClass('/library')}>
            <Bookmark className="w-4 h-4" /> Library
          </Link>
          <Link to="/extensions" className={navLinkClass('/extensions')}>
            <Puzzle className="w-4 h-4" /> Ekstensi
          </Link>
          <Link to="/repos" className={navLinkClass('/repos')}>
            <FolderGit2 className="w-4 h-4" /> Repository
          </Link>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Kelola Film
          </Link>
        </div>

        <button
          className="md:hidden ml-auto text-zinc-400 hover:text-white"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-zinc-800 bg-[#0b0c0f] px-4 py-3 space-y-3">
          <form onSubmit={handleSearch}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari di semua ekstensi..."
                className="w-full pl-9 pr-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-red-600"
              />
            </div>
          </form>
          <Link to="/" className="block text-sm text-zinc-300 hover:text-white" onClick={() => setMobileOpen(false)}>
            Beranda
          </Link>
          <Link to="/library" className="block text-sm text-zinc-300 hover:text-white" onClick={() => setMobileOpen(false)}>
            Library
          </Link>
          <Link to="/extensions" className="block text-sm text-zinc-300 hover:text-white" onClick={() => setMobileOpen(false)}>
            Ekstensi
          </Link>
          <Link to="/repos" className="block text-sm text-zinc-300 hover:text-white" onClick={() => setMobileOpen(false)}>
            Repository
          </Link>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white"
            onClick={() => setMobileOpen(false)}
          >
            <PlusCircle className="w-3.5 h-3.5" /> Kelola Film
          </Link>
        </div>
      )}
    </nav>
  );
}
