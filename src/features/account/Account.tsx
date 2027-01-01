import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import { api, money, useCatalog } from "../shop/model";
import { profile, ok, order, address } from "../shop/contracts";
import { Address } from "../shop/Checkout";
import { blank } from "../shop/checkoutDraft";
import { changeOrderSession } from "../shop/orderSubmission";
import { Feedback } from "../shop/Products";
import { ApiError } from "@/services/http";
import { z } from "zod";
const modes: Record<string, string> = {
  login: "Sign in",
  register: "Create account",
  "forgot-password": "Forgot password",
  "reset-password": "Reset password",
};

function PasswordField() {
  const [visible, setVisible] = useState(false);

  return (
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
        onClick={() => setVisible((previous) => !previous)}
      >
        {visible ? "Hide" : "Show"} password
      </button>
    </>
  );
}

// A transport failure can occur after the server has changed the session.
async function reconcileSession(client: QueryClient) {
  const user = await api("/users/me", profile.nullable()).catch(
    () => undefined,
  );
  if (user === undefined) return;
  changeOrderSession(client, user?.email ?? null);
  client.setQueryData(["me"], user);
  if (!user) client.removeQueries({ queryKey: ["orders"] });
}

export function Account() {
  const { key, search } = useLocation();
  const [email, change] = useState("");
  const q = useQuery({
    queryKey: ["me"],
    queryFn: () => api("/users/me", profile.nullable()),
    retry: false,
  });
  if (q.isPending) return <Feedback />;
  if (q.isError) return <Feedback retry={() => q.refetch()} />;
  if (q.data && new URLSearchParams(search).has("mode"))
    return <Navigate to="/account" replace />;
  if (q.data) return <Dashboard user={q.data} />;
  return <AccountForm key={key} email={email} change={change} />;
}

function AccountForm({
  email,
  change,
}: {
  email: string;
  change: (email: string) => void;
}) {
  const [params, set] = useSearchParams();
  const mode = params.get("mode") || "login";
  const client = useQueryClient();
  const recovery = useMutation({
    mutationFn: (body: { email: string }) =>
      api("/auth/forgot-password", ok, body),
  });
  const auth = useMutation({
    mutationFn: ({
      action,
      body,
    }: {
      action: string;
      body: Record<string, FormDataEntryValue>;
    }) => api("/auth/" + action, ok, body),
    onSuccess: async (_, { body }) => {
      changeOrderSession(client, String(body.email));
      await client.invalidateQueries({ queryKey: ["me"] });
    },
    onError: () => reconcileSession(client),
  });
  const submitting = mode === "forgot-password" ? recovery : auth;
  return (
    <div className="account-access fields">
      <span className="monogram" aria-hidden="true" />
      <h1>{modes[mode]}</h1>
      <p>
        Use fictional details and a unique demo password. Try demo@example.com
        with Barcila26.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (submitting.isPending) return;
          if (mode === "forgot-password") {
            // This callback belongs to the current form visit. Leaving the
            // form removes its observer, including on browser Back/Forward.
            recovery.mutate(
              { email },
              {
                onSuccess: () => set({ mode: "reset-password" }),
              },
            );
            return;
          }
          auth.mutate({
            action: mode,
            body: Object.fromEntries(new FormData(e.currentTarget)),
          });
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
        {mode !== "forgot-password" && <PasswordField />}
        {mode === "reset-password" && (
          <p>Demo reset link opened. Enter a new password for this session.</p>
        )}
        {submitting.isError && (
          <p role="alert">
            {submitting.error instanceof ApiError &&
            submitting.error.status === 409
              ? "Email already registered."
              : "Check your email and password or request a reset."}
          </p>
        )}
        <button disabled={submitting.isPending} className="primary">
          {mode === "forgot-password" ? "Open demo reset link" : modes[mode]}
        </button>
      </form>
      {Object.keys(modes)
        .filter((k) => k !== mode && k !== "reset-password")
        .map((k) => (
          <button key={k} className="under" onClick={() => set({ mode: k })}>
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
      if (vars.path.endsWith("logout")) {
        changeOrderSession(client, null);
        client.removeQueries({ queryKey: ["orders"] });
      }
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
    onError: (_, vars) => {
      if (vars.path.endsWith("logout")) return reconcileSession(client);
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
