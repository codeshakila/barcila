import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api, money, useCatalog } from "../shop/model";
import { profile, ok, order, address } from "../shop/contracts";
import { Address, blank } from "../shop/Checkout";
import { Feedback } from "../shop/Products";
import { ApiError } from "@/services/http";
import { z } from "zod";
const modes: Record<string, string> = {
  login: "Sign in",
  register: "Create account",
  "forgot-password": "Forgot password",
  "reset-password": "Reset password",
};
export function Account() {
  const [params, set] = useSearchParams(),
    mode = params.get("mode") || "login";
  const client = useQueryClient();
  const [email, change] = useState(""),
    [visible, toggle] = useState(false);
  const q = useQuery({
    queryKey: ["me"],
    queryFn: () => api("/users/me", profile.nullable()),
    retry: false,
  });
  const auth = useMutation({
    mutationFn: (body: unknown) => api("/auth/" + mode, ok, body),
    onSuccess: async () => {
      if (mode === "forgot-password") return set({ mode: "reset-password" });
      await client.invalidateQueries({ queryKey: ["me"] });
      set({});
    },
  });
  if (q.isPending) return <Feedback />;
  if (q.isError) return <Feedback retry={() => q.refetch()} />;
  if (q.data) return <Dashboard user={q.data} />;
  return (
    <div className="narrow fields">
      <h1>{modes[mode]}</h1>
      <p>
        Use fictional details and a unique demo password. Try demo@example.com
        with Barcila26.
      </p>
      <form
        key={mode}
        onSubmit={(e) => {
          e.preventDefault();
          auth.mutate(Object.fromEntries(new FormData(e.currentTarget)));
        }}
      >
        {mode === "register" && (
          <label>
            Full name
            <input name="name" required minLength={2} maxLength={120} />
          </label>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            value={email}
            required
            onChange={(e) => change(e.target.value)}
          />
        </label>
        {mode !== "forgot-password" && (
          <>
            <label>
              Password · 8 characters minimum
              <input
                required
                name="password"
                type={visible ? "text" : "password"}
                minLength={8}
                autoComplete="off"
              />
            </label>
            <button
              className="under"
              type="button"
              onClick={() => toggle(!visible)}
            >
              {visible ? "Hide" : "Show"} password
            </button>
          </>
        )}
        {mode === "reset-password" && (
          <p>Demo reset link opened. Enter a new password for this session.</p>
        )}
        {auth.isError && (
          <p role="alert">
            {auth.error instanceof ApiError && auth.error.status === 409
              ? "Email already registered."
              : "Check your email and password or request a reset."}
          </p>
        )}
        <button disabled={auth.isPending} className="primary">
          {mode === "forgot-password" ? "Open demo reset link" : modes[mode]}
        </button>
      </form>
      {Object.keys(modes)
        .filter((k) => k !== mode && k !== "reset-password")
        .map((k) => (
          <button
            key={k}
            className="under"
            onClick={() => {
              auth.reset();
              set({ mode: k });
            }}
          >
            {modes[k]}
          </button>
        ))}
    </div>
  );
}
function Dashboard({ user }: { user: z.infer<typeof profile> }) {
  const client = useQueryClient();
  const [draft, edit] = useState(blank),
    [index, select] = useState(-1);
  const mutation = useMutation({
    mutationFn: async ({ path, body }: { path: string; body?: unknown }) =>
      body ? api(path, profile, body, undefined, "PATCH") : api(path, ok, {}),
    onSuccess: async (_, vars) => {
      if (vars.path.endsWith("logout"))
        client.removeQueries({ queryKey: ["orders"] });
      await client.invalidateQueries({ queryKey: ["me"] });
      if (
        vars.body &&
        typeof vars.body === "object" &&
        "addresses" in vars.body
      ) {
        edit(blank);
        select(-1);
      }
    },
  });
  const patch = (body: unknown) => mutation.mutate({ path: "/users/me", body });
  const orders = useQuery({
      queryKey: ["orders", user.email],
      queryFn: () => api("/orders", order.array()),
    }),
    products = useCatalog();
  return (
    <>
      <div className="spread">
        <h1>My account</h1>
        <button
          className="under"
          onClick={() => mutation.mutate({ path: "/auth/logout" })}
        >
          Sign out
        </button>
      </div>
      <p>
        {user.email} ·{" "}
        {user.verified ? (
          "Verified"
        ) : (
          <button
            className="under"
            onClick={() => mutation.mutate({ path: "/auth/verify" })}
          >
            Verify email with demo link
          </button>
        )}
      </p>
      <div role="status">
        {mutation.isError
          ? "Couldn’t save. Check the fields and retry."
          : mutation.isPending
            ? "Saving…"
            : mutation.isSuccess
              ? "Changes saved."
              : ""}
      </div>
      <div className="split">
        <div className="fields">
          <h2>Personal details</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              patch({ name: data.get("name"), updates: data.has("updates") });
            }}
          >
            <label>
              Full name
              <input
                required
                minLength={2}
                name="name"
                defaultValue={user.name}
              />
            </label>
            <label>
              <input
                name="updates"
                type="checkbox"
                defaultChecked={user.updates}
              />{" "}
              Collection updates
            </label>
            <button className="primary">Save settings</button>
          </form>
          <Link className="under" to="/wishlist">
            My wishlist
          </Link>
          <h2>Address book</h2>
          {user.addresses.map((a, i) => (
            <div key={i}>
              <p>{Object.values(a).join(", ")}</p>
              <button
                className="under"
                onClick={() => {
                  edit(a);
                  select(i);
                }}
              >
                Edit
              </button>
              <button
                className="under"
                onClick={() =>
                  patch({ addresses: user.addresses.filter((_, k) => i !== k) })
                }
              >
                Delete
              </button>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (address.safeParse(draft).success)
                patch({
                  addresses:
                    index < 0
                      ? [...user.addresses, draft]
                      : user.addresses.map((a, i) => (i === index ? draft : a)),
                });
            }}
          >
            <Address value={draft} onChange={edit} />
            <button
              className="primary"
              disabled={!address.safeParse(draft).success}
            >
              {index < 0 ? "Add address" : "Save address"}
            </button>
          </form>
        </div>
        <div>
          <h2>Order history</h2>
          {orders.data ? (
            orders.data.length ? (
              orders.data.map((o) => (
                <details key={o.id}>
                  <summary>
                    {o.id} · {money(o.total)}
                  </summary>
                  <p>
                    {new Date(o.date).toLocaleDateString()} · Tracking ·{" "}
                    {o.status}
                  </p>
                  {o.lines.map((l) => {
                    const p = products.data?.find((p) =>
                      p.variants.some((v) => v.sku === l.sku),
                    );
                    return (
                      <p key={l.sku}>
                        {p?.name || l.sku} × {l.qty}
                      </p>
                    );
                  })}
                </details>
              ))
            ) : (
              <p>No orders yet.</p>
            )
          ) : (
            <Feedback
              retry={orders.isError ? () => orders.refetch() : undefined}
            />
          )}
        </div>
      </div>
    </>
  );
}
export function Contact() {
  const send = useMutation({
    mutationFn: (data: unknown) => api("/contact", ok, data),
  });
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <label>
        Email
        <input type="email" name="email" required />
      </label>
      <label>
        Message
        <textarea name="message" minLength={2} maxLength={120} required />
      </label>
      <button className="primary" disabled={send.isPending}>
        Send demo message
      </button>
      <p role="status">
        {send.isSuccess
          ? "Message simulated. No email was sent."
          : send.isError
            ? "Please check your message and retry."
            : ""}
      </p>
    </form>
  );
}
