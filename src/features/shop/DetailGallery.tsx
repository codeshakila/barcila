import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Expand, Minus, Plus, X } from "lucide-react";
import { ProductPhotos, ProductThumbnail } from "./ProductPhotos";
import type { Product, Variant } from "./model";

const angles = [
  ["front", "On model"],
  ["studio", "Product"],
  ["back", "Back"],
  ["detail", "Fabric & stitching"],
] as const;

export function DetailGallery({
  p,
  variant,
}: {
  p: Product;
  variant: Variant;
}) {
  const track = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [current, setCurrent] = useState(0);
  const [viewer, setViewer] = useState<number>();
  const variants = [
    ...new Map(p.variants.map((item) => [item.image, item])).values(),
  ];
  const slides = angles
    .filter(([angle]) => angle === "studio" || variant.views?.[angle])
    .map(([angle, label]) => {
      const photos = variants.flatMap((item) => {
        const image = angle === "studio" ? item.image : item.views?.[angle];
        return image ? [{ image, color: item.color }] : [];
      });
      const requested = photos.find((item) => item.color === variant.color)!;
      return { angle, label, photos, requested };
    });
  function move(index: number) {
    const row = track.current;
    const target = row?.children[index] as HTMLElement | undefined;
    if (row && target)
      row.scrollTo({
        left: target.offsetLeft,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  return (
    <section className="detail-media" aria-label="Product photos">
      <div
        ref={track}
        className="detail-track"
        onScroll={(e) => {
          const row = e.currentTarget;
          const step =
            row.children[1] instanceof HTMLElement
              ? row.children[1].offsetLeft
              : 0;
          if (step > 0)
            setCurrent(
              Math.min(
                slides.length - 1,
                Math.max(0, Math.round(row.scrollLeft / step)),
              ),
            );
        }}
      >
        {slides.map(({ angle, label, photos, requested }, index) => (
          <ProductPhotos
            key={angle}
            name={angle === "studio" ? p.name : p.name + " · " + label}
            photos={photos}
            requested={requested}
          >
            {(frame, retry, shown) => (
              <div className="gallery-stage">
                <button
                  type="button"
                  className={angle === "studio" ? "gallery" : "detail-angle"}
                  aria-label={
                    angle === "studio" ? "Zoom image" : "Zoom " + label
                  }
                  disabled={!shown}
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setViewer(index);
                  }}
                >
                  {frame}
                  {shown && (
                    <span className="enlarge">
                      <Expand />
                    </span>
                  )}
                </button>
                {retry}
              </div>
            )}
          </ProductPhotos>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="detail-pager">
          {slides.map(({ angle, label, requested }, i) => (
            <button
              type="button"
              key={angle}
              aria-label={"Show " + label}
              aria-pressed={i === current}
              onClick={() => move(i)}
            >
              <ProductThumbnail
                src={requested.image}
                color={label}
                width={42}
              />
            </button>
          ))}
          <span>
            {current + 1} / {slides.length}
          </span>
        </div>
      )}
      {viewer !== undefined && (
        <ImageViewer
          key={variant.color}
          initial={viewer}
          name={p.name}
          slides={slides}
          onClose={() => {
            setViewer(undefined);
            const trigger = opener.current;
            opener.current = null;
            if (trigger?.isConnected && !trigger.disabled)
              trigger.focus({ preventScroll: true });
          }}
        />
      )}
    </section>
  );
}

function ImageViewer({
  initial,
  name,
  slides,
  onClose,
}: {
  initial: number;
  name: string;
  slides: {
    angle: string;
    label: string;
    requested: { image: string; color: string };
  }[];
  onClose: () => void;
}) {
  const [index, show] = useState(initial);
  const [large, zoom] = useState(false);
  const viewer = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = viewer.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const stage = useRef<HTMLDivElement>(null);
  const zoomButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const previousButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const start = useRef({ x: 0, y: 0 });
  function shift(delta: number) {
    if (slides.length < 2) return;
    // Zoom can become disabled and Retry can disappear on the next slide.
    const active = document.activeElement;
    if (active === zoomButton.current || stage.current?.contains(active)) {
      const target = delta < 0 ? previousButton : nextButton;
      target.current?.focus({ preventScroll: true });
    }
    zoom(false);
    show((i) => (i + delta + slides.length) % slides.length);
  }
  function magnify(x = 0.5, y = 0.5) {
    zoom(!large);
    requestAnimationFrame(() => {
      const box = stage.current;
      if (box)
        box.scrollTo(
          box.scrollWidth * x - box.clientWidth / 2,
          box.scrollHeight * y - box.clientHeight / 2,
        );
    });
  }
  // The grid may still be displaying a previous color while a photo loads.
  // Only the selected variant's requested photos belong in the viewer.
  const { angle, label, requested } = slides[index];
  return (
    <dialog
      aria-label="Image viewer"
      className="detail-viewer"
      ref={viewer}
      onClose={(event) => {
        // Strict Mode can reopen the dialog before a queued close event fires.
        if (!event.currentTarget.open) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") shift(-1);
        if (e.key === "ArrowRight") shift(1);
      }}
    >
      <ProductPhotos
        name={angle === "studio" ? name : name + " · " + label}
        requested={requested}
        photos={slides.map((slide) => slide.requested)}
        keepPrevious={false}
        onRetry={() => closeButton.current?.focus({ preventScroll: true })}
      >
        {(frame, retry, shown) => (
          <>
            <div className="viewer-controls">
              <span aria-live="polite">
                {index + 1} / {slides.length}
              </span>
              <button
                ref={zoomButton}
                aria-label={large ? "Zoom out" : "Zoom in"}
                disabled={!shown}
                onClick={() => magnify()}
              >
                {large ? <Minus /> : <Plus />}
              </button>
              <button
                ref={closeButton}
                aria-label="Close ×"
                onClick={() => viewer.current?.close()}
              >
                <X />
              </button>
            </div>
            <div
              className="viewer-canvas"
              ref={stage}
              data-large={large}
              onTouchStart={(e) => {
                start.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }}
              onTouchEnd={(e) => {
                const dx = e.changedTouches[0].clientX - start.current.x;
                if (
                  !large &&
                  Math.abs(dx) > 50 &&
                  Math.abs(dx) >
                    Math.abs(e.changedTouches[0].clientY - start.current.y)
                )
                  shift(dx < 0 ? 1 : -1);
              }}
            >
              <button
                disabled={!shown}
                className={shown ? undefined : "viewer-placeholder"}
                aria-label={large ? "Reduce photo" : "Enlarge photo"}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (!e.detail) magnify();
                  else
                    magnify(
                      (e.clientX - rect.left) / rect.width,
                      (e.clientY - rect.top) / rect.height,
                    );
                }}
              >
                {frame}
              </button>
              {retry}
            </div>
          </>
        )}
      </ProductPhotos>
      {slides.length > 1 && (
        <>
          <button
            ref={previousButton}
            className="viewer-prev"
            aria-label="Previous photo"
            onClick={() => shift(-1)}
          >
            <ArrowLeft />
          </button>
          <button
            ref={nextButton}
            className="viewer-next"
            aria-label="Next photo"
            onClick={() => shift(1)}
          >
            <ArrowRight />
          </button>
        </>
      )}
    </dialog>
  );
}
