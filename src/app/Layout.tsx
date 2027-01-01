import { useEffect, useState } from "react";
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
  ScrollRestoration,
} from "react-router";
import { ArrowUp } from "lucide-react";
import { Header } from "@/components/Header";
import { Drawer } from "@/components/ui";
import { brand } from "./config";
import { collections, type Panel } from "@/features/home/editorial";
import { Newsletter } from "@/features/newsletter/Newsletter";
import { Bag } from "@/features/shop/Bag";
import { Search } from "@/features/shop/Listing";
import { pages } from "./pages";
import { useSmoothScroll } from "./useSmoothScroll";
const paths: Record<string, string> = {
  Account: "/account",
  Wishlist: "/wishlist",
  Explore: "/shop",
  "Delivery & returns": "/shipping",
  "About BARCILA": "/about",
  Privacy: "/privacy",
};
function Navigation() {
  const navigate = useNavigate();
  const [panel, set] = useState<string>();
  useEffect(() => {
    const bag = () => set("Shopping bag");
    window.addEventListener("open-bag", bag);
    return () => window.removeEventListener("open-bag", bag);
  }, []);
  function open(item: Panel) {
    if (typeof item === "object") return navigate(item.href);
    if (paths[item]) return navigate(paths[item]);
    set(item);
  }
  return (
    <>
      <Header open={open} />
      {panel && (
        <Drawer title={panel} close={() => set(undefined)}>
          {panel === "Shopping bag" ? (
            <Bag drawer />
          ) : panel === "Search" ? (
            <Search />
          ) : (
            <>
              <Link to="/shop" className="entry">
                Shop all
              </Link>
              <Link className="entry" to="/shop?sort=new&stock=yes">
                New in
              </Link>
              <Link className="entry" to="/shop?collection=autumn">
                The Autumn Edit
              </Link>
              {collections.map((item) => (
                <button
                  key={item.title}
                  className="entry"
                  onClick={() => open(item)}
                >
                  <img
                    width="66"
                    src={"/images/" + item.image + ".webp"}
                    alt=""
                  />
                  {item.title}
                </button>
              ))}
              <Link className="entry" to="/#journal">
                Journal
              </Link>
              <Link className="entry" to="/account">
                Account
              </Link>
            </>
          )}
        </Drawer>
      )}
    </>
  );
}

export function Layout() {
  const loc = useLocation();
  useSmoothScroll(loc.key);
  const title =
    loc.pathname.split("/").pop()?.replaceAll("-", " ") || "The Autumn Edit";
  useEffect(() => {
    document.title =
      title[0].toUpperCase() + title.slice(1) + " | " + brand.name;
    document
      .querySelector("meta[name=description]")
      ?.setAttribute(
        "content",
        brand.name +
          " · " +
          title +
          " · Explore seasonal fashion, tailoring and accessories.",
      );
  }, [title]);
  return (
    <>
      <link rel="canonical" href={location.origin + loc.pathname} />
      <a href="#main" className="skip">
        Skip to content
      </a>
      <Navigation key={loc.key} />
      <main id="main" className={loc.pathname === "/" ? "home" : "page"}>
        <Outlet key={loc.pathname} />
      </main>
      <footer>
        <Newsletter />
        <section>
          <h3>Collections</h3>
          <Link to="/shop">All pieces</Link>
          {collections.map((item) => (
            <Link key={item.title} to={item.href}>
              {item.title}
            </Link>
          ))}
          <Link to="/account">My account</Link>
        </section>
        <section>
          <h3>Information</h3>
          {Object.entries(pages).map(([k, v]) => (
            <Link key={k} to={"/" + k}>
              {v[0]}
            </Link>
          ))}
        </section>
        <img
          className="footer-wordmark"
          src="/barcila.svg"
          width="648"
          height="114"
          alt=""
          loading="lazy"
        />
        <div className="spread footer-base">
          <span>
            © 2026 {brand.name} / {brand.currency}
          </span>
          <a className="link" href="#top">
            Back to top <ArrowUp />
          </a>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  );
}
