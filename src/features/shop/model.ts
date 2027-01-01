import { z } from "zod";
import { brand } from "@/app/config";
import { request } from "@/services/http";
import { ready } from "@/services/ready";
import { useQuery } from "@tanstack/react-query";
const detailImage = z.string().regex(/^\/images\/details\/[\w-]+\.webp$/);
export const variant = z.object({
  sku: z.string(),
  color: z.string(),
  size: z.string(),
  price: z.number().int().positive(),
  stock: z.number().int().nonnegative(),
  image: z.string().regex(/^\/images\/[\w-]+\.webp$/),
  views: z
    .object({ front: detailImage, back: detailImage, detail: detailImage })
    .optional(),
});
export const product = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  department: z.string(),
  description: z.string(),
  material: z.string(),
  care: z.string(),
  price: z.number(),
  sales: z.number(),
  rating: z.number(),
  reviews: z.number(),
  related: z.array(z.string()),
  variants: z.array(variant).min(1),
  preferredSku: z.string().optional(),
});
export type Product = z.infer<typeof product>;
export type Variant = z.infer<typeof variant>;

export function preferredVariant(p: Product) {
  return p.variants.find((v) => v.sku === p.preferredSku) ?? p.variants[0];
}

// The demo catalog lists products in order of arrival, oldest first.
export function newestFirst(
  catalog: readonly Product[],
  matches: readonly Product[] = catalog,
) {
  const byId = new Map(matches.map((p) => [p.id, p]));
  return catalog
    .slice()
    .reverse()
    .flatMap(({ id }) => {
      const match = byId.get(id);
      return match ? [match] : [];
    });
}

export function productUrl(id: string, color: string) {
  return "/products/" + id + "?" + new URLSearchParams({ color });
}
export const line = z.object({
  sku: z.string(),
  qty: z.number().int().positive(),
});
export type Line = z.infer<typeof line>;
export const money = (n: number) =>
  new Intl.NumberFormat(brand.locale, {
    style: "currency",
    currency: brand.currency,
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export async function api<T>(
  url: string,
  schema: z.ZodType<T>,
  body?: unknown,
  signal?: AbortSignal,
  method = body ? "POST" : "GET",
) {
  if (!(await ready)) throw Error("Offline");
  return request(url, schema, {
    method,
    signal,
    body: body ? JSON.stringify(body) : undefined,
  });
}
export function useCatalog() {
  return useQuery({
    queryKey: ["products"],
    queryFn: ({ signal }) =>
      api("/products", z.array(product), undefined, signal),
    staleTime: 60000,
    retry: 1,
  });
}
export function totals(products: Product[], lines: Line[], percent: number) {
  const items = lines.map((l) => {
    const p = products.find((p) => p.variants.some((v) => v.sku === l.sku));
    const v = p?.variants.find((v) => v.sku === l.sku);
    return { ...l, p, v };
  });
  const invalid = items.some(
    (i) => !i.v || i.qty > i.v.stock || !line.safeParse(i).success,
  );
  const subtotal = items.reduce((sum, i) => sum + (i.v?.price ?? 0) * i.qty, 0);
  const discount = Math.round((subtotal * percent) / 100),
    shipping = subtotal > 15000 || !subtotal ? 0 : 800;
  return {
    items,
    invalid,
    subtotal,
    discount,
    shipping,
    total: subtotal - discount + shipping,
  };
}
