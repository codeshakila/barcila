import { test, expect } from "vitest";
import { catalog } from "@/mocks/catalog";
import { filterProducts, totals } from "./model";
import { add, useShop } from "./store";
test("variant filters must match the same SKU", () => {
  expect(
    filterProducts(
      catalog,
      new URLSearchParams("color=Ivory&size=XL&stock=yes"),
    ),
  ).toHaveLength(0);
});
test("duplicate items merge up to stock and totals stay in cents", () => {
  const v = catalog[0].variants[0];
  expect(add(v, 1)).toBe(true);
  expect(add(v, 2)).toBe(true);
  expect(add(v, 1)).toBe(false);
  expect(totals(catalog, useShop.getState().bag, 10)).toMatchObject({
    discount: 4752,
    shipping: 0,
    total: 42768,
    invalid: false,
  });
  expect(totals(catalog, [{ sku: v.sku, qty: -1 }], 0).invalid).toBe(true);
});
