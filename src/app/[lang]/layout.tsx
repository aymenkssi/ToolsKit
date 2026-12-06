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

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const t = makeT(isLocale(lang) ? lang : "en");
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: { default: t("Atelino: free file tools with no catch"), template: "%s · Atelino" },
    description: t("Merge PDFs, shrink images and tidy JSON in your browser. Free, no account, nothing uploaded."),
    openGraph: { siteName: "Atelino", type: "website", locale: lang === "fr" ? "fr_FR" : "en_GB", images: [{ url: "/og.png", width: 1200, height: 630, alt: t("Atelino: free file tools that run on your device") }] },
    twitter: { card: "summary_large_image", images: ["/og.png"] },
    icons: { apple: "/icons/apple-touch-icon.png" },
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

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <LocaleProvider locale={lang}>
          <AppShell>{children}</AppShell>
        </LocaleProvider>
      </body>
    </html>
  );
}
