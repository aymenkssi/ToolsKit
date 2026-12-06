import type { Metadata } from "next";
import { FavoritesList } from "@/components/pages/tool-list";

export const metadata: Metadata = { title: "Saved tools" };

export default function FavoritesPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl">Saved tools</h1>
        <p className="mt-2 text-secondary">The tools you keep coming back to. Kept in this browser only.</p>
      </header>
      <FavoritesList />
    </div>
  );
}
