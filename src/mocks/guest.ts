import { http, HttpResponse } from "msw";
import { z } from "zod";
import { apiBase } from "@/app/config";
import { add, rememberColor, useShop, update } from "@/features/shop/store";
import {
  orderLocked,
  useOrderSubmission,
} from "@/features/shop/orderSubmission";
import { line } from "@/features/shop/model";
import { catalog } from "./catalog";
const state = useShop.getState;
const cart = () => HttpResponse.json(state().bag);
const wishlist = () => HttpResponse.json(state().saved.map(({ id }) => id));
const invalid = () =>
  HttpResponse.json({ error: "Invalid item or stock limit" }, { status: 422 });
const variants = catalog.flatMap((p) => p.variants);
const locked = () => orderLocked(useOrderSubmission.getState());
const busy = () =>
  HttpResponse.json({ error: "Order in progress" }, { status: 409 });
export const guestHandlers = [
  http.get(apiBase + "/cart", cart),
  http.post(apiBase + "/cart/items", async ({ request }) => {
    const item = line.safeParse(await request.json());
    if (locked()) return busy();
    if (!item.success) return invalid();
    const v = variants.find((v) => v.sku === item.data.sku);
    return v && (await add(v, item.data.qty)) ? cart() : invalid();
  }),
  http.patch(apiBase + "/cart/items/:sku", async ({ request, params }) => {
    const result = line.pick({ qty: true }).safeParse(await request.json());
    if (locked()) return busy();
    const v = variants.find((v) => v.sku === params.sku);
    if (!result.success || !v || result.data.qty > v.stock) return invalid();
    let found = false;
    await update(({ bag }) => {
      found = bag.some((item) => item.sku === params.sku);
      if (!found) return;
      return {
        bag: bag.map((item) =>
          item.sku === params.sku ? { ...item, qty: result.data.qty } : item,
        ),
      };
    });
    return found ? cart() : invalid();
  }),
  http.delete(apiBase + "/cart/items/:sku", async ({ params }) => {
    if (locked()) return busy();
    await update(({ bag }) => ({
      bag: bag.filter((item) => item.sku !== params.sku),
    }));
    return cart();
  }),
  http.get(apiBase + "/wishlist", wishlist),
  http.post(apiBase + "/wishlist", async ({ request }) => {
    const item = z
      .object({ id: z.string(), color: z.string().optional() })
      .safeParse(await request.json());
    if (!item.success) return invalid();
    const { id, color } = item.data;
    const p = catalog.find((p) => p.id === id);
    if (
      !p ||
      (color !== undefined && !p.variants.some((v) => v.color === color))
    )
      return invalid();
    await update(({ saved }) => {
      if (color === undefined && saved.some((entry) => entry.id === id)) return;
      return { saved: rememberColor(saved, item.data) };
    });
    return wishlist();
  }),
  http.delete(apiBase + "/wishlist/:id", async ({ params }) => {
    await update(({ saved }) => ({
      saved: saved.filter(({ id }) => id !== params.id),
    }));
    return wishlist();
  }),
];
