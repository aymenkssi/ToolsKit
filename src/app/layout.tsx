import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import tokens from "../../replica/design/tokens.json";
import darkTokens from "../../replica/design/tokens.dark.json";
import { AppShell } from "@/components/shell/app-shell";

export const metadata: Metadata = {
  title: { default: "Plainbench: free file tools with no catch", template: "%s · Plainbench" },
  description: "Merge PDFs, shrink images and tidy JSON in your browser. Free, no account, nothing uploaded.",
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { title: "Plainbench", capable: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: tokens.color.bg },
    { media: "(prefers-color-scheme: dark)", color: darkTokens.color.bg },
  ],
};

// Sets data-theme before paint so the page never flashes the wrong theme.
const themeScript = `try{var p=JSON.parse(localStorage.getItem("tk:prefs")||"{}");var t=p.theme||"system";if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
