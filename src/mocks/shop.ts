import { http, HttpResponse, delay } from "msw";
import { z } from "zod";
import { apiBase as base } from "@/app/config";
import { catalog } from "./catalog";
import { totals } from "@/features/shop/model";
import { filterProducts } from "@/features/shop/search";
import { guestHandlers } from "./guest";
import { SessionStorageError, sessionStore } from "@/services/sessionStorage";
import {
  address,
  profile,
  checkout,
  order,
  field,
} from "@/features/shop/contracts";
const fail = (status = 422) => HttpResponse.json({ error: true }, { status });
const json = (value: unknown) => HttpResponse.json(value as object);
const success = () => json({ ok: true });
const current = () => sessionStore.get("bc-session");
const key = (email: string) => "bc-person:" + email;
const demo = "demo@example.com";
const demoProfile: z.infer<typeof profile> = {
  name: "Sam Lee",
  email: demo,
  addresses: [],
  updates: false,
  verified: true,
};
function person(email = current()) {
  if (!email) return null;
  const saved = sessionStore.get(key(email));
  return saved
    ? profile.parse(JSON.parse(saved))
    : email === demo
      ? { ...demoProfile, addresses: [] }
      : null;
}
function store(data: z.infer<typeof profile>) {
  sessionStore.set(key(data.email), JSON.stringify(data));
}
import { remember, matches } from "./credentials";
const credentials = z.object({
  email: z.email(),
  password: z.string().min(8),
  name: field.optional(),
});
const orderKey = () => "bc-orders:" + current();
// Keep the receipt and replay data in one sessionStorage write. Orders from
// earlier versions of the demo have no submission metadata.
const storedOrder = order.extend({
  submission: z.object({ key: z.uuid(), fingerprint: z.string() }).optional(),
});
function orders(scope = orderKey()) {
  return storedOrder.array().parse(JSON.parse(sessionStore.get(scope) || "[]"));
}
function submissionKey(request: Request) {
  return z.uuid().safeParse(request.headers.get("Idempotency-Key"));
}
async function fingerprint(data: z.infer<typeof checkout>) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}
const discount = (code: string) => (code === "AUTUMN10" ? 10 : 0);
export const handlers = [
  ...guestHandlers,
  http.get(base + "/addresses", () => {
    const user = person();
    return user ? json(user.addresses) : fail(401);
  }),
  http.post(base + "/addresses", async ({ request }) => {
    const user = person();
    if (!user) return fail(401);
    const a = address.safeParse(await request.json());
    if (!a.success) return fail();
    user.addresses.push(a.data);
    store(user);
    return json(user.addresses);
  }),
  http.all(base + "/addresses/:id", async ({ params, request }) => {
    const user = person();
    if (!user) return fail(401);
    const i = Number(params.id);
    if (!user.addresses[i]) return fail(404);
    if (request.method === "DELETE") user.addresses.splice(i, 1);
    else if (request.method === "PATCH") {
      const a = address.partial().safeParse(await request.json());
      if (!a.success) return fail();
      user.addresses[i] = { ...user.addresses[i], ...a.data };
    } else return fail(405);
    store(user);
    return json(user.addresses);
  }),
  http.get(base + "/products", async ({ request }) => {
    await delay(120);
    const params = new URL(request.url).searchParams;
    return json(filterProducts(catalog, params));
  }),
  http.get(base + "/categories", () =>
    json([...new Set(catalog.map((p) => p.category))]),
  ),
  http.get(base + "/categories/:category/products", ({ params }) =>
    json(catalog.filter((p) => p.category === params.category)),
  ),
  http.get(base + "/products/:id", ({ params }) => {
    const p = catalog.find((p) => p.id === params.id);
    return p ? json(p) : fail(404);
  }),
  http.get(base + "/products/:id/reviews", ({ params }) => {
    const p = catalog.find((p) => p.id === params.id);
    return p
      ? json([
          {
            name: "Jo",
            stars: 5,
            text:
              "The " +
              p.material.toLowerCase() +
              " finish looks beautiful in daylight.",
          },
          {
            name: "Alex",
            stars: p.rating === 5 ? 5 : 4,
            text: "The proportions match the photos. Arrived carefully packed.",
          },
        ])
      : fail(404);
  }),
  http.get(base + "/search", async ({ request }) => {
    await delay(180);
    // The test switch is optional. Search itself does not need storage.
    let simulateFailure: string | null = null;
    try {
      simulateFailure = sessionStore.get("bc-fail-search");
    } catch (error) {
      if (!(error instanceof SessionStorageError)) throw error;
    }
    if (simulateFailure) return fail(503);
    const params = new URL(request.url).searchParams;
    const list = filterProducts(catalog, params),
      limit = Math.max(1, Math.min(40, Number(params.get("limit")) || 12)),
      start = Math.max(0, (Number(params.get("page")) || 1) - 1) * limit;
    return json({
      products: list.slice(start, start + limit),
      count: list.length,
    });
  }),
  http.post(base + "/coupons/validate", async ({ request }) => {
    const body = z.object({ code: z.string() }).safeParse(await request.json());
    return json({ percent: body.success ? discount(body.data.code) : 0 });
  }),
  http.get(base + "/users/me", () => {
    try {
      return HttpResponse.json(person());
    } catch (error) {
      if (error instanceof SessionStorageError) return fail(503);
      throw error;
    }
  }),
  http.patch(base + "/users/me", async ({ request }) => {
    const user = person();
    if (!user) return fail(401);
    const patch = profile
      .pick({ name: true, addresses: true, updates: true })
      .partial()
      .safeParse(await request.json());
    if (!patch.success) return fail();
    const next = { ...user, ...patch.data };
    store(next);
    return json(next);
  }),
  http.post(base + "/auth/:action", async ({ request, params }) => {
    await delay(220);
    const action = params.action;
    if (action === "logout") {
      sessionStore.remove("bc-session");
      return success();
    }
    if (action === "verify") {
      const user = person();
      if (!user) return fail(401);
      store({ ...user, verified: true });
      return success();
    }
    const body = await request.json();
    if (action === "forgot-password") {
      const email = z.object({ email: z.email() }).parse(body).email;
      sessionStore.set("bc-reset", email);
      return success();
    }
    const result = credentials.safeParse(body);
    if (!result.success) return fail();
    const { email, password, name } = result.data;
    if (action === "register") {
      if (!name || person(email)) return fail(409);
      store({ email, name, addresses: [], verified: false, updates: false });
      await remember(email, password);
    } else if (action === "reset-password") {
      if (sessionStore.get("bc-reset") !== email || !person(email))
        return fail();
      await remember(email, password);
      sessionStore.remove("bc-reset");
    } else if (action !== "login" || !(await matches(email, password)))
      return fail(401);
    sessionStore.set("bc-session", email);
    return success();
  }),
  http.get(base + "/orders", () =>
    current() ? json(order.array().parse(orders())) : fail(401),
  ),
  http.get(base + "/orders/attempt", ({ request }) => {
    const key = submissionKey(request);
    if (!key.success) return fail(400);
    const found = orders().find((o) => o.submission?.key === key.data);
    return HttpResponse.json(found ? order.parse(found) : null, {
      headers: { "Cache-Control": "no-store" },
    });
  }),
  http.get(base + "/orders/:id", ({ params }) => {
    if (!current()) return fail(401);
    const o = orders().find((o) => o.id === params.id);
    return o ? json(order.parse(o)) : fail(404);
  }),
  http.post(base + "/orders", async ({ request }) => {
    const scope = orderKey();
    const key = submissionKey(request);
    if (!key.success) return fail(400);
    const parsed = checkout.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return fail();
    const submission = {
      key: key.data,
      fingerprint: await fingerprint(parsed.data),
    };
    await delay(350);
    // No awaits between checking and committing, even for concurrent replays.
    const history = orders(scope);
    const prior = history.find((o) => o.submission?.key === key.data);
    if (prior)
      return prior.submission?.fingerprint === submission.fingerprint
        ? json(order.parse(prior))
        : fail(409);
    const { lines, coupon, payment } = parsed.data;
    if (payment === "Demo declined") return fail(402);
    const percent = discount(coupon),
      summary = totals(catalog, lines, percent);
    if (
      summary.invalid ||
      new Set(lines.map((l) => l.sku)).size !== lines.length ||
      (coupon && !percent)
    )
      return fail();
    const item = {
      id:
        "BC" +
        crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase(),
      date: new Date().toISOString(),
      status: "Preparing for dispatch",
      lines,
      total: summary.total,
    };
    sessionStore.set(
      scope,
      JSON.stringify([{ ...item, submission }, ...history]),
    );
    return json(item);
  }),
  http.post(base + "/contact", async ({ request }) =>
    z
      .object({ email: z.email(), message: field })
      .safeParse(await request.json()).success
      ? success()
      : fail(),
  ),
];
