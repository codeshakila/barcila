import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Line, Variant } from "./model";
type Data = {
  bag: Line[];
  saved: string[];
  recent: string[];
  terms: string[];
  coupon: string;
};
const empty: Data = { bag: [], saved: [], recent: [], terms: [], coupon: "" };
export const useShop = create<Data>()(
  persist(() => empty, { name: "barcila-guest-v1" }),
);
export const update = useShop.setState;
export function save(id: string) {
  update(({ saved }) => ({
    saved: saved.includes(id) ? saved.filter((x) => x !== id) : [id, ...saved],
  }));
}
export function add(v: Variant, qty: number) {
  const { bag } = useShop.getState();
  const count = (bag.find((l) => l.sku === v.sku)?.qty || 0) + qty;
  if (!Number.isInteger(qty) || qty < 1 || count > v.stock) return false;
  update({
    bag: [{ sku: v.sku, qty: count }, ...bag.filter((l) => l.sku !== v.sku)],
  });
  return true;
}
