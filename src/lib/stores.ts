"use client";

// Tiny localStorage-backed stores for prefs, favorites and recents.
// Works with useSyncExternalStore, syncs across tabs, and falls back to memory
// when storage is unavailable (private mode, disabled).

import { useSyncExternalStore } from "react";

export const KEYS = { prefs: "tk:prefs", favorites: "tk:favorites", recents: "tk:recents" } as const;
export const RECENTS_MAX = 30;

export type Theme = "light" | "dark" | "system";
export interface Prefs {
  theme: Theme;
  analyticsOptOut: boolean;
}
export interface Favorite {
  slug: string;
  addedAt: string;
}
export interface Recent {
  slug: string;
  openedAt: string;
}

const memory = new Map<string, string>();
let storageOk: boolean | null = null;

export function storageAvailable() {
  if (storageOk !== null) return storageOk;
  try {
    const k = "tk:probe";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    storageOk = true;
  } catch {
    storageOk = false;
  }
  return storageOk;
}

function readRaw(key: string): string | null {
  if (storageAvailable()) {
    try {
      return localStorage.getItem(key);
    } catch {
      /* fall through */
    }
  }
  return memory.get(key) ?? null;
}

function writeRaw(key: string, value: string | null) {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  if (storageAvailable()) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      /* quota or disabled: memory copy still works for this tab */
    }
  }
}

function createStore<T>(key: string, fallback: T, validate: (v: unknown) => T) {
  const listeners = new Set<() => void>();
  let cacheRaw: string | null | undefined;
  let cacheVal: T = fallback;

  function get(): T {
    const raw = readRaw(key);
    if (raw !== cacheRaw) {
      cacheRaw = raw;
      try {
        cacheVal = raw ? validate(JSON.parse(raw)) : fallback;
      } catch {
        cacheVal = fallback;
      }
    }
    return cacheVal;
  }

  function set(next: T) {
    writeRaw(key, JSON.stringify(next));
    listeners.forEach((l) => l());
  }

  function clear() {
    writeRaw(key, null);
    listeners.forEach((l) => l());
  }

  function subscribe(l: () => void) {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key || e.key === null) l();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  }

  function use(): T {
    return useSyncExternalStore(subscribe, get, () => fallback);
  }

  /** Like use(), but returns null during SSR and the first client render, so UI can show a neutral state. */
  function useHydrated(): T | null {
    return useSyncExternalStore(subscribe, get, () => null);
  }

  return { get, set, clear, subscribe, use, useHydrated };
}

const isList = <T,>(pick: (x: Record<string, unknown>) => T | null) => (v: unknown): T[] =>
  Array.isArray(v) ? v.flatMap((x) => (x && typeof x === "object" ? [pick(x as Record<string, unknown>)].filter((y): y is T => y !== null) : [])) : [];

export const prefsStore = createStore<Prefs>(KEYS.prefs, { theme: "system", analyticsOptOut: false }, (v) => {
  const o = (v ?? {}) as Partial<Prefs>;
  return {
    theme: o.theme === "light" || o.theme === "dark" ? o.theme : "system",
    analyticsOptOut: Boolean(o.analyticsOptOut),
  };
});

export const favoritesStore = createStore<Favorite[]>(
  KEYS.favorites,
  [],
  isList((x) => (typeof x.slug === "string" ? { slug: x.slug, addedAt: String(x.addedAt ?? "") } : null)),
);

export const recentsStore = createStore<Recent[]>(
  KEYS.recents,
  [],
  isList((x) => (typeof x.slug === "string" ? { slug: x.slug, openedAt: String(x.openedAt ?? "") } : null)),
);

export function toggleFavorite(slug: string): boolean {
  const list = favoritesStore.get();
  const has = list.some((f) => f.slug === slug);
  favoritesStore.set(has ? list.filter((f) => f.slug !== slug) : [{ slug, addedAt: new Date().toISOString() }, ...list]);
  return !has;
}

export function recordRecent(slug: string) {
  const list = recentsStore.get().filter((r) => r.slug !== slug);
  recentsStore.set([{ slug, openedAt: new Date().toISOString() }, ...list].slice(0, RECENTS_MAX));
}

export function resolveTheme(t: Theme): "light" | "dark" {
  if (t !== "system") return t;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function setTheme(t: Theme) {
  prefsStore.set({ ...prefsStore.get(), theme: t });
  document.documentElement.dataset.theme = resolveTheme(t);
}

export function clearLocalData() {
  favoritesStore.clear();
  recentsStore.clear();
  prefsStore.clear();
  document.documentElement.dataset.theme = resolveTheme("system");
}
