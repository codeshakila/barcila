import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams, useLocation } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Heart, Plus, Expand } from "lucide-react";
import { ApiError } from "@/services/http";
import { Drawer, IconButton } from "@/components/ui";
import {
  api,
  product,
  money,
  useCatalog,
  type Product,
  type Variant,
} from "./model";
import { useShop, add, save, update } from "./store";
export function Feedback({ retry }: { retry?: () => void }) {
  return retry ? (
    <div role="alert">
      Couldn’t load this selection.{" "}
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
function Favorite({ p }: { p: Product }) {
  const saved = useShop((s) => s.saved.includes(p.id));
  return (
    <IconButton
      label={(saved ? "Remove from wishlist " : "Save ") + p.name}
      aria-pressed={saved}
      onClick={() => save(p.id)}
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
function Card({
  p,
  color,
  quick,
}: {
  p: Product;
  color?: string;
  quick: () => void;
}) {
  const v = p.variants.find((v) => v.color === color) || p.variants[0],
    alt = p.variants.find((x) => x.color !== v.color);
  return (
    <article className="card">
      <Link to={"/products/" + p.id + "?color=" + v.color}>
        <div>
          <img
            src={v.image}
            width="480"
            height="600"
            alt={v.color + " " + p.name}
            loading="lazy"
          />
          {alt && <img src={alt.image} loading="lazy" alt="" />}
        </div>
        <strong>{p.name}</strong>
        <Price p={p} v={v} />
        <small>
          {p.variants.some((x) => x.stock)
            ? v.color +
              " / " +
              unique(p.variants.map((x) => x.color)).length +
              " colors"
            : "Sold out"}
        </small>
      </Link>
      <Favorite p={p} />
      <IconButton label={"Quick view " + p.name} onClick={quick}>
        <Plus />
      </IconButton>
    </article>
  );
}
export function Grid({
  items,
  color,
  dense = false,
}: {
  items: Product[];
  color?: string;
  dense?: boolean;
}) {
  const [quick, set] = useState<Product>();
  return (
    <>
      <div className={"products " + (dense ? "dense" : "")}>
        {items.map((p) => (
          <Card p={p} key={p.id} color={color} quick={() => set(p)} />
        ))}
      </div>
      {quick && (
        <Drawer title={quick.name} close={() => set(undefined)}>
          <Purchase
            p={quick}
            initial={color}
            compact
            done={() => set(undefined)}
          />
        </Drawer>
      )}
    </>
  );
}
export function Shelf({
  title,
  ids,
  sort,
}: {
  title: string;
  ids?: string[];
  sort?: string;
}) {
  const q = useCatalog();
  if (ids && !ids.length) return null;
  if (!q.data)
    return <Feedback retry={q.isError ? () => q.refetch() : undefined} />;
  const list = q.data;
  const items = ids
    ? list
        .filter((p) => ids.includes(p.id))
        .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
    : sort === "new"
      ? list
          .slice()
          .reverse()
          .filter((p) => p.variants.some((v) => v.stock))
          .slice(0, 4)
      : list
          .slice()
          .sort((a, b) => b.sales - a.sales)
          .slice(0, 4);
  return items.length ? (
    <section className="shelf">
      <div className="spread">
        <h2>{title}</h2>
        {sort && (
          <Link className="under" to={"/shop?sort=" + sort}>
            View all
          </Link>
        )}
      </div>
      <Grid items={items} />
    </section>
  ) : null;
}
export function Recent() {
  const recent = useShop((s) => s.recent);
  return <Shelf title="Recently viewed" ids={recent} />;
}
function Purchase({
  p,
  initial,
  compact,
  done,
}: {
  p: Product;
  initial?: string;
  compact?: boolean;
  done?: () => void;
}) {
  const moving = useLocation().pathname === "/wishlist";
  const colors = unique(p.variants.map((v) => v.color));
  const [color, setColor] = useState(
    initial && colors.includes(initial) ? initial : colors[0],
  );
  const choices = p.variants.filter((v) => v.color === color);
  const [size, pick] = useState(""),
    [qty, setQty] = useState(1),
    [error, setError] = useState(""),
    [zoom, setZoom] = useState(false);
  const selected =
      choices.length === 1 ? choices[0] : choices.find((v) => v.size === size),
    v = selected || choices[0];
  const start = useRef(0);
  function change(c: string) {
    setColor(c);
    pick("");
    setQty(1);
    setError("");
  }
  const image = (
    <img src={v.image} alt={p.name + " in " + color} width="480" height="600" />
  );
  return (
    <div className={compact ? "quick" : "detail"}>
      <div>
        <button
          className="gallery"
          aria-label="Zoom image"
          onClick={() => setZoom(true)}
          onTouchStart={(e) => (start.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (Math.abs(e.changedTouches[0].clientX - start.current) > 45)
              change(colors.find((c) => c !== color) || color);
          }}
        >
          {image}
          <Expand />
        </button>
        {zoom && (
          <dialog
            className="zoom"
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            aria-label="Image viewer"
            onCancel={() => setZoom(false)}
          >
            <button onClick={() => setZoom(false)}>Close ×</button>
            {image}
          </dialog>
        )}
      </div>
      <div className="purchase">
        {!compact && <h1>{p.name}</h1>}
        <div className="spread">
          <Price p={p} v={v} />
          <Favorite p={p} />
        </div>
        <p>{p.description}</p>
        <h3>Color · {color}</h3>
        <div className="choices">
          {colors.map((c) => (
            <button
              key={c}
              aria-label={c}
              aria-pressed={c === color}
              onClick={() => change(c)}
            >
              <img
                width="58"
                src={p.variants.find((v) => v.color === c)?.image}
                alt={c}
              />
            </button>
          ))}
        </div>
        <h3>Size</h3>
        <div className="choices">
          {choices.map((x) => (
            <button
              key={x.sku}
              disabled={!x.stock}
              aria-pressed={selected === x}
              onClick={() => {
                pick(x.size);
                setQty(1);
                setError("");
              }}
            >
              {x.size}
            </button>
          ))}
        </div>
        {choices.length > 1 && (
          <details>
            <summary>Size guide</summary>
            {p.category === "Shoes"
              ? "EU 38–42 correspond to foot lengths of approximately 24–27 cm."
              : "XS / S / M / L / XL correspond to waist measurements of 64 / 70 / 76 / 82 / 88 cm."}
          </details>
        )}
        <div className="spread">
          <Quantity value={qty} max={selected?.stock || 1} onChange={setQty} />
          {selected
            ? selected.stock + " available"
            : choices.some((x) => x.stock)
              ? "Choose a size"
              : "Sold out"}
        </div>
        {error && <p role="alert">{error}</p>}
        <button
          className="primary buy"
          disabled={!choices.some((x) => x.stock)}
          onClick={() => {
            if (!selected) return setError("Choose a size first.");
            if (!add(selected, qty))
              return setError(
                "This quantity exceeds stock including your bag.",
              );
            if (moving)
              update((s) => ({ saved: s.saved.filter((x) => x !== p.id) }));
            done?.();
            window.dispatchEvent(new Event("open-bag"));
          }}
        >
          {moving ? "Move to bag" : "Add to bag"}
        </button>
        {compact ? (
          <Link className="under" to={"/products/" + p.id + "?color=" + color}>
            Full details
          </Link>
        ) : (
          <>
            <details>
              <summary>Materials & care</summary>
              {p.material} · {p.care} <small>SKU {v.sku}</small>
            </details>
            <details>
              <summary>Delivery & returns</summary>Standard delivery in 3–5
              business days. Free over $150. Return unworn items within 30 days.
            </details>
            <Reviews p={p} />
          </>
        )}
      </div>
    </div>
  );
}
function Reviews({ p }: { p: Product }) {
  const q = useQuery({
    queryKey: ["reviews", p.id],
    queryFn: ({ signal }) =>
      api(
        "/products/" + p.id + "/reviews",
        z.array(
          z.object({ name: z.string(), stars: z.number(), text: z.string() }),
        ),
        undefined,
        signal,
      ),
  });
  return (
    <details>
      <summary>
        Reviews ({p.reviews}) · {p.rating} / 5
      </summary>
      {q.data ? (
        q.data.map((r) => (
          <p key={r.name}>
            {r.name} · {r.stars}/5
            <br />
            {r.text}
          </p>
        ))
      ) : (
        <Feedback retry={q.isError ? () => q.refetch() : undefined} />
      )}
    </details>
  );
}
export function Details() {
  const { id } = useParams(),
    [params] = useSearchParams();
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
      <div className="crumb">
        <Link to="/shop">Shop</Link> /{" "}
        <Link to={"/shop?category=" + p.category}>{p.category}</Link> / {p.name}
      </div>
      <Purchase
        key={p.id + params.toString()}
        p={p}
        initial={params.get("color") || undefined}
      />
      <Shelf title="Complete the look" ids={p.related.slice(0, 2)} />
      <Shelf title="You may also like" ids={p.related.slice(2)} />
    </>
  );
}
