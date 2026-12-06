"use client";

import { Download, Trash2 } from "lucide-react";
import { useInstall, useOfflineReady } from "@/components/shell/pwa";
import { Button } from "@/components/ui/button";
import { SettingsRow } from "@/components/ui/display";
import { useToast } from "@/components/ui/feedback";
import { Select } from "@/components/ui/forms";
import { ConfirmDialog } from "@/components/ui/overlays";
import { clearLocalData, favoritesStore, prefsStore, recentsStore, setTheme, type Theme } from "@/lib/stores";

export function SettingsPanel() {
  const toast = useToast();
  const prefs = prefsStore.use();
  const favs = favoritesStore.use();
  const recents = recentsStore.use();
  const offline = useOfflineReady();
  const [install, promptInstall] = useInstall();
  return (
    <div className="divide-y divide-border rounded-lg border border-border bg-surface px-4">
      <SettingsRow
        label="Theme"
        description="Light, dark, or follow your device."
        control={
          <Select aria-label="Theme" className="w-44" value={prefs.theme} onChange={(e) => setTheme(e.target.value as Theme)}>
            <option value="system">Match my device</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </Select>
        }
      />
      <SettingsRow
        label="Use offline"
        description={offline ? "Every tool is saved on this device and works without a connection." : "Tools are saved on this device after your first visit, then work without a connection."}
        control={<span className="text-sm text-muted">{offline ? "Ready" : "Getting ready…"}</span>}
      />
      <SettingsRow
        label="Install as an app"
        description="Opens in its own window, from your dock, home screen or start menu."
        control={
          install === "installed" ? (
            <span className="text-sm text-muted">Installed</span>
          ) : install === "ready" ? (
            <Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void promptInstall()}>
              Install Plainbench
            </Button>
          ) : (
            <span className="max-w-56 text-right text-sm text-muted">Use your browser&apos;s menu: “Install” or “Add to Home Screen”.</span>
          )
        }
      />
      <SettingsRow
        label="Usage statistics"
        description="Plainbench doesn't collect any right now. If it ever does, it will be anonymous and you can switch it off here."
        control={<span className="text-sm text-muted">Nothing collected</span>}
      />
      <SettingsRow
        label="Saved tools and history"
        description={`${favs.length} saved, ${recents.length} recent. Your files are never stored, so they aren't affected.`}
        control={
          <ConfirmDialog
            danger
            title="Clear saved tools and history?"
            body="This removes your saved tools, your recent list and your theme choice from this browser. It can't be undone."
            confirmLabel="Clear data"
            onConfirm={() => {
              clearLocalData();
              toast("Saved tools and history cleared");
            }}
            trigger={
              <Button variant="secondary" size="sm" icon={<Trash2 className="size-4" aria-hidden="true" />}>
                Clear data
              </Button>
            }
          />
        }
      />
    </div>
  );
}
