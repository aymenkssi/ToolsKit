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
| S06a | Tool page: files | 2026-12-06 | done | drag to reorder (arrow buttons only) | real 404 for unknown slugs needed a proxy rewrite, because the page shell is sent before the slug is checked |
| S06b | Tool page: text | 2026-12-06 | done | — | Chrome's `JSON.parse` errors give no position, so I wrote an error locator |
| S06c | Tool page: generator | 2026-12-06 | done | — | QR PNG download: `fetch()` on a data URL is blocked by our own CSP, so it is decoded by hand |
| S06d | Tool page: studio | — | not started | could-have | — |
| S07 | Tool page content | 2026-12-06 | done | — | — |
| S08 | Recent | 2026-12-06 | done | — | — |
| S09 | Saved (favorites) | 2026-12-06 | done | — | — |
| S10 | Settings | 2026-12-06 | done | — | install button only appears where the browser offers `beforeinstallprompt` (Chromium) |
| S11 | Contact | 2026-12-06 | partial | email sending needs Brevo env vars (`/replica-backend`) | — |
| S12 | About, privacy, terms | 2026-12-06 | partial | privacy and terms are drafts that need review | — |
| S13 | Guides | — | skip | their SEO content, out of scope | — |
| S14 | Offline / install | 2026-12-06 | done | — | Turbopack workers read their settings from their URL's query string; a cached response served for them must not carry another URL (see BUG-007) |
| S15 | 404 | 2026-12-06 | done | — | — |

Tools built (14): Merge PDF, Compress PDF, Split PDF, Image Compressor,
Image Converter, Image Resizer, Remove Metadata, JSON Formatter, CSV to JSON,
JWT Decoder, Regex Tester, Word Counter, Password Generator, QR Code Maker.

Checked flows: F01 (drop on home → Merge, downloads a 5-page PDF), F02 (paste
JSON → formatter, prefilled), F03 (Ctrl K, "shrink" → Image Compressor, Enter
opens it), F04, F05 (samples, reorder, corrupt file blocks merge), F06 (sample
photo 3.3 MB → 349 KB WebP), F07 (trailing comma → "Line 2, column 12"), F09,
F10, F11. Merge by keyboard only: done. Not built: F08 (handoff), F12
(offline), F13 (language).

Unit tests: `npm test` (34 tests: JSON locator, registry links, sniffing, search,
page ranges, CSV, JWT, text stats, passwords, metadata stripping).

Deviation from `architecture.md`: home → tool handoff keeps files in memory during
client-side navigation (`src/lib/inbox.ts`) instead of IndexedDB. Files never
touch storage, but a full reload drops them. The IndexedDB handoff is still
needed for "Continue in" across tabs and is listed under F08.

## Second pass (2026-12-06): gaps from `parity.md`

| item | status | notes |
| --- | --- | --- |
| F08 hand-off | done | `src/lib/handoff.ts`: IndexedDB store `tk/handoff`, read once and deleted in the same transaction, expires after an hour, in-memory fallback. The "Next, with this result" row only appears once a tool has a result, and only for single files. |
| Compress PDF | done | Tidy copies pages into a fresh file (drops unused objects and metadata). Squeeze renders pages with pdf.js and rebuilds the PDF from JPEGs. **Bigger than it looked**: pdf.js needs its fonts, CMaps and wasm decoders, copied from `node_modules` to `public/vendor/pdfjs/` at build (gitignored), and `'wasm-unsafe-eval'` in the CSP. |
| Split PDF | done | ranges, fixed size, every page; several files come back as one zip (fflate, stored, not recompressed). |
| Image Converter, Resizer, Remove Metadata | done | AVIF output is offered only where the browser can encode it (not Chromium today). Metadata is cut losslessly from JPEG, PNG and WebP; rotated photos are redrawn upright. |
| CSV to JSON, JWT, Regex, Word Counter, Password, QR | done | the regex runs in a worker so a runaway pattern is stopped after 1.5 s. |
| PWA | done | `/sw.js` is a route handler prerendered at build: it lists every page and every file in `.next/static` (64 files, 3.5 MB), so a tool never opened still works offline after the first visit. Hand-written, no Serwist (needs webpack). |
| Contact email | not done | configuration only: `BREVO_API_KEY`, `CONTACT_TO`, `CONTACT_FROM`. No key in this environment. |

Deviation from `architecture.md`: the home page still hands files over in
memory (fast, never stored). IndexedDB is used for tool-to-tool hand-off,
where the plan put it.
| brand | 2026-12-06 | done | Plainbench name, plum palette, interim bench mark, 11 strings rewritten, sweep clean | trademark and handle checks still to run; logo is interim |
| launch | 2026-12-06 | done | landing sections on home, pricing (free), store listing passes listing.py, launch plan | Smallpdf pricing not read; fixes #1 #3 #8 to build before posting |
| rename | 2026-12-06 | done | Atelino on atelino.fr, owner's choice; OG image redone; 125 e2e pass, sweep clean | INPI/EUIPO checks to run; Atelio name is close |
| i18n | 2026-12-06 | done | English and French: /fr/ routes, top-bar switch remembered in a cookie, French browsers sent to /fr/ on first visit, every page, tool, registry entry and tool message translated (788 strings), French byte units and dates, French search words, hreflang links; 45 unit and 133 e2e pass (8 new French cases), sweep clean | French copy by Claude, worth a read by a native speaker before launch; manifest and store listing are English only |
| admin | 2026-12-07 | done | /admin/ (EN and FR): sign-in with ADMIN_PASSWORD, Brevo key/recipient/sender saved in MongoDB (key encrypted), test email; anonymous daily counters via /api/hit with visitor opt-out; dashboard with totals, daily chart, top pages/tools, language, device; privacy page and Settings updated; 56 unit and 137 e2e pass | MongoDB untested against a real cluster here (no database in this environment; the memory store runs the same code paths above the driver); CNIL exemption to confirm |
| waselni-structure | 2026-12-07 | done | admin in tabs (Statistics, Emails, Settings, Security; tab kept in the URL hash); Dockerfile + docker-compose.yml on Waselni's model: MongoDB 7 container on a private network, app behind Traefik (network web, websecure, letsencrypt, www to apex), secrets only in .env; admin cookie Secure when SITE_URL is https, origin check reads X-Forwarded-Host; 56 unit and 137 e2e pass | image not built here (no Docker daemon); Next standalone output loops on proxy rewrites in 16.5, so the image runs next start |
| seo | 2026-12-07 | done | sitemap.xml (54 URLs with hreflang twins), robots.txt, unique title and 90-160 char description per page in EN and FR, canonical + hreflang + full social tags per page, JSON-LD (WebSite, WebApplication free offer, BreadcrumbList, FAQPage from visible questions, category ItemList), noindex on personal pages and 404, optional Search Console/Bing codes; e2e/seo.spec.ts (6 cases); 56 unit and 143 e2e pass | Search Console and Bing submission after launch (owner); ranking needs links and time; French copy worth a native read |
| lot 1 | 2026-12-07 | done | 14 text and developer tools (Base64, URL, UUID, hash, timestamp, JSON↔YAML, HTML entities, number bases, case, slug, sort/dedupe lines, text compare, lorem ipsum, colour), all in EN and FR (344 new strings, 1239 in all); shared TextTransform layout; design-system page moved to /design-system/ so the Design category owns /design/; 83 unit and 170 e2e pass | catalogue now 28 tools against ~560; PDF/image lot 2 next if wanted; French copy worth a native read |
| lot 2 | 2026-12-07 | done | 12 PDF and image tools: PDF editor (text, pen, highlight, white-out, box, image, signature, date; drag, resize, undo/redo, keyboard), Sign PDF, Organize/Rotate/Delete pages, PDF to JPG, JPG to PDF, page numbers, watermark, PDF to text, crop and rotate images; pdf-lib changes in src/lib/pdf-ops.ts with unit tests (rotated pages handled by a page frame matrix); pdf.js page view shared by all; 351 new French strings (1590 in all); 89 unit and 199 e2e pass | no OCR; built-in fonts only (WinAnsi); no real text editing or redaction; no certificate signatures |
| pdf text editing | 2026-12-06 | done | click any line of a PDF's own text to retype or erase it: lines from pdf.js grouped by baseline, ink and paper colours read from the drawn page, closest built-in font, bold detected | the old text stays in the file under a cover (not a redaction); built-in fonts only |
| lot 3 | 2026-12-06 | done | 11 tools: Protect/Unlock PDF (qpdf WebAssembly, classic worker in public/workers), OCR PDF and Image to Text (Tesseract, worker/engine/languages copied to /vendor/tesseract by scripts/copy-vendor.mjs, invisible text layer drawn with pdf-lib), Word and Excel to PDF (sandboxed preview frame printed by the browser), Compress/Trim Video, Video to GIF, Video to MP3, Audio Converter (mediabunny on WebCodecs, MP3 through its WebAssembly encoder, GIF with gifenc); CSP gains media-src blob:; build-time-only packages moved to devDependencies to keep the image small; 277 new French strings (1873 in all); 94 unit and 211 e2e pass | Word/Excel go through the print window, not a direct download; video needs a browser with WebCodecs encoders (recent Chrome, Edge, Safari, Firefox); OCR is French and English only |
