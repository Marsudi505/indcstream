import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { ExternalLink, AlertTriangle } from 'lucide-react';

export default function VideoPlayer({ source, subtitles = [], title = 'Video' }) {
  const videoRef = useRef(null);
  const [playError, setPlayError] = useState('');

  const url = source?.url || '';
  const isHls = Boolean(source?.isHls) || /\.m3u8(\?|$)/i.test(url);
  const isDirectVideo = Boolean(source?.isDirectVideo) || /\.(mp4|webm|m4v|ogg|mov)(\?|$)/i.test(url);
  const isHttpOnHttps = typeof window !== 'undefined' && window.location.protocol === 'https:' && /^http:\/\//i.test(url);

  useEffect(() => {
    setPlayError('');
    const video = videoRef.current;
    if (!video || !url || !isHls || isHttpOnHttps) return;

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
      return;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data?.fatal) {
          setPlayError('Stream tidak dapat dimuat di browser (kemungkinan offline, geo-blocked, atau dibatasi CORS).');
          hls.destroy();
        }
      });
      return () => hls.destroy();
    }
  }, [url, isHls, isHttpOnHttps]);

  if (!url) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-500 text-sm">
        Link stream tidak tersedia.
      </div>
    );
  }

  if (isHttpOnHttps && (isHls || isDirectVideo)) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 px-6 text-center bg-zinc-950">
        <AlertTriangle className="w-8 h-8 text-amber-400" />
        <p className="text-sm text-zinc-300 max-w-md">
          Stream ini memakai HTTP biasa sehingga diblokir oleh browser di halaman HTTPS.
        </p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Buka Stream di Tab / Player Eksternal
        </a>
      </div>
    );
  }

  if (isHls || isDirectVideo) {
    return (
      <div className="relative w-full h-full bg-black">
        <video
          ref={videoRef}
          key={url}
          src={isHls ? undefined : url}
          controls
          playsInline
          crossOrigin={subtitles.length > 0 ? 'anonymous' : undefined}
          onError={() => setPlayError('Video gagal diputar di browser.')}
          className="w-full h-full bg-black"
        >
          {subtitles.map((sub, i) => (
            <track
              key={`${sub.url}-${i}`}
              kind="subtitles"
              src={sub.url}
              srcLang={sub.lang || 'id'}
              label={sub.label || `Subtitle ${i + 1}`}
              default={i === 0}
            />
          ))}
        </video>

        {playError && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <AlertTriangle className="w-8 h-8 text-amber-400" />
            <p className="text-sm text-zinc-200 max-w-md">{playError}</p>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-xs font-semibold text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Buka Link Stream Langsung
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <iframe
      key={url}
      src={url}
      title={title}
      className="w-full h-full border-0"
      allowFullScreen
      allow="autoplay; fullscreen; picture-in-picture"
    />
  );
}
