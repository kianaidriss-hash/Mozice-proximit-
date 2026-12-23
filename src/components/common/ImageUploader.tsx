import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { uploadImage } from '@/services/api';
import { cn } from '@/lib/utils';

interface ImageUploaderProps {
  userId: string;
  images: string[];
  onChange: (images: string[]) => void;
  max?: number;
  className?: string;
}

export function ImageUploader({ userId, images, onChange, max = 8, className }: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = max - images.length;
    if (remaining <= 0) {
      toast.error(`Maximum ${max} photos par annonce.`);
      return;
    }
    setBusy(true);
    const uploaded: string[] = [];
    try {
      for (const file of Array.from(files).slice(0, remaining)) {
        const url = await uploadImage(file, userId);
        uploaded.push(url);
      }
      onChange([...images, ...uploaded]);
      toast.success(`${uploaded.length} photo(s) ajoutée(s).`);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className={cn('space-y-3', className)}>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {images.map((url, index) => (
          <div key={`${url}-${index}`} className="group relative aspect-[4/3] overflow-hidden rounded-md border border-border bg-muted">
            <img src={url} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Supprimer la photo"
              onClick={() => onChange(images.filter((_, i) => i !== index))}
              className="absolute right-1 top-1 h-7 w-7 rounded-full bg-card/90 text-destructive hover:bg-card"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
            {index === 0 && (
              <span className="absolute bottom-1 left-1 rounded bg-card/90 px-1.5 py-0.5 text-[10px] font-medium">
                Principale
              </span>
            )}
          </div>
        ))}
        {images.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-muted/50 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            <span>{busy ? 'Envoi…' : 'Ajouter'}</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(event) => void handleFiles(event.target.files)}
      />
      <p className="text-[11px] text-muted-foreground">
        JPG, PNG ou WEBP · 1 Mo maximum par image · {images.length}/{max} photos
      </p>
    </div>
  );
}
