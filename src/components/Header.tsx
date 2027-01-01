import { useShop } from "@/features/shop/store";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  Menu,
  Search,
  UserRound,
  Heart,
  ShoppingBag,
  ArrowUpRight,
} from "lucide-react";
import { brand } from "@/app/config";
import { IconButton } from "./ui";
import { collections, campaign, type Panel } from "@/features/home/editorial";
export function Header({ open }: { open: (panel: Panel) => void }) {
  const { bag, saved } = useShop();
  const [menu, setMenu] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [menu]);
  return (
    <header
      id="top"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false);
      }}
    >
      <button
        className="announcement"
        onClick={() => open("Delivery & returns")}
      >
        {brand.shipping}
      </button>
      <div className="nav">
        <nav aria-label="Main">
          <button
            ref={trigger}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            New In
          </button>
          {menu && (
            <div className="mega">
              <div>
                <span className="label">{brand.season}</span>
                <button
                  onClick={() => {
                    setMenu(false);
                    open(campaign);
                  }}
                >
                  The Autumn Edit <ArrowUpRight />
                </button>
                <Link to="/#collections" onClick={() => setMenu(false)}>
                  Featured Collections
                </Link>
              </div>
              {collections.map((item) => (
                <button
                  key={item.title}
                  onClick={() => {
                    setMenu(false);
                    open(item);
                  }}
                >
                  <img src={"/images/" + item.image + ".webp"} alt="" />
                  {item.title}
                </button>
              ))}
            </div>
          )}
          {collections.map((item) => (
            <button
              key={item.title}
              onClick={() => {
                setMenu(false);
                open(item);
              }}
            >
              {item.title}
            </button>
          ))}
          <Link to="/#journal" onClick={() => setMenu(false)}>
            Journal
          </Link>
        </nav>
        <div className="compact">
          <IconButton label="Menu" onClick={() => open("Menu")}>
            <Menu />
          </IconButton>
          <IconButton label="Search" onClick={() => open("Search")}>
            <Search />
          </IconButton>
        </div>
        <Link className="wordmark" to="/" onClick={() => setMenu(false)}>
          <img src="/barcila.svg" width="648" height="114" alt={brand.name} />
        </Link>
        <div className="tools">
          {(
            [
              ["Search", Search],
              ["Account", UserRound],
              ["Wishlist", Heart],
              ["Shopping bag", ShoppingBag],
            ] as const
          ).map(([name, Icon]) => (
            <IconButton
              key={name}
              label={name}
              onClick={() => {
                setMenu(false);
                open(name);
              }}
            >
              <Icon />
              {name === "Wishlist" && saved.length > 0 && <b>{saved.length}</b>}
              {name === "Shopping bag" && bag.length > 0 && (
                <b>{bag.reduce((sum, l) => sum + l.qty, 0)}</b>
              )}
            </IconButton>
          ))}
        </div>
      </div>
    </header>
  );
}
