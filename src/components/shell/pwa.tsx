"use client";

import { useT } from "@/lib/i18n/client";

import { CloudOff, ShieldCheck } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui/display";

// ---------- install prompt (S14) ----------

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let deferred: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export type InstallState = "unavailable" | "ready" | "installed";
export function useInstall(): [InstallState, () => Promise<void>] {
  const state = useSyncExternalStore<InstallState>(
    subscribe,
    () => (installed || matchMedia("(display-mode: standalone)").matches ? "installed" : deferred ? "ready" : "unavailable"),
    () => "unavailable",
  );
  return [
    state,
    async () => {
      if (!deferred) return;
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      installed = outcome === "accepted";
      emit();
    },
  ];
}

// ---------- offline-ready status ----------

let ready = false;
export function useOfflineReady() {
  return useSyncExternalStore(subscribe, () => ready, () => false);
}

function useOnline() {
  return useSyncExternalStore(
    (l) => {
      addEventListener("online", l);
      addEventListener("offline", l);
      return () => {
        removeEventListener("online", l);
        removeEventListener("offline", l);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

/** Registers the service worker (production only) and listens for the install prompt. */
export function PwaSetup() {
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as InstallEvent;
      emit();
    };
    const onInstalled = () => {
      installed = true;
      deferred = null;
      emit();
    };
    addEventListener("beforeinstallprompt", onPrompt);
    addEventListener("appinstalled", onInstalled);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
      void navigator.serviceWorker.ready.then(() => {
        ready = true;
        emit();
      });
    }
    return () => {
      removeEventListener("beforeinstallprompt", onPrompt);
      removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

/** The top bar's trust badge, which says so when the connection is gone. */
export function DeviceBadge() {
  const t = useT();
  const online = useOnline();
  return online ? (
    <Badge tone="success" icon={ShieldCheck}>{t("On your device · nothing uploaded")}</Badge>
  ) : (
    <Badge tone="accent" icon={CloudOff}>{t("Offline · tools still work")}</Badge>
  );
}
