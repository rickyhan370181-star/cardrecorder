import { useEffect, useState } from 'react';
import { Image as ImageIcon, Maximize2, X } from 'lucide-react';
import { resolvePhotoUrl } from '../lib/photoStore';

interface PhotoFrameProps {
  photoRef: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  onClick?: (resolvedUrl: string) => void;
  showZoomHint?: boolean;
}

export function PhotoFrame({
  photoRef,
  alt,
  className = 'w-full h-36',
  fallbackLabel = '照片仅保存在原上传设备',
  onClick,
  showZoomHint = false,
}: PhotoFrameProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(photoRef));
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    let active = true;
    setErrored(false);
    if (!photoRef) {
      setUrl(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    resolvePhotoUrl(photoRef)
      .then((resolved) => {
        if (!active) return;
        setUrl(resolved);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setUrl(null);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [photoRef]);

  if (loading) {
    return (
      <div
        className={`${className} bg-slate-100 animate-pulse rounded-lg border border-slate-200 flex items-center justify-center`}
      >
        <ImageIcon className="w-5 h-5 text-slate-300" />
      </div>
    );
  }

  if (!url || errored) {
    return (
      <div
        className={`${className} bg-slate-100 rounded-lg border border-slate-200 flex flex-col items-center justify-center p-3 text-center text-slate-400`}
      >
        <ImageIcon className="w-5 h-5 mb-1.5 text-slate-400" />
        <span className="text-xs leading-snug text-slate-500">{fallbackLabel}</span>
      </div>
    );
  }

  const interactive = Boolean(onClick);

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 group ${className} ${
        interactive ? 'cursor-pointer' : ''
      }`}
      onClick={interactive ? () => onClick?.(url) : undefined}
    >
      <img
        src={url}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setErrored(true)}
        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
      />
      {showZoomHint && interactive && (
        <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/25 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900/85 text-white text-xs font-medium">
            <Maximize2 className="w-3.5 h-3.5" />
            查看大图
          </span>
        </div>
      )}
    </div>
  );
}

interface PhotoLightboxProps {
  src: string | null;
  caption?: string;
  onClose: () => void;
}

export function PhotoLightbox({ src, caption, onClose }: PhotoLightboxProps) {
  useEffect(() => {
    if (!src) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="照片大图预览"
    >
      <div
        className="relative max-w-4xl w-full flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between mb-3 text-white">
          <p className="text-sm font-medium truncate pr-4">{caption || '照片预览'}</p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            关闭
          </button>
        </div>
        <img
          src={src}
          alt={caption || '高清照片'}
          referrerPolicy="no-referrer"
          className="max-h-[80vh] w-auto max-w-full rounded-lg border border-white/15 object-contain bg-slate-900"
        />
      </div>
    </div>
  );
}
