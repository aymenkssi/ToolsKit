# Test plan: ToolsKit

Build: 595fcfb  Date: 2026-12-06  Env: local production build (`next build && next start`), Chromium 1.63 (Playwright), no seed data needed (everything is client-side).

How to run:

```bash
npm test          # 12 unit tests (Vitest)
npm run e2e       # builds, then 71 Playwright tests (desktop 1280×900 + Pixel 7)
```

Every e2e test also fails on: any console error, any 5xx response, **any
request to a host other than the app** (the zero-upload promise), and axe
WCAG 2.2 AA violations on each screen it checks. Tests run with reduced
motion, so colour transitions don't confuse axe.

Edge-case checklist applied to every flow. Items marked n/a don't apply to an app with
no accounts and no server data: expired session, second user's data, time
zones, payments.

| case | flow | type | steps | expected | auto | result |
| --- | --- | --- | --- | --- | --- | --- |
| F01-H1 | drop a file on home | happy | choose 2 PDFs on / | lands on Merge PDF with both queued, 5 pages | e2e | pass |
| F01-E1 | | edge: single image | choose a PNG on / | lands on Image Compressor, output ready | e2e | pass |
| F01-E2 | | edge: unsupported type | choose a .txt on / | "not supported" message, stays on / | e2e | pass |
| F01-E3 | | edge: accents, emoji, 80-char name | choose such a PDF | name shown in full on hover (title), no sideways scroll | e2e | pass |
| F01-E4 | | edge: back button mid-flow | route to Merge, press Back | home works again | e2e | pass |
| F01-E5 | | edge: refresh mid-flow | route to Merge, reload | clean empty tool (files are never stored) | e2e | pass |
| F01-E6 | | edge: real drag and drop | dragover, then drop a JSON file | "Drop to open" state, then formatter prefilled | e2e | pass |
| F02-H1 | paste on home | happy | clipboard has JSON with accents and emoji, press Paste | formatter with that JSON and the formatted output | e2e | pass |
| F02-E1 | | edge: clipboard blocked | readText rejects | paste box appears focused; pasting into it routes | e2e | pass |
| F02-E2 | | edge: text matches nothing | clipboard "hello there" | message, stays on / | e2e | pass |
| F02-E3 | | edge: empty clipboard | clipboard is spaces | "Your clipboard is empty" | e2e | pass |
| F03-H1 | search | happy | Ctrl K, "combine", Enter | Merge PDF opens; palette passes axe | e2e | pass |
| F03-E1 | | edge: typo | "jsno" | JSON Formatter first | e2e | pass |
| F03-E2 | | edge: no results | "spaceship" | "Ask for it" link | e2e | pass |
| F03-E3 | | edge: keyboard, focus return | open from top bar, Esc | closes, focus back on the Search button | e2e | pass (was BUG-002) |
| F03-E4 | | edge: / shortcut | / in a textarea, then / elsewhere | ignored while typing, opens otherwise | e2e | pass |
| F03-E5 | | edge: arrow keys | ↓, Enter | second result opens | e2e | pass |
| F04-H1 | browse | happy | / → PDF tools card → hub → Merge PDF | correct page, sidebar marks PDF current, axe clean | e2e | pass |
| F04-E1 | | edge: directory filter | "shrink", then gibberish | 1 match, then empty state | e2e | pass |
| F04-N1 | | negative: unknown pages | /nope/, /tools/nope/, /media/ (no tools) | HTTP 404 and the not-found page | e2e | pass (was BUG-003) |
| F04-N2 | | negative: 404 after warm caches | real pages first, then 5 unknown paths | all 404, real pages 200, no hydration error | e2e | pass (was BUG-003, BUG-004) |
| F05-H1 | merge PDFs | happy | add 2 files, move the second up, merge | download `merged.pdf`, pages in the new order (checked by page width) | e2e | pass |
| F05-E1 | | edge: one file | add 1 PDF | hint, button disabled | e2e | pass |
| F05-E2 | | edge: no files of your own | Try two sample PDFs | 2 files, 5 pages | e2e | pass |
| F05-E3 | | edge: double click | double-click Merge | exactly one download | e2e | pass |
| F05-E4 | | edge: keyboard only | sample, reorder, merge with Enter | 5-page download | e2e | pass |
| F05-E5 | | edge: offline after load | go offline, add files, merge | still works | e2e | pass (was BUG-001) |
| F05-N1 | | negative: damaged PDF | add a fake PDF | flagged in red, merge blocked, removable | e2e | pass |
| F05-N2 | | negative: encrypted PDF | add a PDF with an /Encrypt dictionary | "password-protected" message | e2e | pass |
| F05-N3 | | negative: wrong type | add a PNG | refused, queue empty | e2e | pass |
| F06-H1 | compress image | happy | sample photo, download | smaller, `sample-photo-small.webp` | e2e | pass |
| F06-E1 | | edge: max width | 400, then letters | 400 × 250; letters ignored | e2e | pass |
| F06-E2 | | edge: PNG output | choose PNG | quality disabled, size result labelled | e2e | pass |
| F06-E3 | | edge: quality | slider to 20 | new size | e2e | pass |
| F06-E4 | | edge: offline after load | offline, change quality | still re-encodes | e2e | pass (was BUG-001) |
| F06-N1 | | negative: fake image | text file named .jpg | "couldn't be opened", download disabled | e2e | pass |
| F06-N2 | | negative: too big | 51 MB file | refused before decoding | e2e | pass |
| F07-H1 | format JSON | happy | example, then edit | valid, live output, axe clean | e2e | pass |
| F07-E1 | | edge: layouts | 4 spaces, tabs, minify | exact output | e2e | pass |
| F07-E2 | | edge: empty input | clear the box | neutral hint, not an error | e2e | pass |
| F07-E3 | | edge: accents, CJK, emoji | round-trip | unchanged | e2e | pass |
| F07-E4 | | edge: 3 MB input | 30,000 objects | valid within 10 s | e2e | pass |
| F07-E5 | | edge: copy and download | | clipboard matches; `formatted.json` | e2e | pass |
| F07-N1 | | negative: trailing comma | | "Line 2, column 12: Remove the comma before ]", invalid state, axe clean | e2e | pass |
| F08 | Continue in (handoff) | — | — | not built | — | not run |
| F09-H1 | saved tools | happy | Save, see in Saved, unsave | lists update; empty state passes axe | e2e | pass |
| F09-E1 | | edge: two tabs at once | save in tab A | tab B's list updates | e2e | pass |
| F09-E2 | | edge: corrupt storage | garbage and a deleted slug in localStorage | empty state; unknown slug skipped | e2e | pass |
| F10-H1 | recent | happy | open 2 tools, view Recent, clear | newest first, cleared | e2e | pass |
| F11-H1 | settings | happy | theme dark, reload | stays dark, select shows dark | e2e | pass |
| F11-E1 | | edge: destructive confirm | Clear data, Enter on Cancel, then confirm | Cancel focused first and keeps data; confirm clears | e2e | pass |
| F12 | offline install | — | — | not built (no service worker) | — | not run |
| F13 | language | — | — | not built | — | not run |
| C-E1 | contact | edge: empty submit | Send | errors, focus on Email, axe clean | e2e | pass |
| C-N1 | | negative: email not configured | valid form | "isn't set up yet" (503) | e2e | pass |
| C-N2 | | negative: API abuse | bad email, honeypot, non-JSON | 400, 204 (silently dropped), 400 | e2e | pass |
| M-* | all 13 pages at phone width | edge: mobile | Pixel 7 | heading visible, no sideways scroll, axe clean | e2e | pass (13) |
| M-menu | | edge: mobile nav | Menu → Images | drawer opens, navigates, closes | e2e | pass |
| D-* | dark theme | edge | 4 pages in dark | axe clean | e2e | pass (4) |

## Manual pass (not automated)

| check | how | result |
| --- | --- | --- |
| Contact email actually arrives | needs `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | not run: no key in this environment |
| Real screen reader (VoiceOver / NVDA) | read through home, Merge, search palette | not run: no screen reader here. axe and keyboard checks pass |
| Firefox and Safari | `createImageBitmap` and `OffscreenCanvas.convertToBlob` support, WebP encode in Safari | not run: Chromium only here |
| Very large merges (several hundred MB) | memory behaviour near the 500 MB limit | not run |
