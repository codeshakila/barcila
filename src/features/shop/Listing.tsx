import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api, money, product, useCatalog } from "./model";
import { Feedback, Grid, unique } from "./Products";
import { useShop, update } from "./store";
import { Drawer } from "@/components/ui";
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
      update({ terms: [text, ...terms.filter((x) => x !== text)].slice(0, 5) });
    navigate("/search?q=" + encodeURIComponent(text));
  }
  return (
    <div className="fields">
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
            <Link className="chip" key={c} to={"/shop?category=" + c}>
              {c}
            </Link>
          ))}
          {q.data.products.map((p) => (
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
              to={"/products/" + p.id}
              key={p.id}
            >
              <img width="58" src={p.variants[0].image} alt="" />
              {p.name} · {money(p.variants[0].price)}
            </Link>
          ))}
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
  const [params, set] = useSearchParams(),
    [filters, toggle] = useState(false),
    catalog = useCatalog();
  const q = useResults(params.toString()),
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
    copy.delete("page");
    for (const [k, v] of Object.entries(values))
      if (v) copy.set(k, v);
      else copy.delete(k);
    set(copy);
  }
  const page = Number(params.get("page")) || 1,
    title = params.get("q")
      ? "Results for “" + params.get("q") + "”"
      : params.get("category") || params.get("department") || "All pieces";
  return (
    <>
      <h1>{title}</h1>
      <div className="spread toolbar">
        <button onClick={() => toggle(true)}>Filters +</button>
        <span>{q.data?.count ?? "…"} pieces</span>
        <button
          aria-pressed={params.has("dense")}
          onClick={() => change({ dense: params.has("dense") ? "" : "1" })}
        >
          Grid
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
        .filter(([k]) => !["page", "dense", "sort"].includes(k))
        .map(([k, v]) => (
          <button key={k} className="chip" onClick={() => change({ [k]: "" })}>
            {k} · {v} ×
          </button>
        ))}
      {filters && (
        <Drawer title="Filters" close={() => toggle(false)}>
          <form
            className="fields"
            onSubmit={(e) => {
              e.preventDefault();
              change(
                Object.fromEntries(new FormData(e.currentTarget)) as Record<
                  string,
                  string
                >,
              );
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
                  name={k}
                  defaultValue={params.get(k) || ""}
                />
              </label>
            ))}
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
            <button className="primary">Apply filters</button>
            <button
              type="button"
              className="under"
              onClick={() => {
                set({});
                toggle(false);
              }}
            >
              Clear all
            </button>
          </form>
        </Drawer>
      )}
      {!q.data ? (
        <Feedback retry={q.isError ? () => q.refetch() : undefined} />
      ) : !q.data.products.length ? (
        <p>
          No matching products.{" "}
          <Link className="under" to="/shop">
            Clear filters
          </Link>
        </p>
      ) : (
        <>
          <Grid
            items={q.data.products}
            color={params.get("color") || ""}
            dense={params.has("dense")}
          />
          <div className="choices justify-center">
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
        </>
      )}
    </>
  );
}
export function Wishlist() {
  const ids = useShop((s) => s.saved),
    q = useCatalog();
  return (
    <>
      <h1>Wishlist</h1>
      {!ids.length ? (
        <p>
          Your wishlist is empty.{" "}
          <Link className="under" to="/shop">
            Explore the collection
          </Link>
        </p>
      ) : q.data ? (
        <Grid items={q.data.filter((p) => ids.includes(p.id))} />
      ) : (
        <Feedback retry={q.isError ? () => q.refetch() : undefined} />
      )}
    </>
  );
}
