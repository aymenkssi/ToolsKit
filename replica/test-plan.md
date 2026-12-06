# Test plan: ToolsKit

Build: 1cca524 (first pass 595fcfb)  Date: 2026-12-06  Env: local production build (`next build && next start`), Chromium 1.63 (Playwright), no seed data needed (everything is client-side).

How to run:

```bash
npm test          # 34 unit tests (Vitest)
npm run e2e       # builds, then 125 Playwright tests (desktop 1280×900 + Pixel 7)
```

Every e2e test also fails on: any console error, any 5xx response, **any
request to a host other than the app** (the zero-upload promise), and axe
WCAG 2.2 AA violations on each screen it checks. Tests run with reduced
motion, so colour transitions don't confuse axe. The service worker is blocked
everywhere except `f12-offline.spec.ts`, which tests it.

Edge-case checklist applied to every flow. Items marked n/a don't apply to an app with
no accounts and no server data: expired session, second user's data, time
zones, payments.

| case | flow | type | steps | expected | auto | result |
| --- | --- | --- | --- | --- | --- | --- |
| F01-H1 | drop a file on home | happy | choose 2 PDFs on / | lands on Merge PDF with both queued, 5 pages | e2e | pass |
| F01-E1 | | edge: single image | choose a PNG on / | picker lists the 4 image tools; Image Compressor opens with output ready | e2e | pass |
| F01-E2 | | edge: unsupported type | choose a .xyz on / (.txt now opens Word Counter) | "not supported" message, stays on / | e2e | pass |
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
| F04-E1 | | edge: directory filter | "exif", then gibberish | Remove Metadata first, then empty state | e2e | pass |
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
| F08-H1 | Continue in (handoff) | happy | merge samples, Next: Compress it | compress has merged.pdf, 5 pages; ?from= removed; axe clean | e2e | pass |
| F08-H2 | | happy: text | JSON, Next: Turn it into CSV | CSV result ready | e2e | pass |
| F08-E1 | | edge: refresh after handoff | split, Next: Compress, reload | clean tool (handoff is read once) | e2e | pass |
| F08-E2 | | edge: zip result | split into 6 | no Next row for a zip | e2e | pass |
| F08-N1 | | negative: unknown id | ?from=made-up | empty tool, param removed | e2e | pass |
| F09-H1 | saved tools | happy | Save, see in Saved, unsave | lists update; empty state passes axe | e2e | pass |
| F09-E1 | | edge: two tabs at once | save in tab A | tab B's list updates | e2e | pass |
| F09-E2 | | edge: corrupt storage | garbage and a deleted slug in localStorage | empty state; unknown slug skipped | e2e | pass |
| F10-H1 | recent | happy | open 2 tools, view Recent, clear | newest first, cleared | e2e | pass |
| F11-H1 | settings | happy | theme dark, reload | stays dark, select shows dark | e2e | pass |
| F11-E1 | | edge: destructive confirm | Clear data, Enter on Cancel, then confirm | Cancel focused first and keeps data; confirm clears | e2e | pass |
| F12-H1 | offline install | happy | first visit, offline, open Split PDF (never opened) | page loads, "Offline" badge, split works | e2e | pass (was BUG-007) |
| F12-H2 | | happy | offline: all tools, a hub, QR | 200 from cache, QR renders | e2e | pass |
| F12-E1 | | edge: page never cached | offline /design/ | redirected to /offline/, no errors, axe clean | e2e | pass (was BUG-008) |
| F12-H3 | | happy | manifest, icons, settings | valid manifest, icons 200, "Every tool is saved" | e2e | pass |
| F13 | language | — | — | not built | — | not run |
| CP-H1 | Compress PDF | happy: Tidy | bloated 3-page PDF | smaller, 3 pages, under 50 KB | e2e | pass |
| CP-H2 | | happy: Squeeze | 1-page photo PDF | under a third of the size, 1 page | e2e | pass |
| CP-E1 | | edge: nothing to gain | Squeeze a text-only PDF | "already compact", no download | e2e | pass |
| CP-N1 | | negative | encrypted, fake PDF | password message, "couldn't be read" | e2e | pass |
| SP-H1 | Split PDF | happy | "1-2, 4, 5-" | zip of 3 PDFs with 2, 1, 2 pages; axe clean | e2e | pass (was BUG-006) |
| SP-N1 | | negative | "9", "4-2", "two" | message each, aria-invalid, button off | e2e | pass |
| SP-E1 | | edge: keyboard | arrow keys between modes | fixed size, 2 files | e2e | pass |
| IC-H1 | Image Converter | happy | sample PNG to JPEG | `sample-photo.jpg`, JPEG bytes | e2e | pass |
| IC-E1 | | edge: GIF input | 1×1 GIF | first-frame note, PNG out | e2e | pass |
| IC-E2 | | edge: browser support | AVIF offered only if encodable | matches the browser | e2e | pass |
| IC-N1 | | negative | text named .png | "couldn't be opened" | e2e | pass |
| IR-H1 | Image Resizer | happy | width 800, locked | 800 × 500 PNG downloaded | e2e | pass (was BUG-005) |
| IR-E1 | | edge | unlocked, 200% | sides independent; upscale warning | e2e | pass |
| IR-N1 | | negative | empty width | message, download off | e2e | pass |
| RM-H1 | Remove Metadata | happy | JPEG with GPS, camera, comment | all listed; download has none, ICC kept, image bytes identical | e2e | pass |
| RM-E1 | | edge: rotated photo | orientation 6 | redrawn upright, no EXIF | e2e | pass |
| RM-E2 | | edge: clean image | sample | "No hidden data found" | e2e | pass |
| CJ-H1 | CSV to JSON | happy | example with quotes, accents | typed objects | e2e | pass |
| CJ-E1 | | edge | semicolons, swap, download | detected; CRLF CSV file | e2e | pass |
| CJ-N1 | | negative | unclosed quote | explained; Copy off | e2e | pass |
| JW-H1 / N1 | JWT Decoder | happy, negative | example; "not-a-token" | claims and Expired; "has 3 parts" | e2e | pass |
| RX-H1 / N1 | Regex Tester | happy, negative | example; "(unclosed"; `(a+)+$` | 2 highlighted matches; error; stopped after 1.5 s, page still works | e2e | pass |
| WC-H1 | Word Counter | happy, emoji, accents | mixed text | 8 words, 3 sentences, 2 paragraphs | e2e | pass |
| PW-H1 / N1 | Password Generator | happy, negative | sets and length; no sets | regex-checked output; message | e2e | pass |
| QR-H1 / N1 / E1 | QR Code Maker | happy, negative, routing | PNG 512 and SVG; 3500 chars; light colours; pasted URL on home | files; errors; opens QR with the link | e2e | pass |
| C-E1 | contact | edge: empty submit | Send | errors, focus on Email, axe clean | e2e | pass |
| C-N1 | | negative: email not configured | valid form | "isn't set up yet" (503) | e2e | pass |
| C-N2 | | negative: API abuse | bad email, honeypot, non-JSON | 400, 204 (silently dropped), 400 | e2e | pass |
| M-* | all 25 pages at phone width | edge: mobile | Pixel 7 | heading visible, no sideways scroll, axe clean | e2e | pass (25) |
| M-menu | | edge: mobile nav | Menu → Images | drawer opens, navigates, closes | e2e | pass |
| D-* | dark theme | edge | 7 pages in dark | axe clean | e2e | pass (7) |

## Manual pass (not automated)

| check | how | result |
| --- | --- | --- |
| Contact email actually arrives | needs `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | not run: no key in this environment |
| Real screen reader (VoiceOver / NVDA) | read through home, Merge, search palette | not run: no screen reader here. axe and keyboard checks pass |
| Firefox and Safari | `createImageBitmap` and `OffscreenCanvas.convertToBlob` support, WebP encode in Safari | not run: Chromium only here |
| Very large merges (several hundred MB) | memory behaviour near the 500 MB limit | not run |
| Install prompt | Chrome on desktop and Android: install, open from the dock | not run: headless browser has no install UI |
| QR codes scan | point a phone at a printed code | not run: no phone here. Codes come from the `qrcode` library |
