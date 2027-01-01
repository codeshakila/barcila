import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Heart,
  Plus,
  Expand,
  ShoppingBag,
  Truck,
  RotateCcw,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { DetailGallery } from "./DetailGallery";
import { SizeGuide } from "./SizeGuide";
import {
  ProductReviews,
  ReviewLink,
  useProductReviews,
} from "./ProductReviews";
import "./detail.css";
import { ApiError } from "@/services/http";
import { Drawer, IconButton } from "@/components/ui";
import {
  api,
  productUrl,
  preferredVariant,
  product,
  money,
  newestFirst,
  useCatalog,
  type Product,
  type Variant,
} from "./model";
import {
  useShop,
  add,
  quantityInBag,
  save,
  savedColor,
  update,
  type WishlistEntry,
} from "./store";
import { selectPieces, type Piece } from "./collections";
import { orderLocked, useOrderSubmission } from "./orderSubmission";
import { ProductPhotos, ProductThumbnail } from "./ProductPhotos";
export function Feedback({
  retry,
  message = "Couldn’t load this selection.",
}: {
  retry?: () => void;
  message?: string;
}) {
  return retry ? (
    <div role="alert">
      {message}{" "}
      <button className="under" onClick={retry}>
        Try again
      </button>
    </div>
  ) : (
    <div role="status" className="loading">
      Loading…
    </div>
  );
}
export function Price({ p, v }: { p: Product; v: Variant }) {
  return (
    <span>
      {money(v.price)}{" "}
      {p.price > v.price && (
        <>
          <s>{money(p.price)}</s>{" "}
          <em>−{Math.round(100 - (v.price / p.price) * 100)}%</em>
        </>
      )}
    </span>
  );
}
function Favorite({ p, color }: { p: Product; color: string }) {
  const fallbackColor = preferredVariant(p).color;
  const colors = p.variants.map((v) => v.color);
  const entry = useShop((s) => s.saved.find(({ id }) => id === p.id));
  const saved = !!entry && savedColor(entry, colors, fallbackColor) === color;
  return (
    <IconButton
      label={(saved ? "Remove from wishlist " : "Save ") + p.name}
      aria-pressed={saved}
      onClick={() => save(p.id, color, colors, fallbackColor)}
    >
      <Heart fill={saved ? "currentColor" : "none"} />
    </IconButton>
  );
}
export const unique = (values: string[]) => [...new Set(values)];
export function Quantity({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="quantity">
      <button
        aria-label="Decrease quantity"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      {value}
      <button
        aria-label="Increase quantity"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
const swatches: Record<string, string> = {
  Espresso: "#482e24",
  Ivory: "#eee6d6",
  Black: "#242220",
  Camel: "#b78d61",
  Burgundy: "#702838",
  Grey: "#828080",
  Navy: "#26334b",
  Beige: "#d2bfa4",
  White: "#fff",
  Oxblood: "#511f1c",
};

function Card({ p, quick }: { p: Product; quick: (color: string) => void }) {
  const [picked, pick] = useState<string>();
  const [preview, show] = useState<string>();
  const preferred = preferredVariant(p);
  const selectedColor = picked ?? preferred.color;
  const shown = preview ?? selectedColor;
  const byColor = new Map([[preferred.color, preferred]]);
  for (const v of p.variants) {
    if (!byColor.has(v.color)) byColor.set(v.color, v);
  }
  const photos = [...byColor.values()];
  const variant = byColor.get(shown) ?? preferred;
  const available = p.variants.some(
    (v) => v.color === variant.color && v.stock > 0,
  );
  return (
    <article
      className="card"
      onPointerLeave={() => show(undefined)}
      onBlur={(event) => {
        // Moving focus to the link or Quick view must keep the visible color.
        if (!event.currentTarget.contains(event.relatedTarget)) show(undefined);
      }}
    >
      <ProductPhotos name={p.name} photos={photos} requested={variant} lazy>
        {(frame, retry) => (
          <>
            <Link to={productUrl(p.id, variant.color)}>
              {frame}
              <strong>{p.name}</strong>
              <Price p={p} v={variant} />
              <small>
                {variant.color}
                {available ? "" : " · Sold out"}
              </small>
            </Link>
            {retry}
          </>
        )}
      </ProductPhotos>
      <Favorite p={p} color={variant.color} />
      <div className="swatches" role="group" aria-label={p.name + " colors"}>
        {photos.map(({ color }) => (
          <button
            key={color}
            type="button"
            aria-label={p.name + " in " + color}
            aria-pressed={selectedColor === color}
            data-visible={variant.color === color}
            title={color}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") show(color);
            }}
            onFocus={() => show(color)}
            onClick={() => {
              pick(color);
              show(undefined);
            }}
          >
            <span style={{ backgroundColor: swatches[color] }} />
          </button>
        ))}
      </div>
      <IconButton
        label={"Quick view " + p.name}
        onClick={() => quick(variant.color)}
      >
        <Plus />
      </IconButton>
    </article>
  );
}

export function Grid({
  items,
  dense = false,
  wishlist,
}: {
  items: Product[];
  dense?: boolean;
  wishlist?: WishlistEntry[];
}) {
  const [quick, set] = useState<{
    product: Product;
    color: string;
    entry?: WishlistEntry;
  }>();
  return (
    <>
      <div className={"products " + (dense ? "dense" : "")}>
        {items.map((p) => (
          <Card
            p={p}
            key={p.id + ":" + preferredVariant(p).color}
            quick={(color) =>
              set({
                product: p,
                color,
                entry: wishlist?.find(({ id }) => id === p.id),
              })
            }
          />
        ))}
      </div>
      {quick && (
        <Drawer title={quick.product.name} close={() => set(undefined)}>
          <Purchase
            p={quick.product}
            color={quick.color}
            onColorChange={(color) => set({ ...quick, color })}
            compact
            wishlistEntry={quick.entry}
            done={() => set(undefined)}
          />
        </Drawer>
      )}
    </>
  );
}
export function Shelf({
  title,
  products,
  ids,
  sort,
  pieces,
}: {
  title: string;
  products: Product[];
  ids?: string[];
  sort?: string;
  pieces?: Piece[];
}) {
  const items = pieces
    ? selectPieces(products, pieces)
    : ids
      ? products
          .filter((p) => ids.includes(p.id))
          .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
      : sort === "new"
        ? newestFirst(products)
            .filter((p) => p.variants.some((v) => v.stock))
            .slice(0, 4)
        : products
            .slice()
            .sort((a, b) => b.sales - a.sales)
            .slice(0, 4);
  return items.length ? (
    <section className="shelf">
      <div className="spread">
        <h2>{title}</h2>
        {sort && (
          <Link className="link" to={"/shop?sort=" + sort + "&stock=yes"}>
            View all <ArrowRight />
          </Link>
        )}
      </div>
      <Grid items={items} />
    </section>
  ) : null;
}
function RelatedProducts({ ids }: { ids: string[] }) {
  const catalog = useCatalog();
  if (!ids.length) return null;
  if (!catalog.data)
    return (
      <Feedback retry={catalog.isError ? () => catalog.refetch() : undefined} />
    );
  return <Shelf title="You may also like" ids={ids} products={catalog.data} />;
}
function Purchase({
  p,
  color,
  onColorChange,
  reviews,
  compact,
  done,
  wishlistEntry,
}: {
  p: Product;
  color: string;
  onColorChange: (color: string) => void;
  compact?: boolean;
  reviews?: ReturnType<typeof useProductReviews>;
  done?: () => void;
  wishlistEntry?: WishlistEntry;
}) {
  const locked = useOrderSubmission(orderLocked);
  const preferred = preferredVariant(p);
  const colors = unique([preferred.color, ...p.variants.map((v) => v.color)]);
  const choices = p.variants.filter((v) => v.color === color);
  const initialSelection = { color, size: "", qty: 1, error: "" };
  const [selection, setSelection] = useState(initialSelection);
  const [zoom, setZoom] = useState(false);
  const start = useRef(0);

  // The URL and search results can change the color without a swatch click.
  if (selection.color !== color) {
    setSelection(initialSelection);
  }

  const selected = choices.find(
    (v) => v.stock > 0 && (choices.length === 1 || v.size === selection.size),
  );
  const v = selected ?? (color === preferred.color ? preferred : choices[0]);
  const inBag = useShop((state) =>
    selected ? quantityInBag(state.bag, selected.sku) : 0,
  );
  const remaining = selected ? Math.max(0, selected.stock - inBag) : 0;
  const maxQuantity = selected ? remaining : 1;
  const qty = Math.min(selection.qty, maxQuantity);
  const available = choices.some((v) => v.stock > 0);
  const choose = (size: string) => setSelection({ ...initialSelection, size });
  return (
    <div className={compact ? "quick" : "detail"}>
      {!compact ? (
        <DetailGallery p={p} variant={v} />
      ) : (
        <div>
          <ProductPhotos name={p.name} photos={p.variants} requested={v}>
            {(frame, retry, shown) => (
              <div className="gallery-stage">
                <button
                  className="gallery"
                  aria-label="Zoom image"
                  disabled={!shown}
                  onClick={() => setZoom(true)}
                  onTouchStart={(e) => (start.current = e.touches[0].clientX)}
                  onTouchEnd={(e) => {
                    const dx = e.changedTouches[0].clientX - start.current;
                    if (Math.abs(dx) > 45) {
                      const next = colors.indexOf(color) + (dx < 0 ? 1 : -1);
                      const nextColor =
                        colors[(next + colors.length) % colors.length];
                      if (nextColor !== color) onColorChange(nextColor);
                    }
                  }}
                >
                  {frame}
                  {shown && <Expand />}
                </button>
                {retry}
                {zoom && shown && (
                  <dialog
                    className="zoom"
                    ref={(el) => {
                      if (el && !el.open) el.showModal();
                    }}
                    aria-label="Image viewer"
                    onCancel={() => setZoom(false)}
                  >
                    <button onClick={() => setZoom(false)}>Close ×</button>
                    <img
                      src={shown.src}
                      alt={shown.alt}
                      width={480}
                      height={600}
                    />
                  </dialog>
                )}
              </div>
            )}
          </ProductPhotos>
        </div>
      )}
      <div className="purchase">
        {!compact && (
          <div className="detail-title">
            <h1>{p.name}</h1>
            <Favorite p={p} color={color} />
          </div>
        )}
        <div className="spread detail-price">
          <Price p={p} v={v} />
          {compact ? (
            <Favorite p={p} color={color} />
          ) : (
            reviews && <ReviewLink reviews={reviews} />
          )}
        </div>
        <p>{p.description}</p>
        <h3>Color · {color}</h3>
        <div className="choices detail-colors">
          {colors.map((c) => {
            const thumbnail =
              c === preferred.color
                ? preferred
                : (p.variants.find((variant) => variant.color === c) ??
                  preferred);
            return (
              <button
                key={c}
                aria-label={c}
                aria-pressed={c === color}
                onClick={() => {
                  if (c !== color) onColorChange(c);
                }}
              >
                <ProductThumbnail
                  key={thumbnail.image}
                  src={thumbnail.image}
                  color={c}
                />
              </button>
            );
          })}
        </div>
        <div className="spread size-heading">
          <h3>Size</h3>
          {choices.length > 1 && (
            <SizeGuide
              p={p}
              choices={choices}
              selected={selected}
              choose={choose}
            />
          )}
        </div>
        <div className="choices detail-sizes">
          {choices.map((x) => (
            <button
              key={x.sku}
              disabled={!x.stock}
              aria-pressed={selected === x}
              onClick={() => choose(x.size)}
            >
              {x.size}
            </button>
          ))}
        </div>
        <div className="spread detail-stock">
          <Quantity
            value={qty}
            max={maxQuantity}
            onChange={(qty) => setSelection({ ...selection, qty, error: "" })}
          />
          <span role="status">
            {selected
              ? remaining > 0
                ? remaining + " available to add"
                : "All available units are already in your bag."
              : available
                ? "Choose a size"
                : "Sold out"}
          </span>
        </div>
        {selection.error && <p role="alert">{selection.error}</p>}
        <button
          className="primary buy"
          aria-busy={locked}
          disabled={locked || remaining === 0}
          onClick={async () => {
            if (
              !selected ||
              qty === 0 ||
              orderLocked(useOrderSubmission.getState())
            )
              return;
            if (!(await add(selected, qty, wishlistEntry)))
              return setSelection({
                ...selection,
                error: "This quantity exceeds stock including your bag.",
              });
            setSelection({ ...selection, qty: 1, error: "" });
            done?.();
            window.dispatchEvent(new Event("open-bag"));
          }}
        >
          {!compact && <ShoppingBag aria-hidden="true" />}
          {locked
            ? "Order in progress"
            : wishlistEntry
              ? "Move to bag"
              : "Add to bag"}
        </button>
        {locked && (
          <Link className="under" to="/checkout">
            View order status
          </Link>
        )}
        {compact ? (
          <Link className="under" to={productUrl(p.id, color)}>
            Full details
          </Link>
        ) : (
          <>
            <div className="delivery-note">
              <Truck />{" "}
              {v.price > 15000
                ? "Complimentary standard shipping"
                : "Free shipping on orders over $150"}
            </div>
            <details>
              <summary>
                Materials & care <Plus />
              </summary>
              <p>
                {p.material} · {p.care}
              </p>
              <small>SKU {v.sku}</small>
            </details>
            <details>
              <summary>
                Delivery & returns <Plus />
              </summary>
              <p>Standard delivery in 3–5 business days. Free over $150.</p>
              <div className="delivery-note">
                <RotateCcw />
                Return unworn items within 30 days.
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
function ProductDetail({
  p,
  color,
  onColorChange,
}: {
  p: Product;
  color: string;
  onColorChange: (next: string) => void;
}) {
  const reviews = useProductReviews(p);
  return (
    <>
      <Purchase
        p={p}
        color={color}
        onColorChange={onColorChange}
        reviews={reviews}
      />
      <ProductReviews p={p} reviews={reviews} />
    </>
  );
}
export function Details() {
  const { id } = useParams(),
    [params, setParams] = useSearchParams();
  const q = useQuery({
    queryKey: ["product", id],
    queryFn: ({ signal }) => api("/products/" + id, product, undefined, signal),
    retry: false,
  });
  const p = q.data;
  useEffect(() => {
    if (p)
      update((s) => ({
        recent: [p.id, ...s.recent.filter((x) => x !== p.id)].slice(0, 4),
      }));
  }, [p]);
  if (q.error instanceof ApiError && q.error.status === 404)
    return (
      <p>
        Product unavailable.{" "}
        <Link className="under" to="/shop">
          Browse the collection
        </Link>
      </p>
    );
  if (!p) return <Feedback retry={q.isError ? () => q.refetch() : undefined} />;
  const url = location.origin + "/products/" + p.id;
  const requested = params.get("color");
  const color =
    p.variants.find((v) => v.color === requested)?.color ?? p.variants[0].color;
  return (
    <>
      <title>{p.name + " | BARCILA"}</title>
      <script type="application/ld+json">
        {JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name: p.name,
          description: p.description,
          image: location.origin + p.variants[0].image,
          offers: p.variants.map((v) => ({
            "@type": "Offer",
            price: v.price / 100,
            priceCurrency: "USD",
            url,
            availability:
              "https://schema.org/" + (v.stock ? "InStock" : "OutOfStock"),
          })),
        })}
      </script>
      <script type="application/ld+json">
        {JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { name: "Shop", item: location.origin + "/shop" },
            {
              name: p.category,
              item: location.origin + "/shop?category=" + p.category,
            },
            { name: p.name, item: url },
          ].map((entry, i) => ({
            "@type": "ListItem",
            position: i + 1,
            ...entry,
          })),
        })}
      </script>
      <div className="crumb" aria-label="Breadcrumb" role="navigation">
        <Link to="/shop">Shop</Link>
        <ChevronRight />
        <Link to={"/shop?category=" + p.category}>{p.category}</Link>
        <ChevronRight />
        <span>{p.name}</span>
      </div>
      <ProductDetail
        key={p.id}
        p={p}
        color={color}
        onColorChange={(nextColor) => {
          const next = new URLSearchParams(params);
          next.set("color", nextColor);
          setParams(next, { replace: true, preventScrollReset: true });
        }}
      />
      <RelatedProducts ids={p.related} />
    </>
  );
}
