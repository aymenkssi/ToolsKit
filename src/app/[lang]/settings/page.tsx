import type { Metadata } from "next";
import { SettingsPanel } from "@/components/pages/settings-panel";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">Settings</h1>
        <p className="mt-2 text-secondary">These choices are stored in this browser and nowhere else.</p>
      </header>
      <SettingsPanel />
    </div>
  );
}
