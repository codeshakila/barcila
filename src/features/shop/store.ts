import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Line, Variant } from "./model";
type Data = {
  bag: Line[];
  saved: string[];
  recent: string[];
  terms: string[];
  coupon: string;
};
const empty: Data = { bag: [], saved: [], recent: [], terms: [], coupon: "" };
// Browsing can continue in memory. Checkout also needs the synchronous
// write result returned by persist's setState before releasing a receipt.
const storage = createJSONStorage<Data>(() => ({
  getItem(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  },
  removeItem(key) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  },
}));
export const useShop = create<Data>()(
  persist(() => empty, { name: "barcila-guest-v1", storage }),
);
export const update = useShop.setState;
export function clearPurchasedBag() {
  return update({ bag: [], coupon: "" }) === true;
}
export function save(id: string) {
  update(({ saved }) => ({
    saved: saved.includes(id) ? saved.filter((x) => x !== id) : [id, ...saved],
  }));
}
export function quantityInBag(bag: Line[], sku: string) {
  return bag.find((line) => line.sku === sku)?.qty ?? 0;
}

export function add(v: Variant, qty: number) {
  const { bag } = useShop.getState();
  const count = quantityInBag(bag, v.sku) + qty;
  if (!Number.isInteger(qty) || qty < 1 || count > v.stock) return false;
  update({
    bag: [{ sku: v.sku, qty: count }, ...bag.filter((l) => l.sku !== v.sku)],
  });
  return true;
}
