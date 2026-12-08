"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "@/components/ui/link";
import { usePathname, useRouter } from "next/navigation";
import { Languages, Menu, Moon, Sun, X } from "lucide-react";
import { DeviceBadge, PwaSetup } from "./pwa";
import { createContext, Suspense, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Breadcrumb, NavItem } from "@/components/ui/display";
import { ToastProvider } from "@/components/ui/feedback";
import { CommandPalette, SearchTrigger, type PaletteItem } from "@/components/ui/overlays";
import { activeCategories, categoryHref, getCategory, getTool, toolHref, toolsIn, TOOLS } from "@/lib/registry";
import { isKnownPath } from "@/lib/paths";
import { trackView } from "@/lib/track";
import { LOCALE_COOKIE, msg, splitLocale, withLocale, type Locale } from "@/lib/i18n";
import { useLocale, useT } from "@/lib/i18n/client";
import { searchTools, suggestedTools } from "@/lib/search";
import { prefsStore, recentsStore, resolveTheme, setTheme } from "@/lib/stores";
import { Logo } from "./logo";

const ShellCtx = createContext<{ openSearch: () => void }>({ openSearch: () => {} });
export const useShell = () => useContext(ShellCtx);

const toItem = (t: (typeof TOOLS)[number], tr: (s: string) => string): PaletteItem => ({ slug: t.slug, name: tr(t.name), description: tr(t.short), category: t.category });

const FOOTER_LINKS = [
  { href: "/about/", label: msg("About") },
  { href: "/contact/", label: msg("Contact and tool requests") },
  { href: "/privacy/", label: msg("Privacy") },
  { href: "/settings/", label: msg("Settings") },
  { href: "/support/", label: msg("Support Atelino") },
];

/** The current path without its language prefix. */
function usePath() {
  return splitLocale(usePathname() ?? "/").path;
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const path = usePath();
  const is = (href: string) => path === href || path === href.replace(/\/$/, "");
  // A tool page highlights its category.
  const toolSlug = path.startsWith("/tools/") ? path.split("/")[2] : null;
  const toolCat = toolSlug ? getTool(toolSlug)?.category : null;
  return (
    <nav aria-label={t("Main")} className="flex flex-col gap-0.5" onClick={(e) => (e.target as HTMLElement).closest("a") && onNavigate?.()}>
      <NavItem href="/" label={t("Home")} active={path === "/"} />
      <NavItem href="/all-tools/" label={t("All tools")} count={TOOLS.length} active={is("/all-tools/")} />
      <NavItem href="/recent/" label={t("Recent")} active={is("/recent/")} />
      <NavItem href="/favorites/" label={t("Saved")} active={is("/favorites/")} />
      <p className="px-2.5 pb-1 pt-4 text-xs font-semibold text-muted">{t("Categories")}</p>
      {activeCategories().map((c) => (
        <NavItem
          key={c.slug}
          href={categoryHref(c.slug)}
          label={t(c.name)}
          category={c.slug}
          count={toolsIn(c.slug).length}
          active={is(categoryHref(c.slug)) || toolCat === c.slug}
        />
      ))}
    </nav>
  );
}

function SidebarBody({ onNavigate, onSearch }: { onNavigate?: () => void; onSearch: () => void }) {
  const t = useT();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[var(--tk-topbar)] shrink-0 items-center border-b border-border px-4">
        <Link href="/" className="rounded-md" onClick={onNavigate} aria-label={t("Atelino home")}>
          <Logo />
        </Link>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        <div className="mb-3">
          <SearchTrigger onOpen={onSearch} />
        </div>
        <Suspense fallback={null}>
          <SidebarNav onNavigate={onNavigate} />
        </Suspense>
      </div>
      <div className="flex shrink-0 flex-col gap-0.5 border-t border-border p-3">
        {FOOTER_LINKS.map((l) => (
          <Link key={l.href} href={l.href} onClick={onNavigate} className="rounded-md px-2.5 py-2 text-sm text-secondary hover:bg-surface-2 hover:text-text">
            {t(l.label)}
          </Link>
        ))}
      </div>
    </div>
  );
}

function TopCrumbs() {
  const t = useT();
  const path = usePath();
  const parts = path.split("/").filter(Boolean);
  const items: { href?: string; label: string }[] = [{ href: "/", label: "Atelino" }];
  if (!isKnownPath(path)) {
    items.push({ label: t("Not found") });
  } else if (parts[0] === "tools" && parts[1]) {
    const tool = getTool(parts[1]);
    const c = tool && getCategory(tool.category);
    if (c) items.push({ href: categoryHref(c.slug), label: t(c.title) });
    items.push({ label: tool ? t(tool.name) : t("Not found") });
  } else if (parts[0]) {
    const c = getCategory(parts[0]);
    const names: Record<string, string> = {
      "all-tools": msg("All tools"), recent: msg("Recent"), favorites: msg("Saved"), settings: msg("Settings"),
      contact: msg("Contact"), about: msg("About"), privacy: msg("Privacy"), terms: msg("Terms"), support: msg("Support Atelino"), design: msg("Design system"), admin: msg("Admin"),
    };
    items.push({ label: t(c?.title ?? names[parts[0]] ?? "Not found") });
  }
  if (items.length === 1) return <span className="text-sm font-semibold">Atelino</span>;
  return <Breadcrumb items={items} label={t("Breadcrumb")} />;
}

function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}

/** Switches to the same page in the other language and remembers the choice. */
function LanguageSwitch() {
  const t = useT();
  const locale = useLocale();
  const path = usePath();
  const other: Locale = locale === "fr" ? "en" : "fr";
  const href = withLocale(other, path);
  return (
    <a
      href={href}
      hrefLang={other}
      lang={other}
      onClick={() => {
        document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
      }}
      title={t("Change language")}
      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-sm font-semibold text-text hover:bg-surface-2"
    >
      <Languages className="size-4" aria-hidden="true" />
      {other === "fr" ? "FR" : "EN"}
      <span className="sr-only">{other === "fr" ? " – lire en français" : " – read in English"}</span>
    </a>
  );
}

function ThemeButton() {
  const t = useT();
  const resolved = useSyncExternalStore(
    subscribeTheme,
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => null,
  );
  const dark = resolved === "dark";
  return (
    <IconButton
      variant="secondary"
      size="sm"
      aria-label={dark ? t("Switch to light theme") : t("Switch to dark theme")}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
    </IconButton>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();
  const item = (tool: (typeof TOOLS)[number]) => toItem(tool, t);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const openSearch = useCallback(() => {
    setMenuOpen(false);
    setSearchOpen(true);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Marks the page as interactive (used by the e2e tests to wait for hydration).
  useEffect(() => {
    document.documentElement.dataset.hydrated = "";
  }, []);

  // One anonymous page-view count per page (see src/lib/track.ts).
  const fullPath = usePathname();
  useEffect(() => {
    if (fullPath) trackView(location.pathname);
  }, [fullPath]);

  // Follow the system theme while the user hasn't picked one.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => {
      if (prefsStore.get().theme === "system") document.documentElement.dataset.theme = resolveTheme("system");
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const recents = recentsStore.use();
  const emptyItems = (recents.length ? recents.map((r) => getTool(r.slug)).filter((x) => !!x) : suggestedTools()).slice(0, 5).map(item);

  return (
    <ShellCtx.Provider value={{ openSearch }}>
      <ToastProvider>
        <a href="#main" className="sr-only z-50 rounded-md bg-surface px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          {t("Skip to content")}
        </a>
        <div className="lg:pl-[var(--tk-sidebar)]">
          <aside className="fixed inset-y-0 left-0 z-30 hidden w-[var(--tk-sidebar)] border-r border-border bg-surface lg:block">
            <SidebarBody onSearch={openSearch} />
          </aside>

          <header className="sticky top-0 z-20 flex h-[var(--tk-topbar)] items-center gap-3 border-b border-border bg-bg/95 px-4 backdrop-blur lg:px-7">
            <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
              <Dialog.Trigger asChild>
                <Button variant="secondary" size="sm" className="lg:hidden" icon={<Menu className="size-4" aria-hidden="true" />}>
                  {t("Menu")}
                </Button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40 lg:hidden" />
                <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-[min(var(--tk-sidebar),85vw)] bg-surface shadow-pop lg:hidden">
                  <Dialog.Title className="sr-only">{t("Menu")}</Dialog.Title>
                  <SidebarBody onNavigate={() => setMenuOpen(false)} onSearch={openSearch} />
                  <Dialog.Close asChild>
                    <IconButton size="sm" aria-label={t("Close menu")} className="absolute right-3 top-3">
                      <X className="size-4" aria-hidden="true" />
                    </IconButton>
                  </Dialog.Close>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <div className="hidden min-w-0 flex-1 sm:block">
              <Suspense fallback={null}>
                <TopCrumbs />
              </Suspense>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden md:inline-flex" role="status">
                <DeviceBadge />
              </span>
              <SearchTrigger variant="button" onOpen={openSearch} />
              <LanguageSwitch />
              <ThemeButton />
            </div>
          </header>

          <main id="main" tabIndex={-1} className="mx-auto min-h-[calc(100dvh-var(--tk-topbar))] max-w-[var(--tk-content-max)] px-4 py-8 outline-none lg:px-7">
            {children}
          </main>

          <footer className="border-t border-border bg-surface">
            <div className="mx-auto grid max-w-[var(--tk-content-max)] gap-8 px-4 py-10 text-sm sm:grid-cols-2 lg:grid-cols-4 lg:px-7">
              <div>
                <Logo />
                <p className="mt-3 text-muted">{t("Free tools for files and text. They run in your browser, so nothing you open is uploaded and nothing is held back for a paid plan.")}</p>
              </div>
              <FooterCol title={t("Categories")} links={activeCategories().map((c) => ({ href: categoryHref(c.slug), label: t(c.title) }))} />
              <FooterCol title={t("Popular")} links={suggestedTools(4).map((x) => ({ href: toolHref(x.slug), label: t(x.name) }))} />
              <FooterCol title="Atelino" links={[{ href: "/all-tools/", label: t("All tools") }, ...FOOTER_LINKS.map((l) => ({ ...l, label: t(l.label) })), { href: "/terms/", label: t("Terms") }]} />
            </div>
          </footer>
        </div>

        <PwaSetup />
        <CommandPalette
          open={searchOpen}
          onOpenChange={setSearchOpen}
          items={TOOLS.map(item)}
          emptyItems={emptyItems}
          search={(q) => searchTools(q).map(item)}
          onPick={(i) => {
            setSearchOpen(false);
            router.push(withLocale(locale, toolHref(i.slug)));
          }}
        />
      </ToastProvider>
    </ShellCtx.Provider>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <p className="font-semibold">{title}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-secondary hover:text-text">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
