import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface ViewerImage {
  url: string;
  alt?: string;
}

interface ImageViewerModalProps {
  images: ViewerImage[];
  index: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIndexChange?: (index: number) => void;
}

/**
 * Visionneuse plein écran : navigation au glissement (tactile),
 * aux flèches clavier et aux boutons précédent/suivant.
 */
export function ImageViewerModal({ images, index, open, onOpenChange, onIndexChange }: ImageViewerModalProps) {
  const [current, setCurrent] = useState(index);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (open) setCurrent(index);
  }, [open, index]);

  const goTo = useCallback(
    (next: number) => {
      if (images.length === 0) return;
      const bounded = (next + images.length) % images.length;
      setCurrent(bounded);
      onIndexChange?.(bounded);
    },
    [images.length, onIndexChange],
  );

  const next = useCallback(() => goTo(current + 1), [current, goTo]);
  const prev = useCallback(() => goTo(current - 1), [current, goTo]);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') next();
      if (event.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, next, prev]);

  const handleTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (!touchStart.current) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - touchStart.current.x;
    const deltaY = touch.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(deltaX) < 45 || Math.abs(deltaX) < Math.abs(deltaY)) return;
    if (deltaX < 0) next();
    else prev();
  };

  const active = images[current];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[100dvh] w-screen max-w-none flex-col items-center justify-center gap-0 border-0 bg-black/95 p-0 sm:rounded-none [&>button]:right-3 [&>button]:top-3 [&>button]:z-20 [&>button]:rounded-full [&>button]:bg-white/15 [&>button]:p-2 [&>button]:text-white [&>button]:opacity-100 [&>button]:hover:bg-white/25 [&>button>svg]:h-5 [&>button>svg]:w-5"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <DialogTitle className="sr-only">Galerie photo en plein écran</DialogTitle>

        {active ? (
          <div className="relative flex h-full w-full items-center justify-center px-2 py-14 md:px-16">
            <img
              src={active.url}
              alt={active.alt ?? `Photo ${current + 1} sur ${images.length}`}
              className="max-h-full max-w-full select-none object-contain"
              draggable={false}
            />

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prev}
                  aria-label="Image précédente"
                  className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 md:flex"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Image suivante"
                  className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 md:flex"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}

            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
                {current + 1} / {images.length}
              </span>
              <span className="hidden text-xs text-white/60 md:inline">Glissez ou utilisez les flèches</span>
            </div>

            {images.length > 1 && (
              <div className="absolute bottom-14 left-1/2 flex max-w-[90vw] -translate-x-1/2 gap-1.5 overflow-x-auto pb-1">
                {images.map((image, thumbIndex) => (
                  <button
                    key={`${image.url}-${thumbIndex}`}
                    type="button"
                    onClick={() => goTo(thumbIndex)}
                    aria-label={`Afficher la photo ${thumbIndex + 1}`}
                    className={cn(
                      'h-10 w-14 shrink-0 overflow-hidden rounded-md border-2 transition',
                      thumbIndex === current ? 'border-white' : 'border-white/20 opacity-60 hover:opacity-100',
                    )}
                  >
                    <img src={image.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-white/70">Aucune image disponible.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default ImageViewerModal;
