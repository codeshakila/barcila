export const stories = [
  {
    title: "Women",
    href: "/shop?department=Women",
    image: "women",
    alt: "Ivory rib-knit sweater in afternoon light",
    headline: "Soft Layers",
    text: "A generous roll neck and loose sleeves give weight to an ivory knit. Wear it over fluid trousers, with the hem tucked just above the waistband.",
  },
  {
    title: "Men",
    href: "/shop?department=Men",
    image: "men",
    alt: "Charcoal collared jacket over a white crew neck",
    headline: "Modern Forms",
    text: "A shorter cut changes the proportions of the classic wool coat. The broad collar frames a white crew neck, while the dropped shoulder leaves room for a fine knit.",
  },
  {
    title: "Accessories",
    href: "/shop?department=Accessories",
    image: "accessories",
    alt: "Oxblood shoulder bag with brass buckle",
    headline: "In Oxblood",
    text: "A single fold gives the shoulder bag its curved shape. Against camel wool or charcoal tailoring, oxblood leather brings a deeper note of colour.",
  },
  {
    title: "The Autumn Edit",
    href: "/shop?collection=autumn",
    image: "look",
    alt: "Chocolate blazer with a white tank and sand trousers",
    headline: "The Autumn Edit",
    text: "Start with a clean white tank and high-waisted trousers in sand. A long chocolate jacket falls below the hip, tracing a relaxed line from shoulder to hem. Finish with a narrow leather belt.",
  },
];
export type Story = (typeof stories)[number];
export const collections = stories.slice(0, 3);
export const campaign = stories[3];
export type Panel =
  | Story
  | "Menu"
  | "Explore"
  | "Search"
  | "Wishlist"
  | "Account"
  | "Shopping bag"
  | "Delivery & returns";
