import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { z } from "zod";
import { api, money, totals, useCatalog } from "./model";
import { checkout, order, address, profile } from "./contracts";
import { update, useShop } from "./store";
import { Bag } from "./Bag";
import { ApiError } from "@/services/http";
import { Feedback } from "./Products";
export const blank = { street: "", city: "", state: "", zip: "" };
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
  const [step, next] = useState(0),
    [same, toggle] = useState(true),
    [shipping, ship] = useState(blank),
    [billing, bill] = useState(blank),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [payment, pay] = useState("Demo card"),
    [error, setError] = useState("");
  const { bag, coupon } = useShop(),
    q = useCatalog();
  const client = useQueryClient();
  const { data: user } = useQuery({
    queryKey: ["me"],
    queryFn: () => api("/users/me", profile.nullable()),
  });
  const submit = useMutation({
    mutationFn: (data: z.infer<typeof checkout>) => api("/orders", order, data),
    onSuccess: () => {
      update({ bag: [], coupon: "" });
      void client.invalidateQueries({ queryKey: ["orders"] });
    },
  });
  if (submit.data)
    return (
      <>
        <h1>Thank you, {name}</h1>
        <p role="status">
          Order {submit.data.id} confirmed · {money(submit.data.total)}. No
          payment was taken.
        </p>
        <Link className="under" to="/shop">
          Continue shopping
        </Link>
      </>
    );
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
      <div className="split">
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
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
            if (step < 3) return next(step + 1);
            const data = checkout.safeParse({
              name,
              email,
              payment,
              shipping,
              billing: same ? shipping : billing,
              lines: bag,
              coupon,
            });
            if (data.success && !submit.isPending) submit.mutate(data.data);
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
                setName(user.name);
                setEmail(user.email);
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
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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
                  onClick={() => ship(a)}
                >
                  Use {a.street}
                </button>
              ))}
              <Address value={shipping} onChange={ship} />
              <label>
                <input
                  type="checkbox"
                  checked={same}
                  onChange={() => toggle(!same)}
                />{" "}
                Billing matches shipping
              </label>
              {!same && (
                <>
                  <h3>Billing</h3>
                  <Address value={billing} onChange={bill} />
                </>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <label>
                Payment method
                <select value={payment} onChange={(e) => pay(e.target.value)}>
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
          {(error || submit.isError) && (
            <p role="alert">
              {error ||
                (submit.error instanceof ApiError && submit.error.status === 402
                  ? "Payment declined. Go back and choose Demo card."
                  : "Order failed. Check your bag and retry.")}
            </p>
          )}
          <button className="primary" disabled={submit.isPending}>
            {submit.isPending
              ? "Placing order…"
              : step === 3
                ? "Place order"
                : "Continue"}
          </button>
          {step > 0 && (
            <button
              type="button"
              className="under"
              disabled={submit.isPending}
              onClick={() => {
                submit.reset();
                setError("");
                next(step - 1);
              }}
            >
              Back
            </button>
          )}
        </form>
        <div>
          <h2>Order summary</h2>
          <Bag review />
          <Link className="under" to="/bag">
            Edit bag
          </Link>
        </div>
      </div>
    </>
  );
}
