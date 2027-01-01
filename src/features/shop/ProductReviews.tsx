import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { z } from "zod";
import { Drawer } from "@/components/ui";
import { api, type Product } from "./model";

const review = z.object({
  name: z.string().trim().min(1).max(60),
  stars: z.number().int().min(1).max(5),
  text: z.string().trim().min(1).max(1200),
  fit: z.string().optional(),
});
type Review = z.infer<typeof review>;
type ReviewRow = Review & {
  id: string;
  createdAt: number;
  saveError?: "initial" | "retry";
};
function Stars({ value }: { value: number }) {
  return (
    <span
      className="review-stars"
      role="img"
      aria-label={value + " out of 5 stars"}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n}>
          <Star />
          <Star
            fill="currentColor"
            style={{
              clipPath:
                "inset(0 " +
                Math.min(100, Math.max(0, 100 * (n - value))) +
                "% 0 0)",
            }}
          />
        </span>
      ))}
    </span>
  );
}
function readEntry(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function readLocal(key: string): ReviewRow[] | undefined {
  try {
    // Old releases stored one newest-first array. Leave it intact for older tabs.
    const legacy = readEntry(key);
    const items: ReviewRow[] = [];
    const prefix = key + ":";
    for (const entry of Object.keys(localStorage)) {
      if (!entry.startsWith(prefix)) continue;
      const parsed = review.safeParse(readEntry(entry));
      const timestamp = Number(entry.slice(prefix.length).split(":")[0]);
      if (parsed.success)
        items.push({
          ...parsed.data,
          id: entry,
          createdAt: Number.isSafeInteger(timestamp) ? timestamp : 0,
        });
    }
    if (Array.isArray(legacy)) {
      for (const [index, item] of legacy.entries()) {
        const parsed = review.safeParse(item);
        if (parsed.success)
          items.push({ ...parsed.data, id: "legacy:" + index, createdAt: 0 });
      }
    }
    return items;
  } catch {
    return undefined;
  }
}
export function useProductReviews(p: Product) {
  const key = "barcila-reviews:" + p.id;
  const [saved, setSaved] = useState<ReviewRow[]>(() => readLocal(key) ?? []);
  const [unsaved, setUnsaved] = useState<ReviewRow[]>([]);
  const lastSubmission = useRef(0);
  useEffect(() => {
    function refresh() {
      const next = readLocal(key);
      if (next) setSaved(next);
    }
    function onStorage(event: StorageEvent) {
      if (
        event.key === null ||
        event.key === key ||
        event.key.startsWith(key + ":")
      )
        refresh();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", refresh);
    refresh();
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", refresh);
    };
  }, [key]);
  // Keep the original order of legacy reviews without timestamps.
  const local = [...unsaved, ...saved].sort(
    (a, b) =>
      b.createdAt - a.createdAt || (a.createdAt ? b.id.localeCompare(a.id) : 0),
  );
  const query = useQuery({
    queryKey: ["reviews", p.id],
    retry: 1,
    queryFn: ({ signal }) =>
      api("/products/" + p.id + "/reviews", review.array(), undefined, signal),
  });
  const items: ReviewRow[] = [
    ...local,
    ...(query.data ?? []).map((item, index) => ({
      ...item,
      id: "api:" + index,
      createdAt: 0,
    })),
  ];
  // All aggregates must describe the same complete list, including local reviews.
  const summary =
    query.data !== undefined && items.length > 0
      ? {
          count: items.length,
          rating:
            items.reduce((sum, item) => sum + item.stars, 0) / items.length,
        }
      : null;
  const loading = query.isPending && !query.isPaused;
  function submit(item: Review) {
    // A retry must reuse both the original timestamp and the same storage key.
    const createdAt = Math.max(Date.now(), lastSubmission.current + 1);
    lastSubmission.current = createdAt;
    const uuid =
      crypto.randomUUID?.() ??
      crypto.getRandomValues(new Uint32Array(4)).join("-");
    save({ ...item, id: [key, createdAt, uuid].join(":"), createdAt });
  }
  function save(item: ReviewRow) {
    const { id, createdAt, saveError, ...data } = item;
    try {
      localStorage.setItem(id, JSON.stringify(data));
    } catch {
      setUnsaved((previous) => [
        { ...item, saveError: saveError ? "retry" : "initial" },
        ...previous.filter((row) => row.id !== id),
      ]);
      return;
    }
    if (saveError)
      setUnsaved((previous) => previous.filter((row) => row.id !== id));
    // The browser only sends storage events to other documents.
    const next = readLocal(key);
    setSaved(
      (previous) =>
        next ?? [
          { ...data, id, createdAt },
          ...previous.filter((row) => row.id !== id),
        ],
    );
  }
  return {
    query,
    items,
    summary,
    loading,
    submit,
    retrySave: save,
  };
}
type Reviews = ReturnType<typeof useProductReviews>;
export function ReviewLink({
  reviews: { summary, loading },
}: {
  reviews: Reviews;
}) {
  if (loading)
    return (
      <span
        className="review-skeleton review-link-placeholder"
        aria-hidden="true"
      />
    );
  return (
    <a href="#reviews" className="review-link">
      {summary ? (
        <>
          <Stars value={summary.rating} />
          <span>{summary.rating.toFixed(1)}</span>
          <span>
            {summary.count} {summary.count === 1 ? "review" : "reviews"}
          </span>
        </>
      ) : (
        <span>Reviews</span>
      )}
    </a>
  );
}
export function ProductReviews({
  p,
  reviews,
}: {
  p: Product;
  reviews: Reviews;
}) {
  const [rating, setRating] = useState(0);
  const [sort, setSort] = useState("new");
  const [writing, write] = useState(false);
  const [error, setError] = useState(false);
  const [stars, rate] = useState(0);
  const { items, query, summary, loading } = reviews;
  const filtered = items.filter(
    (r) => !summary || !rating || r.stars === rating,
  );
  if (summary && sort !== "new")
    filtered.sort((a, b) =>
      sort === "high" ? b.stars - a.stars : a.stars - b.stars,
    );
  return (
    <section
      id="reviews"
      className="review-section"
      aria-labelledby="review-title"
    >
      <div>
        <h2 id="review-title">Customer reviews</h2>
        {loading && (
          <div
            className="review-skeleton review-summary-placeholder"
            aria-hidden="true"
          />
        )}
        {summary && (
          <>
            <div className="review-average">
              <strong>{summary.rating.toFixed(1)}</strong>
              <div>
                <Stars value={summary.rating} />
                <br />
                {summary.count} {summary.count === 1 ? "review" : "reviews"}
              </div>
            </div>
            <div className="rating-bars">
              {[5, 4, 3, 2, 1].map((n) => {
                const count = items.filter((r) => r.stars === n).length;
                return (
                  <button
                    key={n}
                    aria-pressed={n === rating}
                    aria-label={"Filter by " + n + " stars"}
                    onClick={() => setRating(n === rating ? 0 : n)}
                  >
                    <span>
                      {n} <Star fill="currentColor" />
                    </span>
                    <span>
                      <i
                        style={{ width: (100 * count) / summary.count + "%" }}
                      />
                    </span>
                    {count}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <button
          className="review-write"
          onClick={() => {
            write(true);
            rate(0);
            setError(false);
          }}
        >
          Write a review
        </button>
      </div>
      <div>
        {summary && (
          <div className="spread review-toolbar">
            <button disabled={!rating} onClick={() => setRating(0)}>
              {rating ? rating + " stars · Clear filter" : "All reviews"}
            </button>
            <select
              aria-label="Sort reviews"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="new">Most recent</option>
              <option value="high">Highest rating</option>
              <option value="low">Lowest rating</option>
            </select>
          </div>
        )}
        {query.isPaused ? (
          <p role="status">Reviews will update when you’re back online.</p>
        ) : query.isError ? (
          <button className="under" onClick={() => query.refetch()}>
            {query.data
              ? "Couldn’t refresh reviews. Try again"
              : "Couldn’t load reviews. Try again"}
          </button>
        ) : loading ? (
          <div role="status" className="review-loading">
            <span className="sr-only">Loading reviews…</span>
            <div className="review-skeleton" />
            <div className="review-skeleton" />
          </div>
        ) : !items.length ? (
          <p>No reviews yet. Be the first to write one.</p>
        ) : !filtered.length ? (
          <p>No reviews with this rating yet.</p>
        ) : null}
        {!summary && items.length > 0 && <p>Reviews from this browser</p>}
        {filtered.map((item) => (
          <article key={item.id} className="review-row">
            <div className="spread">
              <strong>{item.name}</strong>
              <Stars value={item.stars} />
            </div>
            <p>{item.text}</p>
            {item.fit && <small>Fit · {item.fit}</small>}
            {item.saveError && (
              <div className="review-save-error">
                <span role="status">
                  {item.saveError === "retry" ? "Still not saved" : "Not saved"}{" "}
                  in this browser. This review will disappear when you leave the
                  page.
                </span>
                <button
                  className="under"
                  onClick={() => reviews.retrySave(item)}
                >
                  Retry saving
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
      {writing && (
        <Drawer title="Write a review" close={() => write(false)}>
          <p>{p.name}</p>
          <form
            className="fields review-form"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const parsed = review.safeParse({
                ...Object.fromEntries(data),
                stars,
              });
              if (!parsed.success) {
                setError(true);
                return;
              }
              reviews.submit(parsed.data);
              write(false);
              setRating(0);
              setSort("new");
            }}
          >
            <fieldset>
              <legend>Overall rating</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-label={n + " stars"}
                  aria-pressed={stars === n}
                  onClick={() => rate(n)}
                >
                  <Star fill={n <= stars ? "currentColor" : "none"} />
                </button>
              ))}
            </fieldset>
            <label>
              Display name
              <input required name="name" maxLength={60} />
            </label>
            {p.variants[0].size !== "One size" && (
              <label>
                Fit
                <select name="fit">
                  <option value="">Choose fit (optional)</option>
                  <option>Runs small</option>
                  <option>True to size</option>
                  <option>Runs large</option>
                </select>
              </label>
            )}
            <label>
              Your review
              <textarea name="text" rows={5} maxLength={1200} required />
            </label>
            <p>Demo reviews are saved only in this browser.</p>
            {error && (
              <p role="alert">
                Choose a rating and enter your name and review.
              </p>
            )}
            <button className="primary">Save review</button>
          </form>
        </Drawer>
      )}
    </section>
  );
}
