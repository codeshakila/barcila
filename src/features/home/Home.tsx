import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui";
import { campaign, collections, type Story } from "./editorial";
import { Hero } from "./Hero";
import { Shelf, Recent } from "../shop/Products";
import { autumnLook } from "../shop/collections";
export function Home() {
  const navigate = useNavigate();
  function open(item: Story | "Explore") {
    navigate(typeof item === "string" ? "/shop" : item.href);
  }
  return (
    <>
      <Hero open={open} />
      <section className="collections" id="collections">
        <div className="signature" aria-hidden="true">
          <span className="monogram" />
        </div>
        <h2>The Collections</h2>
        <div className="collection-grid">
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
        <button className="link" onClick={() => open("Explore")}>
          View all collections <ArrowRight />
        </button>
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
          <span className="label">The Journal</span>
          <h2>
            The Art of <i>Layering</i>
          </h2>
          <p>
            An espresso blazer over a white ribbed tank, with camel trousers and
            a slim leather belt.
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
        <Shelf title="Shop the look" pieces={autumnLook} />
      </div>
      <Shelf title="Best sellers" sort="popular" />
      <Recent />
    </>
  );
}
