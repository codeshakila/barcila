import {
  newestFirst,
  preferredVariant,
  type Product,
  type Variant,
} from "./model";
import { edits, selectPieces } from "./collections";
import { priceFilterCents } from "./priceFilter";

function words(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/['’]s\b/g, "")
      .replace(/\b(women|men)s\b/g, "$1")
      .replace(/\bt[\s-]?shirts?\b/g, "tshirt")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

function matchesWord(word: string, term: string) {
  return (
    word.startsWith(term) || (term.endsWith("s") && word === term.slice(0, -1))
  );
}

function matchingVariant(params: URLSearchParams, collection: boolean) {
  const color = params.get("color");
  const size = params.get("size");
  const available = collection || params.get("stock") === "yes";
  const min = priceFilterCents(params.get("min"));
  const max = priceFilterCents(params.get("max"));
  if (min === null || max === null) return () => false;
  return (v: Variant) =>
    (!color || v.color === color) &&
    (!size || v.size === size) &&
    (!available || v.stock > 0) &&
    v.price >= (min ?? 0) &&
    v.price <= (max ?? Infinity);
}

export function filterProducts(products: Product[], params: URLSearchParams) {
  const collection = params.get("collection");
  const edit = edits.get(collection ?? "");
  if (collection && !edit) return [];
  const source = edit ? selectPieces(products, edit.pieces) : products;
  const terms = words(params.get("q") ?? "");
  const department = params.get("department");
  const category = params.get("category");
  const eligible = matchingVariant(params, !!edit);
  const results: Product[] = [];
  for (const product of source) {
    const accessory = ["Bags", "Accessories"].includes(product.category);
    if (
      department &&
      department !== product.department &&
      !(department === "Accessories" && accessory)
    )
      continue;
    if (category && product.category !== category) continue;
    const tokens = terms.length
      ? words(
          [
            product.name,
            product.category,
            product.department,
            product.material,
            product.description,
            accessory ? "accessories" : "",
          ].join(" "),
        )
      : [];
    const colorTerms = terms.filter(
      (term) => !tokens.some((token) => matchesWord(token, term)),
    );

    // All filters must match one SKU. Preserve the catalog order of variants.
    const matches = (v: Variant) => {
      if (!eligible(v)) return false;
      if (!colorTerms.length) return true;
      const colors = words(v.color);
      return colorTerms.every((term) =>
        colors.some((token) => matchesWord(token, term)),
      );
    };
    const preferred = preferredVariant(product);
    const match = matches(preferred)
      ? preferred
      : (product.variants.find(
          (v) => v.color === preferred.color && matches(v),
        ) ?? product.variants.find(matches));
    if (!match) continue;
    results.push(
      match === preferred
        ? product
        : {
            ...product,
            preferredSku: match.sku,
          },
    );
  }
  switch (params.get("sort")) {
    case "low":
      return results.sort(
        (a, b) => preferredVariant(a).price - preferredVariant(b).price,
      );
    case "high":
      return results.sort(
        (a, b) => preferredVariant(b).price - preferredVariant(a).price,
      );
    case "popular":
      return results.sort((a, b) => b.sales - a.sales);
    case "new":
      return newestFirst(products, results);
    default:
      return results;
  }
}
