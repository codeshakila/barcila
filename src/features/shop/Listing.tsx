import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Grid2X2, SlidersHorizontal } from "lucide-react";
import {
  api,
  money,
  preferredVariant,
  product,
  productUrl,
  useCatalog,
} from "./model";
import { Feedback, Grid, unique } from "./Products";
import { ProductThumbnail } from "./ProductPhotos";
import { useShop, update } from "./store";
import { Drawer } from "@/components/ui";
import { edits } from "./collections";
import { priceFilterCents } from "./priceFilter";
function useResults(query: string) {
  return useQuery({
    queryKey: ["search", query],
    queryFn: ({ signal }) =>
      api(
        "/search?" + query,
        z.object({ products: z.array(product), count: z.number() }),
        undefined,
        signal,
      ),
    retry: 1,
  });
}
export function Search() {
  const { key: sourceEntry } = useLocation();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const [term, set] = useState(""),
    [value, commit] = useState(""),
    navigate = useNavigate(),
    terms = useShop((s) => s.terms);
  useEffect(() => {
    const t = setTimeout(() => commit(term.trim()), 240);
    return () => clearTimeout(t);
  }, [term]);
  const q = useResults("limit=5&q=" + encodeURIComponent(value));
  function go(text: string) {
    if (text)
      void update(({ terms }) => ({
        terms: [text, ...terms.filter((x) => x !== text)].slice(0, 5),
      }));
    navigate("/search?q=" + encodeURIComponent(text), {
      state: { searchSubmission: sourceEntry },
    });
  }
  return (
    <div className="fields search-panel">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(term.trim());
        }}
      >
        <input
          ref={input}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              e.currentTarget
                .closest("dialog")
                ?.querySelector<HTMLAnchorElement>(".entry")
                ?.focus();
            }
          }}
          aria-label="Search products"
          type="search"
          placeholder="Search clothing and accessories"
          value={term}
          onChange={(e) => set(e.target.value)}
        />
      </form>
      {!term && (
        <>
          {terms.length > 0 && (
            <>
              <h3>Recent searches</h3>
              {terms.map((t) => (
                <button className="chip" key={t} onClick={() => go(t)}>
                  {t}
                </button>
              ))}
              <button className="under" onClick={() => update({ terms: [] })}>
                Clear
              </button>
            </>
          )}
          <h3>Popular searches</h3>
          {["Blazer", "Leather", "Knitwear"].map((t) => (
            <button key={t} className="chip" onClick={() => set(t)}>
              {t}
            </button>
          ))}
        </>
      )}
      {!q.data || value !== term.trim() ? (
        <Feedback retry={q.isError ? () => q.refetch() : undefined} />
      ) : q.data.count ? (
        <>
          {unique(q.data.products.map((p) => p.category)).map((c) => (
            <Link
              className="chip"
              key={c}
              state={{ searchSubmission: sourceEntry }}
              to={
                "/shop?" +
                new URLSearchParams({
                  category: c,
                  ...(value ? { q: value } : {}),
                })
              }
            >
              {c}
            </Link>
          ))}
          {q.data.products.map((p) => {
            const v = preferredVariant(p);
            return (
              <Link
                onKeyDown={(e) => {
                  if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
                  e.preventDefault();
                  const links = Array.from(
                    e.currentTarget
                      .closest("dialog")
                      ?.querySelectorAll<HTMLAnchorElement>(".entry") || [],
                  );
                  const target =
                    links[
                      links.indexOf(e.currentTarget) +
                        (e.key === "ArrowDown" ? 1 : -1)
                    ];
                  (target || input.current)?.focus();
                }}
                className="entry"
                to={productUrl(p.id, v.color)}
                key={p.id}
              >
                <ProductThumbnail src={v.image} color={v.color} />
                <span>
                  {p.name}
                  <small>
                    {v.color} · {money(v.price)}
                  </small>
                </span>
              </Link>
            );
          })}
          <button className="primary" onClick={() => go(value)}>
            View all ({q.data.count})
          </button>
        </>
      ) : (
        <p role="status">No matches. Try “linen” or “coat”.</p>
      )}
    </div>
  );
}
export function Listing() {
  const { state: navigationState } = useLocation();
  const [params, set] = useSearchParams(),
    [filters, toggle] = useState(false),
    catalog = useCatalog();
  const [priceError, setPriceError] = useState("");
  const query = new URLSearchParams(params);
  query.delete("dense");
  query.sort();
  const resultsQuery = query.toString();
  const gridKey = JSON.stringify([
    resultsQuery,
    navigationState?.searchSubmission,
  ]);
  const q = useResults(resultsQuery),
    list = catalog.data || [],
    variants = list.flatMap((p) => p.variants);
  const choices: Record<string, string[]> = {
    department: ["Women", "Men", "Accessories"],
    category: unique(list.map((p) => p.category)),
    color: unique(variants.map((v) => v.color)),
    size: unique(variants.map((v) => v.size)),
  };
  function change(values: Record<string, string>) {
    const copy = new URLSearchParams(params);
    if (!("dense" in values)) copy.delete("page");
    for (const [k, v] of Object.entries(values))
      if (v) copy.set(k, v);
      else copy.delete(k);
    set(copy, { state: navigationState });
  }
  const collection = edits.get(params.get("collection") ?? "");
  const page = Number(params.get("page")) || 1,
    title = params.get("q")
      ? "Results for “" + params.get("q") + "”"
      : collection?.title ||
        params.get("category") ||
        params.get("department") ||
        "All pieces";
  return (
    <>
      <div className="catalog-heading">
        {collection?.caption ? (
          <span className="label">{collection.caption}</span>
        ) : (
          <span className="monogram" aria-hidden="true" />
        )}
        <h1>{title}</h1>
        {collection && (
          <Link className="under" to="/shop">
            All pieces
          </Link>
        )}
      </div>
      <div className="spread toolbar">
        <button
          onClick={() => {
            setPriceError("");
            toggle(true);
          }}
        >
          <SlidersHorizontal aria-hidden="true" /> Filters +
        </button>
        <span>
          {q.data?.count ?? "…"} {q.data?.count === 1 ? "piece" : "pieces"}
        </span>
        <button
          aria-pressed={params.has("dense")}
          onClick={() => change({ dense: params.has("dense") ? "" : "1" })}
        >
          <Grid2X2 aria-hidden="true" /> Grid
        </button>
        <select
          aria-label="Sort"
          value={params.get("sort") || ""}
          onChange={(e) => change({ sort: e.target.value })}
        >
          <option value="">Featured</option>
          <option value="new">Newest</option>
          <option value="popular">Best sellers</option>
          <option value="low">Price ↑</option>
          <option value="high">Price ↓</option>
        </select>
      </div>
      {Array.from(params)
        .filter(([k]) => !["page", "dense", "sort", "collection"].includes(k))
        .map(([k, v]) => (
          <button key={k} className="chip" onClick={() => change({ [k]: "" })}>
            {k === "stock"
              ? "In stock"
              : k === "q"
                ? "Search · " + v
                : k + " · " + v}{" "}
            ×
          </button>
        ))}
      {filters && (
        <Drawer title="Filters" close={() => toggle(false)}>
          {!catalog.data ? (
            <Feedback
              retry={catalog.isError ? () => catalog.refetch() : undefined}
            />
          ) : (
            <form
              className="fields"
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(
                  new FormData(e.currentTarget),
                ) as Record<string, string>;
                const min = priceFilterCents(values.min);
                const max = priceFilterCents(values.max);
                if (min === null || max === null) {
                  setPriceError(
                    "Enter prices in dollars with up to two decimal places.",
                  );
                  return;
                }
                if (min !== undefined && max !== undefined && min > max) {
                  setPriceError(
                    "Maximum price must be at least the minimum price.",
                  );
                  return;
                }
                change(values);
                toggle(false);
              }}
            >
              {Object.entries(choices).map(([k, options]) => (
                <label key={k}>
                  {k}
                  <select name={k} defaultValue={params.get(k) || ""}>
                    <option value="">All</option>
                    {options.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              ))}
              {["min", "max"].map((k) => (
                <label key={k}>
                  {k} price ($)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    name={k}
                    aria-describedby={
                      priceError ? "price-filter-error" : undefined
                    }
                    onChange={() => setPriceError("")}
                    defaultValue={params.get(k) || ""}
                  />
                </label>
              ))}
              {priceError && (
                <p id="price-filter-error" role="alert">
                  {priceError}
                </p>
              )}
              {!collection && (
                <label>
                  <select
                    aria-label="Availability"
                    name="stock"
                    defaultValue={params.get("stock") || ""}
                  >
                    <option value="">All availability</option>
                    <option value="yes">In stock</option>
                  </select>
                </label>
              )}
              <button className="primary">Apply filters</button>
              <button
                type="button"
                className="under"
                onClick={() => {
                  set(
                    collection ? { collection: params.get("collection")! } : {},
                  );
                  toggle(false);
                }}
              >
                Clear all
              </button>
            </form>
          )}
        </Drawer>
      )}
      {!q.data ? (
        <Feedback retry={q.isError ? () => q.refetch() : undefined} />
      ) : !q.data.products.length ? (
        <p>
          No matching products.{" "}
          <Link
            className="under"
            to={
              collection
                ? "/shop?collection=" + params.get("collection")
                : "/shop"
            }
          >
            Clear filters
          </Link>
        </p>
      ) : (
        <>
          {/* A repeated submission can reuse results but starts with fresh swatches. */}
          <Grid
            key={gridKey}
            items={q.data.products}
            dense={params.has("dense")}
          />
          {q.data.count > 12 && (
            <div className="choices pagination justify-center">
              {Array.from({ length: Math.ceil(q.data.count / 12) }, (_, i) => (
                <button
                  key={i}
                  aria-pressed={page === i + 1}
                  onClick={() => change({ page: String(i + 1) })}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
export function Wishlist() {
  const saved = useShop((s) => s.saved),
    q = useCatalog();
  const items = q.data?.flatMap((p) => {
    const entry = saved.find(({ id }) => id === p.id);
    if (!entry) return [];
    const selected = p.variants.find((v) => v.color === entry.color);
    return [selected ? { ...p, preferredSku: selected.sku } : p];
  });
  return (
    <>
      <div className="catalog-heading">
        <span className="monogram" aria-hidden="true" />
        <h1>Wishlist</h1>
      </div>
      {!saved.length || items?.length === 0 ? (
        <p>
          Your wishlist is empty.{" "}
          <Link className="under" to="/shop">
            Explore the collection
          </Link>
        </p>
      ) : items ? (
        <Grid items={items} wishlist={saved} />
      ) : (
        <Feedback retry={q.isError ? () => q.refetch() : undefined} />
      )}
    </>
  );
}
