"use client";

import { Heart, History } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { EmptyState, ToolCard } from "@/components/ui/display";
import { getTool, toolHref } from "@/lib/registry";
import { favoritesStore, recentsStore, storageAvailable } from "@/lib/stores";
import { useT } from "@/lib/i18n/client";

function Skeleton() {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-[76px] animate-pulse rounded-lg bg-surface-2" />
      ))}
    </ul>
  );
}

function Grid({ slugs, favorites }: { slugs: string[]; favorites: Set<string> }) {
  const tr = useT();
  const tools = slugs.map(getTool).filter((t) => !!t);
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((t) => (
        <li key={t.slug}>
          <ToolCard href={toolHref(t.slug)} name={tr(t.name)} description={tr(t.short)} category={t.category} favorite={favorites.has(t.slug)} favoriteLabel={tr("Saved")} />
        </li>
      ))}
    </ul>
  );
}

function PrivateModeNote() {
  const tr = useT();
  if (typeof window === "undefined" || storageAvailable()) return null;
  return <p className="mb-4 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">{tr("This browser isn't letting the site keep data, so this list empties when you close the tab.")}</p>;
}

export function FavoritesList() {
  const tr = useT();
  const favs = favoritesStore.useHydrated();
  if (favs === null) return <Skeleton />;
  return (
    <>
      <PrivateModeNote />
      {favs.length ? (
        <Grid slugs={favs.map((f) => f.slug)} favorites={new Set(favs.map((f) => f.slug))} />
      ) : (
        <EmptyState icon={Heart} title={tr("No saved tools yet")} action={<LinkButton href="/all-tools/" size="sm" variant="secondary">{tr("Browse tools")}</LinkButton>}>
          {tr("Press Save at the top of any tool to keep it here.")}</EmptyState>
      )}
    </>
  );
}

export function RecentList() {
  const tr = useT();
  const recents = recentsStore.useHydrated();
  const favs = favoritesStore.use();
  if (recents === null) return <Skeleton />;
  return (
    <>
      <PrivateModeNote />
      {recents.length ? (
        <div className="flex flex-col gap-4">
          <Grid slugs={recents.map((r) => r.slug)} favorites={new Set(favs.map((f) => f.slug))} />
          <div>
            <Button variant="ghost" size="sm" onClick={() => recentsStore.clear()}>{tr("Clear this list")}</Button>
          </div>
        </div>
      ) : (
        <EmptyState icon={History} title={tr("Tools you open will show up here")} action={<LinkButton href="/all-tools/" size="sm" variant="secondary">{tr("Browse tools")}</LinkButton>}>
          {tr("Tools you open show up here. The list stays on this device.")}</EmptyState>
      )}
    </>
  );
}
