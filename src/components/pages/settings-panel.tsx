"use client";

import { Download, Trash2 } from "lucide-react";
import { useInstall, useOfflineReady } from "@/components/shell/pwa";
import { Button } from "@/components/ui/button";
import { SettingsRow } from "@/components/ui/display";
import { useToast } from "@/components/ui/feedback";
import { Checkbox, Select } from "@/components/ui/forms";
import { ConfirmDialog } from "@/components/ui/overlays";
import { clearLocalData, favoritesStore, prefsStore, recentsStore, setTheme, type Theme } from "@/lib/stores";
import { useT } from "@/lib/i18n/client";

export function SettingsPanel() {
  const tr = useT();
  const toast = useToast();
  const prefs = prefsStore.use();
  const favs = favoritesStore.use();
  const recents = recentsStore.use();
  const offline = useOfflineReady();
  const [install, promptInstall] = useInstall();
  return (
    <div className="divide-y divide-border rounded-lg border border-border bg-surface px-4">
      <SettingsRow
        label={tr("Theme")}
        description={tr("Light, dark, or follow your device.")}
        control={
          <Select aria-label={tr("Theme")} className="w-44" value={prefs.theme} onChange={(e) => setTheme(e.target.value as Theme)}>
            <option value="system">{tr("Match my device")}</option>
            <option value="light">{tr("Light")}</option>
            <option value="dark">{tr("Dark")}</option>
          </Select>
        }
      />
      <SettingsRow
        label={tr("Use offline")}
        description={offline ? tr("Every tool is saved on this device and works without a connection.") : tr("Tools are saved on this device after your first visit, then work without a connection.")}
        control={<span className="text-sm text-muted">{offline ? tr("Ready") : tr("Getting ready…")}</span>}
      />
      <SettingsRow
        label={tr("Install as an app")}
        description={tr("Opens in its own window, from your dock, home screen or start menu.")}
        control={
          install === "installed" ? (
            <span className="text-sm text-muted">{tr("Installed")}</span>
          ) : install === "ready" ? (
            <Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void promptInstall()}>
              {tr("Install Atelino")}</Button>
          ) : (
            <span className="max-w-56 text-right text-sm text-muted">{tr("Use your browser's menu: “Install” or “Add to Home Screen”.")}</span>
          )
        }
      />
      <SettingsRow
        label={tr("Usage statistics")}
        description={tr("Atelino counts page views and tool uses as anonymous daily totals: no cookie, no identifier, nothing about your files.")}
        control={<Checkbox label={tr("Count my visits")} checked={!prefs.analyticsOptOut} onChange={(e) => prefsStore.set({ ...prefsStore.get(), analyticsOptOut: !e.target.checked })} />}
      />
      <SettingsRow
        label={tr("Saved tools and history")}
        description={tr("{saved} saved, {recent} recent. Your files are never stored, so they aren't affected.", { saved: favs.length, recent: recents.length })}
        control={
          <ConfirmDialog
            danger
            title={tr("Clear saved tools and history?")}
            body={tr("This removes your saved tools, your recent list and your theme choice from this browser. It can't be undone.")}
            confirmLabel={tr("Clear data")}
            onConfirm={() => {
              clearLocalData();
              toast(tr("Saved tools and history cleared"));
            }}
            trigger={
              <Button variant="secondary" size="sm" icon={<Trash2 className="size-4" aria-hidden="true" />}>
                {tr("Clear data")}</Button>
            }
          />
        }
      />
    </div>
  );
}
