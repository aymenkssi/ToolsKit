import type { Metadata } from "next";
import { FavoritesList } from "@/components/pages/tool-list";
import { alternates, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Saved tools"), alternates: await alternates("/favorites/") };
}

export default async function FavoritesPage() {
  const tr = await getT();
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl">{tr("Saved tools")}</h1>
        <p className="mt-2 text-secondary">{tr("The tools you keep coming back to. Kept in this browser only.")}</p>
      </header>
      <FavoritesList />
    </div>
  );
}
