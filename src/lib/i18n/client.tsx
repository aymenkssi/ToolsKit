"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { DEFAULT_LOCALE, makeT, withLocale, type Locale, type T } from "./index";

const LocaleCtx = createContext<Locale>(DEFAULT_LOCALE);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleCtx.Provider value={locale}>{children}</LocaleCtx.Provider>;
}

export const useLocale = () => useContext(LocaleCtx);

export function useT(): T {
  const locale = useLocale();
  return useMemo(() => makeT(locale), [locale]);
}

/** router.push that keeps the reader in their language. */
export function useLocalePush() {
  const router = useRouter();
  const locale = useLocale();
  return useMemo(() => (href: string) => router.push(withLocale(locale, href)), [router, locale]);
}
