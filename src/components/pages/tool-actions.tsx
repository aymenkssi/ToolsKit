"use client";

import { useEffect } from "react";
import { useToast } from "@/components/ui/feedback";
import { SaveToggle } from "@/components/ui/overlays";
import { favoritesStore, recordRecent, toggleFavorite } from "@/lib/stores";
import { useT } from "@/lib/i18n/client";

export function ToolActions({ slug }: { slug: string }) {
  const tr = useT();
  const toast = useToast();
  const favs = favoritesStore.use();
  useEffect(() => recordRecent(slug), [slug]);
  return (
    <SaveToggle
      saved={favs.some((f) => f.slug === slug)}
      onToggle={() => toast(toggleFavorite(slug) ? tr("Saved. Find it under Saved in the menu.") : tr("Removed from saved tools"))}
    />
  );
}
