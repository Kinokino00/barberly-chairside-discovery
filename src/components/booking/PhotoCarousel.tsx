import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { photoUrl } from "@/lib/photos";

interface Photo {
  id: string;
  storage_path: string;
  caption: string | null;
}

const arrowClass =
  "absolute top-1/2 -translate-y-1/2 rounded-full bg-card/90 p-2 shadow-card hover:bg-card";

export function PhotoCarousel({ photos, name }: { photos: Photo[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const current = photos[index] ?? photos[0];

  if (!current) {
    return (
      <div className="grid h-60 place-items-center rounded-3xl bg-secondary text-muted-foreground">
        還沒有作品照
      </div>
    );
  }

  const step = (offset: number) => setIndex((index + offset + photos.length) % photos.length);
  const alt = current.caption ?? `${name} 的作品照`;

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl bg-secondary">
        <button
          type="button"
          onClick={() => setIsZoomed(true)}
          aria-label="放大照片"
          className="block w-full cursor-zoom-in"
        >
          <img
            src={photoUrl(current.storage_path)}
            alt={alt}
            className="h-[60vh] max-h-[560px] w-full object-contain"
          />
        </button>
        {photos.length > 1 && (
          <>
            <button
              type="button"
              aria-label="上一張"
              onClick={() => step(-1)}
              className={`left-3 ${arrowClass}`}
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              aria-label="下一張"
              onClick={() => step(1)}
              className={`right-3 ${arrowClass}`}
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto">
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            type="button"
            aria-label={`第 ${i + 1} 張`}
            aria-pressed={photo.id === current.id}
            onClick={() => setIndex(i)}
            className={`size-16 shrink-0 overflow-hidden rounded-xl border-2 ${photo.id === current.id ? "border-primary" : "border-transparent"}`}
          >
            <img src={photoUrl(photo.storage_path)} alt="" className="size-full object-cover" />
          </button>
        ))}
      </div>
      <Dialog open={isZoomed} onOpenChange={setIsZoomed}>
        <DialogContent className="max-w-4xl" aria-describedby={undefined}>
          <DialogTitle className="sr-only">{alt}</DialogTitle>
          <img
            src={photoUrl(current.storage_path)}
            alt={alt}
            className="max-h-[80vh] w-full object-contain"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
