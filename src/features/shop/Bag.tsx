import { useState } from "react";
import { Link } from "react-router";
import { useMutation } from "@tanstack/react-query";
import { api, money, totals, useCatalog, productUrl } from "./model";
import { coupon } from "./contracts";
import { Feedback, Quantity } from "./Products";
import { ProductThumbnail } from "./ProductPhotos";
import { rememberColor, update, useShop } from "./store";
import { orderLocked, useOrderSubmission } from "./orderSubmission";
export function Bag({
  drawer = false,
  review = false,
}: {
  drawer?: boolean;
  review?: boolean;
}) {
  const { bag, coupon: code } = useShop(),
    q = useCatalog();
  const submission = useOrderSubmission();
  const locked = orderLocked(submission);
  const editable = !review && !locked;
  const [draft, set] = useState("");
  const apply = useMutation({
    mutationFn: (value: string) =>
      api("/coupons/validate", coupon, { code: value }),
    onSuccess: (r, value) => {
      if (r.percent)
        return update((latest) => {
          if (latest.bag === bag && !orderLocked(useOrderSubmission.getState()))
            return { coupon: value };
        });
    },
  });
  if (
    !review &&
    submission.phase === "confirmed" &&
    (!bag.length || submission.cleanupPending)
  )
    return (
      <p role="status">
        Order {submission.receipt.id} confirmed.{" "}
        <Link className="under" to="/checkout">
          View confirmation
        </Link>
      </p>
    );
  if (!bag.length && locked)
    return (
      <Link className="under" to="/checkout">
        Check order status
      </Link>
    );
  if (!bag.length)
    return (
      <p>
        Your bag is empty.{" "}
        <Link className="under" to="/shop">
          Explore collections
        </Link>
      </p>
    );
  if (!q.data)
    return <Feedback retry={q.isError ? () => q.refetch() : undefined} />;
  const { items, subtotal, shipping, discount, total, invalid } = totals(
    q.data,
    bag,
    code === "AUTUMN10" ? 10 : 0,
  );
  return (
    <section className="bag">
      {locked && !review && (
        <p role="status">
          {submission.phase === "pending"
            ? "Placing your order. Your bag is temporarily read-only."
            : "Check your order status in checkout before editing your bag."}
        </p>
      )}
      {items.map(({ p, v, sku, qty }) => (
        <div key={sku} className="bagline">
          {v && p && (
            <Link to={productUrl(p.id, v.color)}>
              <ProductThumbnail
                width={108}
                src={v.image}
                color={v.color}
                alt={p.name}
              />
            </Link>
          )}
          <div>
            <strong>{p?.name || "Unavailable"}</strong>
            <div>
              {v?.color} · {v?.size} · {money((v?.price || 0) * qty)}
            </div>
            {!editable ? (
              "Qty " + qty
            ) : (
              <>
                <Quantity
                  value={qty}
                  max={v?.stock || 0}
                  onChange={(n) =>
                    update(({ bag }) => ({
                      bag: bag.map((l) =>
                        l.sku === sku
                          ? {
                              sku,
                              qty: Math.max(
                                1,
                                Math.min(v?.stock || 1, l.qty + n - qty),
                              ),
                            }
                          : l,
                      ),
                    }))
                  }
                />
                <button
                  className="under"
                  onClick={() =>
                    update(({ bag }) => ({
                      bag: bag.filter((l) => l.sku !== sku),
                    }))
                  }
                >
                  Remove
                </button>
                {p && v && (
                  <button
                    className="under"
                    onClick={() =>
                      update(({ bag, saved }) => ({
                        saved: rememberColor(saved, {
                          id: p.id,
                          color: v.color,
                        }),
                        bag: bag.filter((l) => l.sku !== sku),
                      }))
                    }
                  >
                    Move to wishlist
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ))}
      {editable && (
        <div className="fields">
          {code ? (
            <button
              className="chip"
              onClick={() => {
                update({ coupon: "" });
                apply.reset();
              }}
            >
              {code} ×
            </button>
          ) : (
            <form
              className="flex items-center gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                apply.mutate(draft.trim().toUpperCase());
              }}
            >
              <input
                aria-label="Coupon"
                placeholder="Coupon code"
                required
                value={draft}
                onChange={(e) => set(e.target.value)}
              />
              <button disabled={apply.isPending}>Apply</button>
            </form>
          )}
          {apply.isError || apply.data?.percent === 0 ? (
            <small role="alert">Couldn’t apply this code. Try again.</small>
          ) : null}
        </div>
      )}
      {Object.entries({
        Subtotal: subtotal,
        Discount: -discount,
        "Estimated shipping": shipping,
        Total: total,
      }).map(([label, n]) => (
        <div className="spread" key={label}>
          {label}
          <strong>{money(n)}</strong>
        </div>
      ))}
      {invalid && !locked ? (
        <p role="alert">Remove unavailable items or reduce quantities.</p>
      ) : (
        !review && (
          <Link className="primary" to="/checkout">
            Checkout
          </Link>
        )
      )}
      {drawer && (
        <Link className="under" to="/bag">
          View bag
        </Link>
      )}
      {!review && (
        <Link className="under" to="/shop">
          Continue shopping
        </Link>
      )}
    </section>
  );
}
