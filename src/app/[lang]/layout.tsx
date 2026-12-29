import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "../globals.css";
import tokens from "../../../replica/design/tokens.json";
import darkTokens from "../../../replica/design/tokens.dark.json";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { LocaleProvider } from "@/lib/i18n/client";
import { LOCALES, isLocale, makeT } from "@/lib/i18n";
import { siteUrl } from "@/lib/seo";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const t = makeT(isLocale(lang) ? lang : "en");
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t("Atelino: free PDF, image and text tools that run in your browser"), template: "%s · Atelino" },
    description: t("Merge PDFs, shrink images, tidy JSON and more in your browser. Free, no account, no limits, and your files are never uploaded."),
    // Optional ownership proof for Google Search Console and Bing Webmaster Tools
    // (a DNS TXT record does the same job without a variable).
    verification: {
      ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
      ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}),
    },
    openGraph: { siteName: "Atelino", type: "website", locale: lang === "fr" ? "fr_FR" : "en_GB", images: [{ url: "/og.png", width: 1200, height: 630, alt: t("Atelino: free file tools that run on your device") }] },
    twitter: { card: "summary_large_image", images: ["/og.png"] },
    // Listed in full: setting any icon here replaces the ones Next would add from app/icon.svg.
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "48x48" },
        { url: "/icon.svg", type: "image/svg+xml" },
      ],
      apple: "/icons/apple-touch-icon.png",
    },
    appleWebApp: { title: "Atelino", capable: true },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: tokens.color.bg },
    { media: "(prefers-color-scheme: dark)", color: darkTokens.color.bg },
  ],
};

// Sets data-theme before paint so the page never flashes the wrong theme.
const themeScript = `try{var p=JSON.parse(localStorage.getItem("tk:prefs")||"{}");var t=p.theme||"system";if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

// Google AdSense: the publisher ID is public (it is in every page and in /ads.txt).
const ADSENSE_CLIENT = "ca-pub-7488746561313974";

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`} crossOrigin="anonymous" />
      </head>
      <body>
        <LocaleProvider locale={lang}>
          <AppShell>{children}</AppShell>
        </LocaleProvider>
      </body>
    </html>
  );
}
