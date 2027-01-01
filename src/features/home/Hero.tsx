import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { Button, IconButton } from "@/components/ui";
import { brand } from "@/app/config";
import { campaign, collections, type Story } from "./editorial";

const slides = [
  {
    ...campaign,
    image: "autumn-edit",
    alt: "A deep brown coat and gold earrings in the autumn hills",
  },
  {
    ...collections[1],
    href: "/shop?collection=modern-forms",
    image: "modern-forms",
    alt: "A charcoal bomber and ivory knit in the late afternoon sun",
  },
  {
    ...collections[2],
    href: "/shop?collection=in-oxblood",
    image: "in-oxblood",
    alt: "An oxblood leather shoulder bag against the hills at dusk",
  },
];

export function Hero({ open }: { open: (story: Story) => void }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const lastSpace = slide.headline.lastIndexOf(" ");
  return (
    <section
      className="hero"
      aria-label="Seasonal campaigns"
      aria-roledescription="carousel"
    >
      {slides.map(({ image, alt }, i) => (
        <img
          key={image}
          className={"campaign " + image}
          aria-hidden={i !== index}
          fetchPriority={i === 0 ? "high" : "low"}
          src={"/images/" + image + ".webp"}
          alt={alt}
        />
      ))}
      <div className="hero-copy">
        <div className="label">{brand.season}</div>
        <h1 aria-live="polite">
          {slide.headline.slice(0, lastSpace)}{" "}
          <i>{slide.headline.slice(lastSpace + 1)}</i>
        </h1>
        <Button onClick={() => open(slide)}>
          Discover collection <ArrowRight />
        </Button>
      </div>
      <div className="controls">
        <div className="progress" aria-hidden="true">
          0{index + 1}
          <span>
            <i style={{ transform: "translateX(" + index * 100 + "%)" }} />
          </span>
          0{slides.length}
        </div>
        <a
          href="#collections"
          aria-label="Scroll to collections"
          className="explore"
        >
          <ArrowDown />
        </a>
        {[ArrowLeft, ArrowRight].map((Icon, i) => (
          <IconButton
            key={i}
            label={i ? "Next campaign" : "Previous campaign"}
            onClick={() =>
              setIndex((index + (i ? 1 : -1) + slides.length) % slides.length)
            }
          >
            <Icon />
          </IconButton>
        ))}
      </div>
    </section>
  );
}
