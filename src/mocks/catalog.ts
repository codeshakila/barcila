import type { Product } from "@/features/shop/model";
const rows = [
  "Column Maxi Dress|Dresses|198|Viscose|A fitted waist opens into a full ankle-length skirt.",
  "Point Collar Shirt|Shirts|98|Cotton|A crisp collar and curved hem frame a relaxed cut.",
  "Everyday Crew Tee|T-shirts|45|Cotton|A compact crew neck with a soft drape through the body.",
  "Wide Leg Trousers|Trousers|138|Wool|Deep front pleats fall into a wide full-length leg.",
  "Single Button Blazer|Blazers|245|Wool|A sculpted waist and fine lapels sharpen the silhouette.",
  "Cable Knit Sweater|Knitwear|155|Wool|Raised cables run down the sleeves and body.",
  "Belted Trench Coat|Outerwear|295|Cotton|Storm flaps and a tie belt define a long double-breasted cut.",
  "Bow Ballet Flats|Shoes|145|Leather|A rounded toe finished with a narrow tied bow.",
  "Crescent Shoulder Bag|Bags|185|Leather|A curved shoulder strap meets a softly folded body.",
  "Silk Neckerchief|Accessories|55|Silk|A light square scarf with a fluid satin finish.",
  "Brushed Oxford Shirt|Shirts|110|Cotton|A soft collar and rounded hem for layering over a tee.",
  "Piqué Polo|T-shirts|75|Cotton|A ribbed collar and short placket in textured piqué.",
  "Straight Suit Trousers|Trousers|145|Wool|Pressed creases and a clean waistband give a straight line.",
  "Classic Suit Jacket|Blazers|268|Wool|Notched lapels with a lightly structured shoulder.",
  "Merino Crew Sweater|Knitwear|128|Wool|A fine gauge knit with a narrow rib at the neck.",
  "Zip Bomber Jacket|Outerwear|230|Cotton|A cropped blouson with ribbed cuffs and a full zip.",
  "Penny Loafers|Shoes|179|Leather|A low heel and hand-finished apron seam.",
  "Crossbody Satchel|Bags|175|Leather|A wide flap and adjustable strap for daily use.",
  "Canvas Cap|Accessories|48|Cotton|A curved peak with a six-panel crown.",
  "Straight Denim Jeans|Trousers|118|Cotton|A straight five-pocket cut in sturdy denim.",
  "Tie Wrap Dress|Dresses|168|Viscose|A crossover neckline with a side tie and long sleeves.",
  "Pleated Midi Skirt|Skirts|125|Viscose|Fine sunray pleats open as you move.",
  "Short Knit Cardigan|Knitwear|139|Wool|A neat button front and high ribbed hem.",
  "Fluid Blouse|Shirts|118|Silk|A soft point collar and gently gathered cuffs.",
  "Rib Tank|T-shirts|42|Cotton|A close fit with narrow shoulder straps.",
  "Relaxed Shorts|Shorts|89|Linen|Soft pleats and a high rise with a loose leg.",
  "Cropped Zip Jacket|Outerwear|325|Leather|A compact shape with a straight hem and silver zip.",
  "Block Heel Boots|Shoes|215|Leather|A tapered toe with a low stacked heel.",
  "Market Tote|Bags|210|Leather|A wide opening and twin handles for carrying over the shoulder.",
  "Bucket Hat|Accessories|58|Cotton|A softly angled brim with tonal stitching.",
  "Linen Resort Shirt|Shirts|125|Linen|An airy weave and relaxed shoulders for warm days.",
  "Boxy Crew Tee|T-shirts|54|Cotton|A broad sleeve and straight body in heavyweight jersey.",
  "Utility Cargo Pants|Trousers|125|Cotton|Side pockets and a relaxed thigh in washed twill.",
  "Double Breasted Blazer|Blazers|285|Wool|Peak lapels and a broad overlapping front.",
  "V Neck Cardigan|Knitwear|150|Wool|A deep opening framed by a broad ribbed band.",
  "Long Wool Overcoat|Outerwear|365|Wool|A calf-length coat with a back vent and deep lapels.",
  "Court Sneakers|Shoes|135|Cotton|Canvas uppers on a low rubber sole.",
  "Studio Backpack|Bags|165|Cotton|A zipped front compartment and padded straps.",
  "Slim Buckle Belt|Accessories|78|Leather|A smooth strap with a brushed metal buckle.",
  "City Shorts|Shorts|98|Linen|A tailored knee-length cut with slanted pockets.",
];
const ids = rows.map((row) =>
  row
    .split("|")[0]
    .toLowerCase()
    .replace(/[^a-z]+/g, "-"),
);
// Append campaign colors so previously saved SKU indices keep their meaning.
const additionalColors: Record<string, { color: string; image: string }> = {
  "rib-tank": { color: "White", image: "/images/tank-white.webp" },
  "slim-buckle-belt": {
    color: "Espresso",
    image: "/images/belt-espresso.webp",
  },
  "crescent-shoulder-bag": {
    color: "Oxblood",
    image: "/images/bag-oxblood.webp",
  },
};
export const catalog: Product[] = rows.map((row, i) => {
  const [name, category, cost, material, description] = row.split("|"),
    price = Number(cost) * 100;
  const colors =
    i < 20
      ? i % 2
        ? ["Black", "Camel"]
        : ["Espresso", "Ivory"]
      : i % 2
        ? ["Burgundy", "Grey"]
        : ["Navy", "Beige"];
  const extra = additionalColors[ids[i]];
  if (extra) colors.push(extra.color);
  const media = colors.map((color, j) => {
    const image =
      color === extra?.color
        ? extra.image
        : "/images/p" + (2 * i + j) + ".webp";
    const base = image
      .replace("/images/", "/images/details/")
      .replace(".webp", "");
    return {
      image,
      views: {
        front: base + "-front.webp",
        back: base + "-back.webp",
        detail: base + "-detail.webp",
      },
    };
  });
  const sizes = ["Accessories", "Bags"].includes(category)
    ? ["One size"]
    : category === "Shoes"
      ? ["38", "39", "40", "41", "42"]
      : ["XS", "S", "M", "L", "XL"];
  return {
    id: ids[i],
    name,
    category,
    price,
    material,
    description,
    department: Math.floor(i / 10) % 2 ? "Men" : "Women",
    care:
      material === "Leather"
        ? "Wipe with a dry cloth. Keep away from moisture."
        : ["Silk", "Wool"].includes(material)
          ? "Professional dry clean only."
          : "Cold wash with like colors. Air dry.",
    sales: [4, 15, 8, 5].includes(i) ? 500 - [4, 15, 8, 5].indexOf(i) : 100 + i,
    rating: i % 3 ? 4.5 : 5,
    reviews: 2,
    related: [1, 3, 5, 7].map(
      (n) => ids[Math.floor(i / 10) * 10 + ((i + n) % 10)],
    ),
    variants: colors.flatMap((color, j) =>
      sizes.map((size, k) => ({
        sku: "BC-" + i + "-" + j + "-" + k,
        color,
        size,
        ...media[j],
        price: i % 4 === 0 && !j ? Math.round(price * 0.8) : price,
        stock: i === 39 || (k === 4 && j === 1) ? 0 : 3 + ((i + k + j) % 6),
      })),
    ),
  };
});
