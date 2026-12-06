# Build log

Screens are from `recon.md`. Screenshots are in `clone-screens/` at 1280×900, with
`-mobile` versions at 390px. "Checked" means a scripted browser run went
through the flow on the production build: no console errors, zero requests to
other hosts, no sideways scroll at 390, 1280 or 1440px.

| ID | screen | date | status | missing | harder than expected |
| --- | --- | --- | --- | --- | --- |
| S01 | App shell | 2026-12-06 | done | language switch (one locale only) | `usePathname` needs a Suspense boundary when Cache Components is on |
| S02 | Home | 2026-12-06 | done | picker for mixed file types is a plain list, not a dialog | the clipboard can be blocked, so a paste box is the fallback |
| S03 | Search palette | 2026-12-06 | done | — | fuzzy matching needed 2 edits for swapped letters ("jsno") |
| S04 | All tools | 2026-12-06 | done | — | — |
| S05 | Category hub | 2026-12-06 | done | "Most used" only shows once a category has more than 3 tools | — |
| S06a | Tool page: files | 2026-12-06 | done | drag to reorder; IndexedDB handoff between tools | real 404 for unknown slugs needed a proxy rewrite, because the page shell is sent before the slug is checked |
| S06b | Tool page: text | 2026-12-06 | done | — | Chrome's `JSON.parse` errors give no position, so I wrote an error locator |
| S06c | Tool page: generator | — | not started | no generator tools yet (QR, password are should-haves) | — |
| S06d | Tool page: studio | — | not started | could-have | — |
| S07 | Tool page content | 2026-12-06 | done | — | — |
| S08 | Recent | 2026-12-06 | done | — | — |
| S09 | Saved (favorites) | 2026-12-06 | done | — | — |
| S10 | Settings | 2026-12-06 | done | — | — |
| S11 | Contact | 2026-12-06 | partial | email sending needs Resend env vars (`/replica-backend`) | — |
| S12 | About, privacy, terms | 2026-12-06 | partial | privacy and terms are drafts that need review | — |
| S13 | Guides | — | skip | their SEO content, out of scope | — |
| S14 | Offline / install | — | not started | service worker and manifest (should-have) | — |
| S15 | 404 | 2026-12-06 | done | — | — |

Tools built: Merge PDF, Image Compressor, JSON Formatter.

Checked flows: F01 (drop on home → Merge, downloads a 5-page PDF), F02 (paste
JSON → formatter, prefilled), F03 (Ctrl K, "shrink" → Image Compressor, Enter
opens it), F04, F05 (samples, reorder, corrupt file blocks merge), F06 (sample
photo 3.3 MB → 349 KB WebP), F07 (trailing comma → "Line 2, column 12"), F09,
F10, F11. Merge by keyboard only: done. Not built: F08 (handoff), F12
(offline), F13 (language).

Unit tests: `npm test` (10 tests: JSON locator, registry links, file and text
sniffing, search).

Deviation from `architecture.md`: home → tool handoff keeps files in memory during
client-side navigation (`src/lib/inbox.ts`) instead of IndexedDB. Files never
touch storage, but a full reload drops them. The IndexedDB handoff is still
needed for "Continue in" across tabs and is listed under F08.
