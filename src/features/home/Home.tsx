import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui";
import { campaign, collections, type Story } from "./editorial";
import { Hero } from "./Hero";
import { Shelf, Recent } from "../shop/Products";
export function Home() {
  const navigate = useNavigate();
  function open(item: Story | "Explore") {
    navigate(
      typeof item === "string"
        ? "/shop"
        : item.image === "look"
          ? "/shop?sort=new"
          : "/shop?department=" + item.title,
    );
  }
  return (
    <>
      <Hero open={open} />
      <section className="collections" id="collections">
        <div className="flex items-center justify-between gap-2">
          <h2>Featured Collections</h2>
          <button className="link" onClick={() => open("Explore")}>
            View all <ArrowRight />
          </button>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          {collections.map((item) => (
            <button
              className="tile"
              key={item.image}
              onClick={() => open(item)}
            >
              <span>
                <img
                  width="555"
                  height="695"
                  loading="lazy"
                  src={"/images/" + item.image + ".webp"}
                  alt={item.alt}
                />
              </span>
              <span>
                {item.title}
                <ArrowUpRight />
              </span>
            </button>
          ))}
        </div>
      </section>
      <Shelf title="New arrivals" sort="new" />
      <section id="journal">
        <img
          width="555"
          height="695"
          loading="lazy"
          src="/images/look.webp"
          alt={campaign.alt}
        />
        <div>
          <span className="label">The Journal &nbsp; / &nbsp; Look 01</span>
          <h2>The Art of Layering</h2>
          <p>
            Three pieces, one silhouette. A closer look at the proportions
            behind our autumn campaign.
          </p>
          <Button
            onClick={() =>
              document.getElementById("shop-look")?.scrollIntoView()
            }
          >
            Shop the look <ArrowRight />
          </Button>
        </div>
      </section>

      <div id="shop-look">
        <Shelf
          title="Shop the look"
          ids={[
            "single-button-blazer",
            "rib-tank",
            "wide-leg-trousers",
            "slim-buckle-belt",
          ]}
        />
      </div>
      <Shelf title="Best sellers" sort="popular" />
      <Recent />
    </>
  );
}
