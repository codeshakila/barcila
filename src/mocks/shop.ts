import { http, HttpResponse, delay } from "msw";
import { z } from "zod";
import { apiBase as base } from "@/app/config";
import { catalog } from "./catalog";
import { filterProducts, totals } from "@/features/shop/model";
import { guestHandlers } from "./guest";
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
const current = () => sessionStorage.getItem("bc-session");
const key = (email: string) => "bc-person:" + email;
function person(email = current()) {
  if (!email) return null;
  return profile
    .nullable()
    .parse(JSON.parse(sessionStorage.getItem(key(email)) || "null"));
}
function store(data: z.infer<typeof profile>) {
  sessionStorage.setItem(key(data.email), JSON.stringify(data));
}
const demo = "demo@example.com";
if (!person(demo))
  store({
    name: "Sam Lee",
    email: demo,
    addresses: [],
    updates: false,
    verified: true,
  });
import { remember, matches } from "./credentials";
const credentials = z.object({
  email: z.email(),
  password: z.string().min(8),
  name: field.optional(),
});
const orderKey = () => "bc-orders:" + current();
function orders() {
  return order
    .array()
    .parse(JSON.parse(sessionStorage.getItem(orderKey()) || "[]"));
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
    if (sessionStorage.getItem("bc-fail-search")) return fail(503);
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
  http.get(base + "/users/me", () => HttpResponse.json(person())),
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
      sessionStorage.removeItem("bc-session");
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
      sessionStorage.setItem("bc-reset", email);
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
      if (sessionStorage.getItem("bc-reset") !== email || !person(email))
        return fail();
      await remember(email, password);
      sessionStorage.removeItem("bc-reset");
    } else if (action !== "login" || !(await matches(email, password)))
      return fail(401);
    sessionStorage.setItem("bc-session", email);
    return success();
  }),
  http.get(base + "/orders", () => (current() ? json(orders()) : fail(401))),
  http.get(base + "/orders/:id", ({ params }) => {
    if (!current()) return fail(401);
    const o = orders().find((o) => o.id === params.id);
    return o ? json(o) : fail(404);
  }),
  http.post(base + "/orders", async ({ request }) => {
    await delay(350);
    const parsed = checkout.safeParse(await request.json());
    if (!parsed.success) return fail();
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
      id: "BC" + Date.now(),
      date: new Date().toISOString(),
      status: "Preparing for dispatch",
      lines,
      total: summary.total,
    };
    if (current())
      sessionStorage.setItem(orderKey(), JSON.stringify([item, ...orders()]));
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
