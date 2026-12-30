import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, IconButton } from "@/components/ui";
import { brand } from "@/app/config";
import { campaign, collections, type Story } from "./editorial";
const slides = [
  campaign,
  { ...collections[1], href: "/shop?collection=modern-forms" },
  { ...collections[2], href: "/shop?collection=in-oxblood" },
];
export function Hero({ open }: { open: (story: Story) => void }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  return (
    <section
      className={"hero slide" + index}
      aria-label="Seasonal campaigns"
      aria-roledescription="carousel"
    >
      <picture key={slide.image}>
        {!index && (
          <source media="(max-width: 639px)" srcSet="/images/mobile.webp" />
        )}
        <img
          fetchPriority="high"
          src={index ? "/images/" + slide.image + ".webp" : "/images/hero.webp"}
          alt={
            index
              ? slide.alt
              : "Model in an espresso suede jacket against a sunlit wall"
          }
        />
      </picture>
      <div className="hero-copy">
        <div className="label">{brand.season}</div>
        <h1 aria-live="polite">{slide.headline}</h1>
        <Button onClick={() => open(slide)}>
          Discover collection <ArrowRight />
        </Button>
      </div>
      <div className="controls">
        <div className="progress">
          0{index + 1}
          <span>
            <i style={{ transform: "translateX(" + index * 100 + "%)" }} />
          </span>
          03
        </div>
        {[ArrowLeft, ArrowRight].map((Icon, i) => (
          <IconButton
            key={i}
            label={i ? "Next campaign" : "Previous campaign"}
            onClick={() => setIndex((index + (i ? 1 : 2)) % 3)}
          >
            <Icon />
          </IconButton>
        ))}
      </div>
    </section>
  );
}
