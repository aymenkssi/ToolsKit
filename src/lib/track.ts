"use client";

// The anonymous counters, browser side. One small POST to this site per page
// view and per tool result: no cookie, no identifier, nothing about the file.
// Skipped when the reader switched it off in Settings or asks not to be tracked.

import { prefsStore } from "./stores";

function allowed() {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !prefsStore.get().analyticsOptOut && nav.globalPrivacyControl !== true && nav.doNotTrack !== "1";
}

function send(body: object) {
  if (!allowed()) return;
  const data = JSON.stringify(body);
  // text/plain keeps the beacon a simple request. Failures are silent on purpose.
  try {
    if (!navigator.sendBeacon?.("/api/hit/", new Blob([data], { type: "text/plain" }))) {
      void fetch("/api/hit/", { method: "POST", body: data, keepalive: true }).catch(() => {});
    }
  } catch {
    /* offline or blocked: nothing to do */
  }
}

export function trackView(pathname: string) {
  send({ k: "view", p: pathname });
}

const lastUse = new Map<string, number>();
/** Counts a tool producing a result after the reader did something, at most once a minute per tool. */
export function trackToolUse(slug: string) {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return; // the result came from the built-in example
  const now = Date.now();
  if (now - (lastUse.get(slug) ?? 0) < 60_000) return;
  lastUse.set(slug, now);
  send({ k: "tool", s: slug });
}
