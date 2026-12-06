import type { Metadata } from "next";
import { SettingsPanel } from "@/components/pages/settings-panel";
import { alternates, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Settings"), alternates: await alternates("/settings/") };
}

export default async function SettingsPage() {
  const tr = await getT();
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">{tr("Settings")}</h1>
        <p className="mt-2 text-secondary">{tr("These choices are stored in this browser and nowhere else.")}</p>
      </header>
      <SettingsPanel />
    </div>
  );
}
