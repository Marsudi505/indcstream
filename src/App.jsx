import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Search from './pages/Search';
import Detail from './pages/Detail';
import Watch from './pages/Watch';
import Library from './pages/Library';
import Extensions from './pages/Extensions';
import Admin from './pages/Admin';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#0b0c0f] text-zinc-100 font-sans">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/search" element={<Search />} />
            <Route path="/detail/:slug" element={<Detail />} />
            <Route path="/detail/:providerId/:id" element={<Detail />} />
            <Route path="/watch/:slug" element={<Watch />} />
            <Route path="/watch/:providerId/:id" element={<Watch />} />
            <Route path="/library" element={<Library />} />
            <Route path="/favorites" element={<Library />} />
            <Route path="/extensions" element={<Extensions initialTab="extensions" />} />
            <Route path="/repos" element={<Extensions initialTab="repos" />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
