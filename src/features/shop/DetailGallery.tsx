import { useRef, useState } from "react";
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
  const [current, setCurrent] = useState(0);
  const [viewer, setViewer] = useState<{
    index: number;
    src: string;
    alt: string;
  }>();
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
                  onClick={() => shown && setViewer({ index, ...shown })}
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
      {viewer && (
        <ImageViewer
          initial={viewer}
          slides={slides.map(({ requested, label }, index) =>
            index === viewer.index
              ? viewer
              : {
                  src: requested.image,
                  alt: variant.color + " " + p.name + " · " + label,
                },
          )}
          close={() => setViewer(undefined)}
        />
      )}
    </section>
  );
}

type ImageInfo = { src: string; alt: string };
function ImageViewer({
  initial,
  slides,
  close,
}: {
  initial: ImageInfo & { index: number };
  slides: ImageInfo[];
  close: () => void;
}) {
  const [index, show] = useState(initial.index);
  const [large, zoom] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const start = useRef({ x: 0, y: 0 });
  function shift(delta: number) {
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
  const image = slides[index];
  return (
    <dialog
      aria-label="Image viewer"
      className="detail-viewer"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") shift(-1);
        if (e.key === "ArrowRight") shift(1);
      }}
    >
      <div className="viewer-controls">
        <span aria-live="polite">
          {index + 1} / {slides.length}
        </span>
        <button
          aria-label={large ? "Zoom out" : "Zoom in"}
          onClick={() => magnify()}
        >
          {large ? <Minus /> : <Plus />}
        </button>
        <button aria-label="Close ×" onClick={close}>
          <X />
        </button>
      </div>
      <div
        className="viewer-canvas"
        ref={stage}
        data-large={large}
        onTouchStart={(e) => {
          start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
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
        <ProductPhotos
          name=""
          requested={{ image: image.src, color: image.alt }}
          photos={slides.map((slide) => ({
            image: slide.src,
            color: slide.alt,
          }))}
        >
          {(frame, retry) => (
            <>
              <button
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
            </>
          )}
        </ProductPhotos>
      </div>
      {slides.length > 1 && (
        <>
          <button
            className="viewer-prev"
            aria-label="Previous photo"
            onClick={() => shift(-1)}
          >
            <ArrowLeft />
          </button>
          <button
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
