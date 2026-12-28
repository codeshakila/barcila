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
const paths: Record<string, string> = {
  Account: "/account",
  Wishlist: "/wishlist",
  Explore: "/shop",
  "Delivery & returns": "/shipping",
  "About BARCILA": "/about",
  Privacy: "/privacy",
};
export function Layout() {
  const loc = useLocation();
  return <Shell key={loc.key} />;
}
function Shell() {
  const navigate = useNavigate(),
    loc = useLocation();
  const [panel, set] = useState<string>();
  useEffect(() => {
    const bag = () => set("Shopping bag");
    window.addEventListener("open-bag", bag);
    return () => window.removeEventListener("open-bag", bag);
  }, []);
  function open(item: Panel) {
    if (typeof item === "object")
      return navigate(
        item.image === "look"
          ? "/shop?sort=new"
          : "/shop?department=" + item.title,
      );
    if (paths[item]) return navigate(paths[item]);
    set(item);
  }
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
      <Header open={open} />
      <main id="main" className={loc.pathname === "/" ? "" : "page"}>
        <Outlet />
      </main>
      <footer>
        <Newsletter />
        <section>
          <h3>Collections</h3>
          <Link to="/shop">All pieces</Link>
          {collections.map((item) => (
            <button key={item.title} onClick={() => open(item)}>
              {item.title}
            </button>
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
        <div className="spread border-t border-black/20 pt-5 col-span-full">
          <span>
            © 2026 {brand.name} / {brand.currency}
          </span>
          <a className="link" href="#top">
            Back to top <ArrowUp />
          </a>
        </div>
      </footer>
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
              <Link className="entry" to="/shop?sort=new">
                New in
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
      <ScrollRestoration />
    </>
  );
}
