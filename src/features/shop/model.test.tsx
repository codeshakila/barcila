import { test, expect } from "vitest";
import { catalog } from "@/mocks/catalog";
import { preferredVariant, totals } from "./model";
import { filterProducts } from "./search";
import { add, useShop } from "./store";
import { autumnLook, edits, selectPieces } from "./collections";
import { editDraft, useCheckoutDraft } from "./checkoutDraft";

function search(q: string, filters: Record<string, string> = {}) {
  return filterProducts(catalog, new URLSearchParams({ q, ...filters }));
}

test.each(["black blazer", "  BlAZer   BLACK ", "Men’s black blazers"])(
  "searches across department, category and variant for %s",
  (q) => {
    const results = search(q);
    expect(results.map((p) => p.name)).toEqual(["Classic Suit Jacket"]);
    expect(preferredVariant(results[0]).color).toBe("Black");
  },
);

test("gender terms stay distinct and name, material and color combine in any order", () => {
  for (const department of ["Women", "Men"]) {
    expect(search(department)).toEqual(
      catalog.filter((p) => p.department === department),
    );
  }
  const [dress] = search("ivory women's dress viscose");
  expect(preferredVariant(dress)).toMatchObject({
    color: "Ivory",
    price: 19800,
  });
  expect(search("pique polo").map((p) => p.name)).toEqual(["Piqué Polo"]);
  expect(search("women black blazer")).toHaveLength(0);
  expect(search("ivory dress", { max: "160" })).toHaveLength(0);
  expect(search("ivory dress", { color: "Espresso" })).toHaveLength(0);
  expect(search("ivory dress", { stock: "yes", size: "XL" })).toHaveLength(0);
});

test("a matching SKU does not reorder the catalog variants", () => {
  const [dress] = search("ivory dress", { size: "M" });
  expect(preferredVariant(dress)).toMatchObject({
    color: "Ivory",
    price: 19800,
    size: "M",
  });
  expect(dress.variants).toBe(catalog.find((p) => p.id === dress.id)?.variants);
});

test("the outfit omits a missing color rather than substituting another", () => {
  const incomplete = catalog.map((p) => ({
    ...p,
    variants: p.variants.filter((v) => v.color !== "White"),
  }));
  expect(selectPieces(incomplete, autumnLook).map((p) => p.id)).not.toContain(
    "rib-tank",
  );
  const unavailable = catalog.map((p) => ({
    ...p,
    variants: p.variants.map((v) => ({ ...v, stock: 0 })),
  }));
  expect(selectPieces(unavailable, autumnLook)).toHaveLength(0);
});

test("Newest follows catalog order across curated collections and preserves their variants", () => {
  const newest = search("", { sort: "new", stock: "yes" });
  expect(newest[0].id).toBe("slim-buckle-belt");

  for (const [collection, edit] of edits) {
    const featured = search("", { collection });
    expect(featured.map((p) => p.id)).toEqual(edit.pieces.map(({ id }) => id));
    const byId = new Map(featured.map((p) => [p.id, p]));
    const expected = newest.flatMap(({ id }) => {
      const piece = byId.get(id);
      return piece ? [piece] : [];
    });
    const firstSkus = (pieces: typeof featured) =>
      pieces.map((p) => preferredVariant(p).sku);
    expect(firstSkus(search("", { collection, sort: "new" }))).toEqual(
      firstSkus(expected),
    );
  }

  const autumnBags = search("", {
    collection: "autumn",
    category: "Bags",
    sort: "new",
  });
  expect(autumnBags.map((p) => [p.id, preferredVariant(p).color])).toEqual([
    ["crescent-shoulder-bag", "Oxblood"],
  ]);
});

test("price filters use inclusive cent boundaries and reject invalid bounds", () => {
  const maxPrice = (max: string) => search("espresso dress", { max });
  expect(maxPrice("158.40").map((p) => preferredVariant(p).price)).toEqual([
    15840,
  ]);
  expect(maxPrice("158.39")).toHaveLength(0);
  expect(
    search("espresso dress", { min: "158.40", max: "158.40" }),
  ).toHaveLength(1);
  expect(
    search("espresso dress", { min: "158.41", max: "158.40" }),
  ).toHaveLength(0);
  expect(maxPrice("")).toHaveLength(1);
  for (const invalid of [
    "0",
    "158.401",
    "-1",
    "Infinity",
    "hello",
    "9999999999999999999",
  ]) {
    expect(maxPrice(invalid)).toHaveLength(0);
  }
});

test("variant filters must match the same SKU", () => {
  expect(
    filterProducts(
      catalog,
      new URLSearchParams("color=Ivory&size=XL&stock=yes"),
    ),
  ).toHaveLength(0);
});
test("duplicate items merge up to stock and totals stay in cents", async () => {
  useShop.setState({ bag: [] });
  const v = catalog[0].variants[0];
  expect(await add(v, 1)).toBe(true);
  expect(await add(v, 2)).toBe(true);
  expect(await add(v, 1)).toBe(false);
  expect(totals(catalog, useShop.getState().bag, 10)).toMatchObject({
    discount: 4752,
    shipping: 0,
    total: 42768,
    invalid: false,
  });
  expect(totals(catalog, [{ sku: v.sku, qty: -1 }], 0).invalid).toBe(true);
});

test("clears the in-memory checkout draft when the last line is removed", () => {
  useShop.setState({ bag: [{ sku: catalog[0].variants[0].sku, qty: 1 }] });
  editDraft({ step: 1, email: "guest@example.com" });
  useShop.setState({ bag: [] });
  expect(useCheckoutDraft.getState()).toMatchObject({ step: 0, email: "" });
});
