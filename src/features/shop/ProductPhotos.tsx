import { useState, type ReactNode } from "react";
import { create } from "zustand";

type Photo = { color: string; image: string };
type DisplayedPhoto = { src: string; alt: string };
type Attempt = { version: number; status?: "ready" | "failed" };

// Only publish URLs that have actually decoded. Keep the cache local to
// this page visit so a later visit tries the original catalog URL again.
const useRecovered = create<Record<string, number>>(() => ({}));
const photoSource = (image: string, version?: number) =>
  version ? image.split("?retry=")[0] + "?retry=" + version : image;

export function ProductPhotos({
  name,
  photos,
  requested,
  lazy = false,
  keepPrevious = true,
  onRetry,
  children,
}: {
  name: string;
  photos: Photo[];
  requested: Photo;
  lazy?: boolean;
  keepPrevious?: boolean;
  onRetry?: () => void;
  children: (
    frame: ReactNode,
    retry: ReactNode,
    shown: DisplayedPhoto | undefined,
  ) => ReactNode;
}) {
  const [attempts, setAttempts] = useState<Record<string, Attempt>>({});
  const [lastShown, setLastShown] = useState<string>();
  const recovered = useRecovered();
  // A retry in Quick View can also repair the card behind it. Never swap
  // a decoded layer that is already visible or interrupt a local retry.
  function attempt(image: string): Attempt {
    const local = attempts[image];
    const version = recovered[image] ?? 0;
    if (!local || (local.status === "failed" && version > local.version))
      return { version };
    return local;
  }
  const status = attempt(requested.image).status;
  const shown =
    status === "ready" ? requested.image : keepPrevious ? lastShown : undefined;
  if (shown !== lastShown) setLastShown(shown);

  function source(image: string) {
    return photoSource(image, attempt(image).version);
  }

  function mark(image: string, version: number, status: Attempt["status"]) {
    if (
      version &&
      status === "ready" &&
      (useRecovered.getState()[image] ?? 0) < version
    )
      useRecovered.setState({ [image]: version });
    setAttempts((previous) =>
      (previous[image]?.version ?? 0) <= version
        ? { ...previous, [image]: { version, status } }
        : previous,
    );
  }

  const uniquePhotos = [
    ...new Map(photos.map((photo) => [photo.image, photo])).values(),
  ];
  const shownColor =
    shown === requested.image
      ? requested.color
      : uniquePhotos.find((photo) => photo.image === shown)?.color;
  const visible =
    shown && shownColor !== undefined
      ? {
          src: source(shown),
          alt: [shownColor, name].filter(Boolean).join(" "),
        }
      : undefined;
  const frame = (
    <span className="product-photo">
      {uniquePhotos.map(({ image }, index) => {
        const active = image === shown;
        const version = attempt(image).version;
        return (
          <img
            key={image + ":" + version}
            className="product-photo-layer"
            aria-hidden={!active}
            src={source(image)}
            width={480}
            height={600}
            alt={active ? visible?.alt : ""}
            loading={
              lazy && (index === 0 || image !== requested.image)
                ? "lazy"
                : undefined
            }
            decoding="async"
            onLoad={(event) => {
              void event.currentTarget.decode().then(
                () => mark(image, version, "ready"),
                () => mark(image, version, "failed"),
              );
            }}
            onError={() => mark(image, version, "failed")}
          />
        );
      })}
      {status === "failed" && (
        <span className="product-photo-status" role="status">
          {requested.color} photo unavailable
        </span>
      )}
      {!status && (!lazy || visible) && (
        <span className="product-photo-status" role="status">
          Loading {requested.color} photo…
        </span>
      )}
    </span>
  );
  const retry = status === "failed" && (
    <button
      className="under photo-retry"
      type="button"
      onClick={() => {
        onRetry?.();
        const version = Date.now();
        setAttempts((previous) => ({
          ...previous,
          [requested.image]: { version },
        }));
      }}
    >
      Retry {requested.color} photo
    </button>
  );
  return children(frame, retry, visible);
}

export function ProductThumbnail({
  src,
  color,
  width = 58,
  alt = "",
}: {
  src: string;
  color: string;
  width?: number;
  alt?: string;
}) {
  const url = photoSource(
    src,
    useRecovered((versions) => versions[src]),
  );
  const [failed, setFailed] = useState<string>();
  return failed === url ? (
    <span className="photo-thumbnail-fallback">{alt || color}</span>
  ) : (
    <img
      key={url}
      width={width}
      src={url}
      alt={alt}
      onError={() => setFailed(url)}
    />
  );
}
