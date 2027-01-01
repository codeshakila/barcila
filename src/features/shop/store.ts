import { create } from "zustand";
import type { Line, Variant } from "./model";

export type WishlistEntry = { id: string; color?: string };

type Data = {
  bag: Line[];
  saved: WishlistEntry[];
  recent: string[];
  terms: string[];
  coupon: string;
};

const key = "barcila-guest-v1";
const empty: Data = { bag: [], saved: [], recent: [], terms: [], coupon: "" };

function read(): Data | undefined {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return undefined;
  }
  try {
    if (!raw) return empty;
    const state = JSON.parse(raw).state;
    const saved = new Map<string, WishlistEntry>();
    if (Array.isArray(state?.saved)) {
      for (const item of state.saved) {
        const id = typeof item === "string" ? item : item?.id;
        if (typeof id !== "string" || !id || saved.has(id)) continue;
        const color = typeof item?.color === "string" ? item.color : undefined;
        saved.set(id, { id, color });
      }
    }
    return { ...empty, ...state, saved: [...saved.values()] };
  } catch {
    return empty;
  }
}

let persisted = read() ?? empty;
export const useShop = create<Data>(() => persisted);

function refresh() {
  const latest = read();
  if (!latest) return false;
  const changes: Partial<Data> = {};
  function sync<K extends keyof Data>(field: K, value: Data[K]) {
    // Preserve identity and any in-memory edits while this field on disk is
    // unchanged. A newer persisted value takes precedence over a failed write.
    if (JSON.stringify(value) !== JSON.stringify(persisted[field])) {
      changes[field] = value;
    }
  }
  sync("bag", latest.bag);
  sync("saved", latest.saved);
  sync("recent", latest.recent);
  sync("terms", latest.terms);
  sync("coupon", latest.coupon);
  persisted = latest;
  if (Object.keys(changes).length) useShop.setState(changes);
  return true;
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (
      event.storageArea === window.localStorage &&
      (event.key === key || event.key === null)
    )
      refresh();
  });
  window.addEventListener("pageshow", refresh);
}

type Patch = Partial<Data> | ((state: Data) => Partial<Data> | undefined);

export async function update(patch: Patch, requirePersistence = false) {
  function commit() {
    const canRead = refresh();
    const current = useShop.getState();
    const changes = typeof patch === "function" ? patch(current) : patch;
    if (!changes) return false;
    if (!canRead) {
      if (!requirePersistence) useShop.setState(changes);
      return false;
    }
    const next = { ...current, ...changes };
    try {
      localStorage.setItem(key, JSON.stringify({ state: next, version: 0 }));
      persisted = next;
    } catch {
      if (!requirePersistence) useShop.setState(changes);
      return false;
    }
    useShop.setState(changes);
    return true;
  }
  // Serialize read/modify/write across tabs. On browsers without Web Locks,
  // refresh immediately before the write and still listen for storage events.
  return globalThis.navigator?.locks
    ? navigator.locks.request(key, commit)
    : commit();
}

export async function clearPurchasedBag(shouldClear: (bag: Line[]) => boolean) {
  let skipped = false;
  const written = await update(({ bag }) => {
    skipped = !shouldClear(bag);
    if (!skipped) return { bag: [], coupon: "" };
  }, true);
  return skipped || written;
}

export function rememberColor(saved: WishlistEntry[], entry: WishlistEntry) {
  return [entry, ...saved.filter(({ id }) => id !== entry.id)];
}

export function savedColor(
  entry: WishlistEntry,
  colors: string[],
  fallbackColor: string,
) {
  return entry.color && colors.includes(entry.color)
    ? entry.color
    : fallbackColor;
}

export function save(
  id: string,
  color: string,
  colors: string[],
  fallbackColor: string,
) {
  return update(({ saved }) => ({
    saved: saved.some(
      (entry) =>
        entry.id === id && savedColor(entry, colors, fallbackColor) === color,
    )
      ? saved.filter((entry) => entry.id !== id)
      : rememberColor(saved, { id, color }),
  }));
}

export function quantityInBag(bag: Line[], sku: string) {
  return bag.find((line) => line.sku === sku)?.qty ?? 0;
}

export async function add(
  v: Variant,
  qty: number,
  moveFromWishlist?: WishlistEntry,
) {
  if (!Number.isInteger(qty) || qty < 1) return false;
  let added = false;
  await update(({ bag, saved }) => {
    const count = quantityInBag(bag, v.sku) + qty;
    if (count > v.stock) return;
    added = true;
    return {
      bag: [{ sku: v.sku, qty: count }, ...bag.filter((l) => l.sku !== v.sku)],
      ...(moveFromWishlist && {
        saved: saved.filter(
          (entry) =>
            entry.id !== moveFromWishlist.id ||
            entry.color !== moveFromWishlist.color,
        ),
      }),
    };
  });
  return added;
}
