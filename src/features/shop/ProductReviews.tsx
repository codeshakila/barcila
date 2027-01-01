import { useState } from "react";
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
function readLocal(key: string) {
  try {
    return review.array().parse(JSON.parse(localStorage.getItem(key) ?? "[]"));
  } catch {
    return [];
  }
}
export function useProductReviews(p: Product) {
  const key = "barcila-reviews:" + p.id;
  const [local, setLocal] = useState<Review[]>(() => readLocal(key));
  const [temporary, setTemporary] = useState(false);
  const query = useQuery({
    queryKey: ["reviews", p.id],
    queryFn: ({ signal }) =>
      api("/products/" + p.id + "/reviews", review.array(), undefined, signal),
  });
  const items = [...local, ...(query.data ?? [])];
  const count = query.data ? items.length : local.length + p.reviews;
  const total =
    items.reduce((sum, item) => sum + item.stars, 0) +
    (query.data ? 0 : p.reviews * p.rating);
  const rating = count ? Number((total / count).toFixed(1)) : 0;
  function submit(item: Review) {
    const next = [item, ...local];
    setLocal(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  return { query, items, count, rating, submit, temporary };
}
type Reviews = ReturnType<typeof useProductReviews>;
export function ReviewLink({ reviews }: { reviews: Reviews }) {
  return (
    <a href="#reviews" className="review-link">
      <Stars value={reviews.rating} />
      <span>{reviews.rating.toFixed(1)}</span>
      <span>{reviews.count} reviews</span>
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
  const { items, query } = reviews;
  const filtered = items.filter((r) => !rating || r.stars === rating);
  if (sort !== "new")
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
        <div className="review-average">
          <strong>{reviews.rating.toFixed(1)}</strong>
          <div>
            <Stars value={reviews.rating} />
            <br />
            {reviews.count} reviews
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
                    style={{ width: (100 * count) / (items.length || 1) + "%" }}
                  />
                </span>
                {count}
              </button>
            );
          })}
        </div>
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
        {reviews.temporary && (
          <p role="status">
            Your browser couldn’t save this review. It’s visible until you leave
            this page.
          </p>
        )}
        {query.isError ? (
          <button className="under" onClick={() => query.refetch()}>
            Couldn’t load reviews. Try again
          </button>
        ) : query.isPending ? (
          <p>Loading reviews…</p>
        ) : !filtered.length ? (
          <p>No reviews with this rating yet.</p>
        ) : null}
        {filtered.map((item, i) => (
          <article key={i} className="review-row">
            <div className="spread">
              <strong>{item.name}</strong>
              <Stars value={item.stars} />
            </div>
            <p>{item.text}</p>
            {item.fit && <small>Fit · {item.fit}</small>}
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
