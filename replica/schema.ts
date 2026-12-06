// ToolsKit data model. There is no server database: the core loop runs in the
// browser, so the "schema" is the static tool registry plus browser storage.
// See replica/architecture.md. Planning file: copy into src/lib/ when building.

// ---------- Static registry (built into the app, validated at build time) ----------

export type CategorySlug =
  | "images" | "pdf" | "data" | "developer" | "text" | "design"
  | "files" | "utilities" | "business" | "social" | "security" | "media";

export interface Category {
  slug: CategorySlug;          // URL /[slug]/, stable
  name: string;
  colorToken: string;          // design token name, e.g. "cat-pdf"
  description: string;
}

export type InputKind = "file" | "files" | "text" | "none";

/** A text sniffer used by home paste routing (route.forText). */
export type TextSniffer = "json" | "jwt" | "url" | "csv" | "har" | "regex" | "markdown";

export interface Tool {
  slug: string;                // URL /tools/[slug]/, unique, stable (rename => redirect)
  name: string;
  short: string;               // one-line description, your own words
  category: CategorySlug;      // FK -> Category.slug (checked at build)
  input: InputKind;
  accepts: string[];           // MIME types or ".ext"; [] for text/none
  outputs: string[];           // MIME types produced
  sniff?: TextSniffer[];       // text tools only
  continueIn: { slug: string; label: string }[]; // FK -> Tool.slug (checked at build)
  related: string[];           // FK -> Tool.slug (checked at build)
  featured: boolean;           // shows in home launchpad / hub featured row
  rank: number;                // lower = more popular; ties broken by name
  hasSample: boolean;          // "Try sample" button
  keywords: string[];          // search synonyms, e.g. ["shrink", "reduce size"]
  maxBytes?: number;           // per-file limit; default per category
  updatedAt: string;           // ISO date, shown on the page
  load: () => Promise<{ default: unknown }>; // dynamic import of the workbench component
}

// ---------- localStorage (small, synchronous, per browser profile) ----------

export const STORAGE_KEYS = {
  prefs: "tk:prefs",
  favorites: "tk:favorites",
  recents: "tk:recents",
} as const;

export interface Prefs {
  theme: "light" | "dark" | "system";
  locale: "en";                 // add more when i18n lands
  analyticsOptOut: boolean;
}

export interface Favorite { slug: string; addedAt: string }   // unique by slug
export interface Recent { slug: string; openedAt: string }    // unique by slug, max 30, newest first

export const RECENTS_MAX = 30;

// ---------- IndexedDB (large blobs, shared across tabs) ----------
// database "tk", version 1
//   store "handoff"  keyPath "id"   index "expiresAt"

export interface HandoffFile { name: string; type: string; blob: Blob }

export interface Handoff {
  id: string;                  // crypto.randomUUID()
  from: string;                // Tool.slug
  to: string;                  // Tool.slug
  files?: HandoffFile[];       // either files or text
  text?: string;
  createdAt: number;           // epoch ms
  expiresAt: number;           // createdAt + 1h; janitor deletes past this
}
// Rule: handoff.take(id) reads and deletes in one readwrite transaction (single use).

// ---------- Runtime only (never persisted) ----------

export type JobStatus = "idle" | "queued" | "running" | "done" | "error";

export interface Job<Opts = unknown, Out = unknown> {
  tool: string;
  inputs: File[] | string;
  options: Opts;
  status: JobStatus;
  progress: number;            // 0..1
  result?: Out;
  error?: { code: "too_large" | "encrypted" | "corrupt" | "unsupported" | "cancelled" | "unknown"; message: string };
}

// ---------- Server: one route, no storage ----------

export interface ContactRequest {
  name?: string;
  email: string;
  kind: "contact" | "tool-request";
  message: string;             // max 5000 chars
  hp: string;                  // honeypot, must be empty
}
