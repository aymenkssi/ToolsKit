import { lang } from "next/root-params";
import { DEFAULT_LOCALE, isLocale, makeT, type Locale } from "./index";

export async function getLocale(): Promise<Locale> {
  const l = await lang();
  return isLocale(l) ? l : DEFAULT_LOCALE;
}

export async function getT() {
  return makeT(await getLocale());
}
