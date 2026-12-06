import type { Metadata } from "next";
import { SettingsPanel } from "@/components/pages/settings-panel";
import { getT } from "@/lib/i18n/server";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return pageMeta({ title: tr("Settings"), description: tr("Your Atelino preferences, kept on this device."), path: "/settings/", noindex: true });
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
