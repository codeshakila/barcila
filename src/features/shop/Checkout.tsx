import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { LoaderCircle } from "lucide-react";
import { z } from "zod";
import { api, money, totals, useCatalog } from "./model";
import { checkout, address, profile } from "./contracts";
import { useShop } from "./store";
import { Bag } from "./Bag";
import {
  checkOrder,
  placeOrder,
  resetOrderNotice,
  useOrderSubmission,
} from "./orderSubmission";
import { Feedback } from "./Products";
import { blank, editDraft, useCheckoutDraft } from "./checkoutDraft";
export function Address({
  value,
  onChange,
}: {
  value: typeof blank;
  onChange: (a: typeof blank) => void;
}) {
  return (
    <>
      {(Object.keys(blank) as (keyof typeof blank)[]).map((k) => (
        <label key={k}>
          {k === "zip" ? "ZIP code" : k}
          <input
            required
            maxLength={120}
            minLength={2}
            pattern={k === "zip" ? "[0-9]{5}" : undefined}
            value={value[k]}
            onChange={(e) => onChange({ ...value, [k]: e.target.value })}
          />
        </label>
      ))}
    </>
  );
}
export function Checkout() {
  const { step, same, shipping, billing, name, email, payment } =
    useCheckoutDraft();
  const [error, setError] = useState("");
  const { bag, coupon } = useShop(),
    q = useCatalog();
  const client = useQueryClient();
  const { data: user } = useQuery({
    queryKey: ["me"],
    queryFn: () => api("/users/me", profile.nullable()),
  });
  const submit = useOrderSubmission();
  const retryStorage = (
    <button className="under" onClick={() => void checkOrder(client)}>
      Retry storage access
    </button>
  );
  if (submit.phase === "confirmed")
    return (
      <>
        <h1>{submit.name ? "Thank you, " + submit.name : "Thank you"}</h1>
        <p role="status">
          Order {submit.receipt.id} confirmed · {money(submit.receipt.total)}.
          No payment was taken.
        </p>
        {submit.cleanupPending && (
          <>
            <p role="alert">
              Your order is confirmed. Allow browser storage and retry to finish
              updating your bag.
            </p>
            {retryStorage}
          </>
        )}
        <Link className="under" to="/shop">
          Continue shopping
        </Link>
        {!submit.cleanupPending && bag.length > 0 && (
          <button className="under" onClick={resetOrderNotice}>
            Checkout current bag
          </button>
        )}
      </>
    );
  if (submit.phase === "other-session")
    return (
      <div className="narrow">
        <h1>Checkout</h1>
        <p role="alert">
          This bag has an unfinished order. Return to the account or guest
          session that started it to check the order status.
        </p>
        <Link className="under" to="/account">
          Go to account
        </Link>
      </div>
    );
  if (submit.phase === "storage-unavailable")
    return (
      <div className="narrow">
        <h1>Checkout</h1>
        <p role="alert">
          Checkout needs browser session storage to safely track your order.
          Allow storage for this site and try again.
        </p>
        {retryStorage}
        <Link className="under" to="/bag">
          Review your bag
        </Link>
      </div>
    );
  if (submit.phase === "unknown" || submit.phase === "checking")
    return (
      <div className="narrow">
        <h1>Checkout</h1>
        {submit.phase === "checking" ? (
          <p role="status">Checking your order…</p>
        ) : (
          <>
            <p role="alert">
              We couldn’t confirm your order. Check its status before trying
              again.
            </p>
            <button className="primary" onClick={() => void checkOrder(client)}>
              Check order status
            </button>
          </>
        )}
      </div>
    );
  const pending = submit.phase === "pending";
  const message = error || (submit.phase === "idle" && submit.error);
  if (!q.data)
    return <Feedback retry={q.isError ? () => q.refetch() : undefined} />;
  if (!bag.length || totals(q.data, bag, 0).invalid)
    return (
      <Link className="under" to="/bag">
        Review your bag
      </Link>
    );
  const steps = ["Contact", "Delivery", "Payment", "Review"];
  return (
    <>
      <h1>Checkout</h1>
      <p>Demo checkout · Use fictional details only.</p>
      <div className="split checkout">
        <form
          className="fields"
          aria-busy={pending}
          onSubmit={(e) => {
            e.preventDefault();
            if (pending) return;
            setError("");
            if (
              step === 0 &&
              (!z.email().safeParse(email).success || name.trim().length < 2)
            )
              return setError("Enter your full name and email.");
            if (
              step === 1 &&
              (!address.safeParse(shipping).success ||
                (!same && !address.safeParse(billing).success))
            )
              return setError("Check your address and five-digit ZIP code.");
            if (step < 3) {
              resetOrderNotice();
              return editDraft({ step: step + 1 });
            }
            const data = checkout.safeParse({
              name,
              email,
              payment,
              shipping,
              billing: same ? shipping : billing,
              lines: bag,
              coupon,
            });
            if (data.success) void placeOrder(client, data.data);
            else setError("Check your details.");
          }}
        >
          <h2>
            {step + 1}. {steps[step]}
          </h2>
          {step === 0 && user && (
            <button
              type="button"
              className="under"
              onClick={() => {
                editDraft({ name: user.name, email: user.email });
              }}
            >
              Use my account details
            </button>
          )}
          {step === 0 && (
            <>
              <label>
                Full name
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => editDraft({ name: e.target.value })}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => editDraft({ email: e.target.value })}
                />
              </label>
            </>
          )}
          {step === 1 && (
            <>
              <h3>Shipping · US</h3>
              {user?.addresses.map((a, i) => (
                <button
                  type="button"
                  className="chip"
                  key={i}
                  onClick={() => editDraft({ shipping: a })}
                >
                  Use {a.street}
                </button>
              ))}
              <Address
                value={shipping}
                onChange={(shipping) => editDraft({ shipping })}
              />
              <label>
                <input
                  type="checkbox"
                  checked={same}
                  onChange={() => editDraft({ same: !same })}
                />{" "}
                Billing matches shipping
              </label>
              {!same && (
                <>
                  <h3>Billing</h3>
                  <Address
                    value={billing}
                    onChange={(billing) => editDraft({ billing })}
                  />
                </>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <label>
                Payment method
                <select
                  value={payment}
                  onChange={(e) => editDraft({ payment: e.target.value })}
                >
                  <option>Demo card</option>
                  <option>Demo declined</option>
                </select>
              </label>
              <p>No card details required.</p>
            </>
          )}
          {step === 3 && (
            <>
              <p>
                {name} · {email}
              </p>
              <p>Ship to {Object.values(shipping).join(", ")}</p>
              <p>
                Bill to {Object.values(same ? shipping : billing).join(", ")}
              </p>
              <p>{payment}</p>
            </>
          )}
          {message && <p role="alert">{message}</p>}
          <button className="primary" disabled={pending} aria-live="polite">
            {pending && (
              <LoaderCircle
                aria-hidden="true"
                size={18}
                className="animate-spin motion-reduce:animate-none mr-2"
              />
            )}
            {pending
              ? "Placing order…"
              : step === 3
                ? "Place order"
                : "Continue"}
          </button>
          {step > 0 && (
            <button
              type="button"
              className="under"
              disabled={pending}
              onClick={() => {
                resetOrderNotice();
                setError("");
                editDraft({ step: step - 1 });
              }}
            >
              Back
            </button>
          )}
        </form>
        <div>
          <h2>Order summary</h2>
          <Bag review />
          {!pending && (
            <Link className="under" to="/bag">
              Edit bag
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
