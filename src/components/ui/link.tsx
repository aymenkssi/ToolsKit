"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { useLocale } from "@/lib/i18n/client";
import { withLocale } from "@/lib/i18n";

/** next/link that keeps the reader in their language: "/about/" becomes "/fr/about/" on French pages. */
export default function Link({ href, ...rest }: ComponentProps<typeof NextLink>) {
  const locale = useLocale();
  return <NextLink href={typeof href === "string" ? withLocale(locale, href) : href} {...rest} />;
}
