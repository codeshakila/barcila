import { Link, useLocation } from "react-router";
import { Contact } from "@/features/account/Account";
import { pages } from "./pages";
export function Info() {
  const key = useLocation().pathname.slice(1),
    page = pages[key];
  return (
    <div className="narrow">
      <h1>{page?.[0] || "404 · Page not found"}</h1>
      <p>{page?.[1]}</p>
      {key === "contact" && <Contact />}
      {key === "faq" &&
        [
          [
            "Can I shop as a guest?",
            "Yes. Sign in before placing an order to keep it in your order history.",
          ],
          [
            "How do I choose a size?",
            "Open the size guide below the sizes on a product page.",
          ],
          [
            "Do you ship internationally?",
            "The preview supports US addresses only.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            {a}
          </details>
        ))}
      <Link className="under" to="/">
        Return home
      </Link>
    </div>
  );
}
