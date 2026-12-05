"use client";

import { useSyncExternalStore } from "react";
import { MAX_CART_LINES, MAX_QTY } from "./shop";

// The cart lives in the visitor's browser (localStorage), so it survives
// reloads and has no accounts. Names and prices here are only for showing the
// cart: the order is always priced again from the database when it is placed.

export type CartLine = { id: string; slug: string; name: string; price: number; image: string; qty: number };

const KEY = "mtg-cart";
const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();
let lines: CartLine[] | null = null; // null until first read

function read(): CartLine[] {
  if (lines) return lines;
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    lines = Array.isArray(value)
      ? value.filter((l): l is CartLine => l && typeof l.id === "string" && Number.isInteger(l.qty) && l.qty > 0)
      : [];
  } catch {
    lines = [];
  }
  return lines;
}

function write(next: CartLine[]) {
  lines = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or full storage: the cart still works until the page is closed.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the cart.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    lines = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The cart lines. Empty during server rendering and the first paint. */
export function useCart() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

const clamp = (qty: number) => Math.max(1, Math.min(MAX_QTY, Math.round(qty)));

export const cart = {
  add(line: Omit<CartLine, "qty">, qty = 1) {
    const current = read();
    const existing = current.find((l) => l.id === line.id);
    if (existing) write(current.map((l) => (l.id === line.id ? { ...l, ...line, qty: clamp(l.qty + qty) } : l)));
    else if (current.length < MAX_CART_LINES) write([...current, { ...line, qty: clamp(qty) }]);
  },
  setQty(id: string, qty: number) {
    write(read().map((l) => (l.id === id ? { ...l, qty: clamp(qty) } : l)));
  },
  remove(id: string) {
    write(read().filter((l) => l.id !== id));
  },
  /** Updates names, prices and photos from the website's current product list. */
  refresh(fresh: Map<string, Pick<CartLine, "slug" | "name" | "price" | "image">>) {
    const current = read();
    const next = current.map((l) => (fresh.has(l.id) ? { ...l, ...fresh.get(l.id)! } : l));
    if (JSON.stringify(next) !== JSON.stringify(current)) write(next);
  },
  clear() {
    write([]);
  },
};

export const cartCount = (list: CartLine[]) => list.reduce((n, l) => n + l.qty, 0);
export const cartTotal = (list: CartLine[]) => list.reduce((n, l) => n + l.price * l.qty, 0);
