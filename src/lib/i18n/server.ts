import { lang } from "next/root-params";
import { DEFAULT_LOCALE, isLocale, makeT, withLocale, type Locale } from "./index";

export async function getLocale(): Promise<Locale> {
  const l = await lang();
  return isLocale(l) ? l : DEFAULT_LOCALE;
}

export async function getT() {
  return makeT(await getLocale());
}

/** Canonical link and its other-language twin for a page, by its English path. */
export async function alternates(path: string) {
  const locale = await getLocale();
  return {
    canonical: withLocale(locale, path),
    languages: { en: path, fr: withLocale("fr", path), "x-default": path },
  };
}
