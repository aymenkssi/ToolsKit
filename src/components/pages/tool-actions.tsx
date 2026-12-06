"use client";

import { useEffect } from "react";
import { useToast } from "@/components/ui/feedback";
import { SaveToggle } from "@/components/ui/overlays";
import { favoritesStore, recordRecent, toggleFavorite } from "@/lib/stores";

export function ToolActions({ slug }: { slug: string }) {
  const toast = useToast();
  const favs = favoritesStore.use();
  useEffect(() => recordRecent(slug), [slug]);
  return (
    <SaveToggle
      saved={favs.some((f) => f.slug === slug)}
      onToggle={() => toast(toggleFavorite(slug) ? "Saved. Find it under Saved in the menu." : "Removed from saved tools")}
    />
  );
}
