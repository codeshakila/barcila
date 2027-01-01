import { useState } from "react";
import { Ruler } from "lucide-react";
import { Drawer } from "@/components/ui";
import type { Product, Variant } from "./model";
import { quantityInBag, useShop } from "./store";

const measurements = {
  women: {
    Bust: [82, 88, 94, 100, 106],
    Waist: [64, 70, 76, 82, 88],
    Hips: [90, 96, 102, 108, 114],
  },
  men: {
    Chest: [86, 92, 98, 104, 110],
    Waist: [72, 78, 84, 90, 96],
    Hips: [88, 94, 100, 106, 112],
  },
  shoes: { "Foot length": [24, 24.6, 25.3, 26, 26.7] },
};
const instructions: Record<string, string> = {
  Bust: "Measure around the fullest part of your bust.",
  Chest: "Measure across the widest part of your chest, just below the arms.",
  Waist: "Wrap the tape around your natural waist, above the hip bones.",
  Hips: "Stand with your feet together and measure around the fullest part of your hips.",
  "Foot length":
    "Standing on a sheet of paper, mark your heel and longest toe. Measure both feet and use the longer length.",
};

export function SizeGuide({
  p,
  choices,
  selected,
  choose,
}: {
  p: Product;
  choices: Variant[];
  selected?: Variant;
  choose: (size: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [inches, setInches] = useState(false);
  const bag = useShop((s) => s.bag);
  const shoes = p.category === "Shoes";
  const chart = shoes
    ? measurements.shoes
    : p.department === "Men"
      ? measurements.men
      : measurements.women;
  const columns = Object.entries(chart).filter(
    ([name]) =>
      !["Trousers", "Skirts", "Shorts"].includes(p.category) ||
      ["Waist", "Hips"].includes(name),
  );
  const sizes = shoes
    ? ["38", "39", "40", "41", "42"]
    : ["XS", "S", "M", "L", "XL"];
  return (
    <>
      <button type="button" className="size-link" onClick={() => setOpen(true)}>
        <Ruler />
        Size guide
      </button>
      {open && (
        <Drawer title="Size guide" close={() => setOpen(false)}>
          <div className="size-guide">
            <p>
              {p.name} · {choices[0].color}
            </p>
            <div className="spread">
              <strong>{shoes ? "EU sizing" : "Body measurements"}</strong>
              <div className="unit-switch">
                {["cm", "in"].map((u, i) => (
                  <button
                    key={u}
                    aria-pressed={inches === !!i}
                    onClick={() => setInches(!!i)}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Size</th>
                  {columns.map(([name]) => (
                    <th key={name}>{name}</th>
                  ))}
                  <th>Stock</th>
                </tr>
              </thead>
              <tbody>
                {choices.map((v) => {
                  const index = sizes.indexOf(v.size);
                  return (
                    <tr key={v.sku} data-selected={selected === v}>
                      <th scope="row">{v.size}</th>
                      {columns.map(([name, values]) => (
                        <td key={name}>
                          {values[index] === undefined
                            ? "—"
                            : inches
                              ? (values[index] / 2.54).toFixed(1)
                              : values[index]}
                        </td>
                      ))}
                      <td>
                        {v.stock > quantityInBag(bag, v.sku) ? (
                          <button
                            onClick={() => {
                              choose(v.size);
                              setOpen(false);
                            }}
                            aria-label={"Select size " + v.size}
                          >
                            Select
                          </button>
                        ) : v.stock ? (
                          "In bag"
                        ) : (
                          "Sold out"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p>
              Approximate measurements in {inches ? "inches" : "centimeters"}.{" "}
              {shoes
                ? "Allow room for your toes."
                : "If you’re between sizes, choose the larger size for a more relaxed fit."}
            </p>
            <h3>How to measure</h3>
            {columns.map(([name]) => (
              <p key={name}>
                <strong>{name}</strong>
                <br />
                {instructions[name]}
              </p>
            ))}
          </div>
        </Drawer>
      )}
    </>
  );
}
