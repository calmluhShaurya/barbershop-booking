"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

export type GalleryItem = { id: number; url: string; description: string; category: string; width: number; height: number; isPlaceholder: boolean };

export function Gallery({ items }: { items: GalleryItem[] }) {
  const [active, setActive] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setActive(null);
    opener.current?.focus();
  }, []);
  const step = useCallback((d: number) => setActive((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (active === null) return;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [active, close, step]);

  const cur = active !== null ? items[active] : null;

  return (
    <>
      {/* Editorial layout: staggered columns with differing aspect ratios */}
      <div className="columns-2 gap-3 md:columns-3 md:gap-5">
        {items.map((it, i) => (
          <button
            key={it.id}
            type="button"
            onClick={(e) => { opener.current = e.currentTarget; setActive(i); }}
            className="group relative mb-3 block w-full overflow-hidden bg-line md:mb-5"
            style={{ aspectRatio: `${it.width} / ${it.height}` }}
            aria-label={`Enlarge: ${it.description || it.category}`}
          >
            <Image
              src={it.url}
              alt={it.description || it.category}
              fill
              sizes="(min-width: 768px) 33vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              unoptimized={it.url.startsWith("/uploads/")}
            />
            <span className="absolute inset-x-0 bottom-0 bg-ink/70 px-3 py-2 text-left text-xs text-cream opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              {it.category}{it.description ? ` · ${it.description}` : ""}
            </span>
          </button>
        ))}
      </div>

      {cur && (
        <div role="dialog" aria-modal="true" aria-label="Image viewer" className="on-dark fixed inset-0 z-50 flex flex-col bg-ink/95 text-cream" onClick={close}>
          <div className="flex items-center justify-between px-5 py-4" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-cream/70">{cur.category}{cur.description ? ` · ${cur.description}` : ""}</p>
            <button ref={closeRef} type="button" onClick={close} className="h-10 px-3 text-sm underline underline-offset-4">Close</button>
          </div>
          <div className="relative flex-1" onClick={(e) => e.stopPropagation()}>
            <Image src={cur.url} alt={cur.description || cur.category} fill sizes="100vw" className="object-contain px-4 md:px-16" unoptimized={cur.url.startsWith("/uploads/")} priority />
            {items.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} aria-label="Previous image" className="absolute left-0 top-1/2 h-12 w-12 -translate-y-1/2 text-2xl md:left-3">‹</button>
                <button type="button" onClick={() => step(1)} aria-label="Next image" className="absolute right-0 top-1/2 h-12 w-12 -translate-y-1/2 text-2xl md:right-3">›</button>
              </>
            )}
          </div>
          {cur.isPlaceholder && <p className="px-5 py-3 text-center text-xs text-cream/50">Placeholder image, not the shop&apos;s work.</p>}
        </div>
      )}
    </>
  );
}
