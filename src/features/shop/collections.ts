import type { Product } from "./model";

export const autumnLook = [
  { id: "single-button-blazer", color: "Espresso" },
  { id: "rib-tank", color: "White" },
  { id: "wide-leg-trousers", color: "Camel" },
  { id: "slim-buckle-belt", color: "Espresso" },
];

export type Piece = (typeof autumnLook)[number];
type Collection = { title: string; caption?: string; pieces: Piece[] };

export const edits = new Map<string, Collection>([
  [
    "autumn",
    {
      title: "The Autumn Edit",
      pieces: [
        ...autumnLook,
        { id: "cable-knit-sweater", color: "Camel" },
        { id: "belted-trench-coat", color: "Ivory" },
        { id: "crescent-shoulder-bag", color: "Oxblood" },
        { id: "block-heel-boots", color: "Burgundy" },
      ],
    },
  ],
  [
    "modern-forms",
    {
      title: "Men",
      caption: "Modern Forms",
      pieces: [
        { id: "zip-bomber-jacket", color: "Black" },
        { id: "merino-crew-sweater", color: "Ivory" },
        { id: "straight-suit-trousers", color: "Espresso" },
        { id: "classic-suit-jacket", color: "Black" },
        { id: "brushed-oxford-shirt", color: "Ivory" },
        { id: "long-wool-overcoat", color: "Grey" },
        { id: "straight-denim-jeans", color: "Black" },
        { id: "penny-loafers", color: "Espresso" },
      ],
    },
  ],
  [
    "in-oxblood",
    {
      title: "Accessories",
      caption: "In Oxblood",
      pieces: [
        { id: "crescent-shoulder-bag", color: "Oxblood" },
        { id: "bucket-hat", color: "Burgundy" },
        { id: "slim-buckle-belt", color: "Espresso" },
        { id: "studio-backpack", color: "Burgundy" },
      ],
    },
  ],
]);

export function selectPieces(products: Product[], pieces: Piece[]) {
  const byId = new Map(products.map((product) => [product.id, product]));
  return pieces.flatMap(({ id, color }) => {
    const product = byId.get(id);
    if (!product) return [];
    const selected = product.variants.find(
      (v) => v.color === color && v.stock > 0,
    );
    return selected ? [{ ...product, preferredSku: selected.sku }] : [];
  });
}
