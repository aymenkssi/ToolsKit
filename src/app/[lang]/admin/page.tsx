import type { Metadata } from "next";
import { AdminPanel } from "@/components/pages/admin";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Admin"), robots: { index: false, follow: false } };
}

export default async function AdminPage() {
  const tr = await getT();
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">{tr("Admin")}</h1>
        <p className="mt-2 text-secondary">{tr("Site settings and anonymous usage counts. Only you can open this page.")}</p>
      </header>
      <AdminPanel />
    </div>
  );
}
