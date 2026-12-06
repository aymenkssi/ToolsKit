# Architecture: ToolsKit (a rebuild of Jellykit's core features)

Source: `replica/recon.md`, `replica/features.csv` (2026-12-06).

The thing to get right: **this app has no backend for its core loop.** Every
file is processed in the user's browser, so most of the default stack (Postgres,
auth, payments, jobs) has nothing to do. Adding a server database "because the
template has one" would break the main promise: zero uploads. What the
app needs instead is a solid **client-side framework**: a tool registry,
workers, local storage and an offline cache.

## Stack

| layer | choice | why |
| --- | --- | --- |
| web | Next.js (App Router) + TypeScript | every tool, category and directory page is statically generated from the registry (`generateStaticParams`), so each tool gets its own indexable HTML page. It also leaves room for one server route (contact) |
| styling | Tailwind, tokens from `/replica-design` | fast to build, and the theme is one `data-theme` attribute with CSS variables for light and dark |
| tool runtime | React client components loaded by `next/dynamic`, heavy work in Web Workers through Comlink | nav and search never load tool code. A 200 MB PDF does not freeze the UI |
| file libraries | pdf-lib (write PDFs), pdfjs-dist (render and read), jSquash (WebP/AVIF/JPEG/PNG codecs in WASM), Canvas 2D, Web Crypto, fflate (zip) | all open-source (MIT/Apache) and run offline. Check each licence before adding it |
| search | MiniSearch over the registry, plus a hand-written synonyms map | about 10 KB, fuzzy and prefix matching, and the index is built at build time |
| local storage | `localStorage` for prefs, favorites and recents (small). IndexedDB through `idb` for handoff blobs | `localStorage` is synchronous and small, so it suits prefs. IndexedDB holds large Blobs and is shared across tabs |
| offline / PWA | Serwist (service worker for Next.js) + web manifest | precaches the shell and caches each visited tool's chunks and WASM at runtime |
| database | **none** | no user data leaves the browser. Contact messages are emailed, not stored |
| auth | **none** | no accounts is part of the product |
| payments | **none for now** | the original is free. If you charge later (Pro tools, a desktop app, a team licence), add Stripe Checkout in a later milestone |
| email | Brevo transactional API, from one route handler | the contact / tool-request form. Your own key, a sender verified in Brevo |
| jobs | **none on a server.** One client-side "janitor" that runs at app start | it expires old handoff blobs and trims recents |
| analytics | none at launch, or Plausible / Cloudflare Web Analytics with an opt-out | cookie-free. It never sees tool inputs |
| hosting | Vercel (or Cloudflare Pages) | static pages on a CDN plus one function. Set the headers below |
| tests | Vitest (registry, sniffers, pure tool logic), Playwright (flows + "no upload" network assertion) | the zero-upload claim must be a test, not a slogan |

Required response headers (set in `next.config.ts`):

- `Content-Security-Policy` with `connect-src 'self'` (plus your analytics host if
  you add one). This makes it impossible for tool code to upload anything, and it
  backs up the privacy claim.
- `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.
  Only add these on routes that need `SharedArrayBuffer` (ffmpeg.wasm, multithreaded codecs),
  because they break some embeds. Every route doesn't need them on day one.

## Schema

Server tables: **0**. Client stores: **4** (registry, prefs, favorites/recents,
handoff). Access rules: none needed. All data belongs to the one browser
profile, and the CSP above blocks exfiltration.

The real "schema" is TypeScript, in **`replica/schema.ts`**: the `Tool` and
`Category` registry types, the localStorage keys, the IndexedDB `handoff`
store, and the `Job` runtime type. Summary:

```
Category   slug PK, name, color token, description                (static, build time)
Tool       slug PK, name, short, category -> Category.slug,
           input: file | files | text | none, accepts[], outputs[],
           sniff?: text matcher id, continueIn[{slug,label}], related[],
           featured, rank, hasSample, keywords[], updatedAt        (static, build time)
Prefs      theme, locale, analyticsOptOut                          (localStorage tk:prefs)
Favorites  [{slug, addedAt}]                                       (localStorage tk:favorites)
Recents    [{slug, openedAt}], capped at 30, newest first          (localStorage tk:recents)
Handoff    id PK, from, to, files[{name,type,blob}] | text,
           createdAt, expiresAt   index: expiresAt                 (IndexedDB tk / handoff)
Job        runtime only: status idle|queued|running|done|error, progress, result, error
```

Hard constraints the recon found:

- **Every `continueIn` and `related` slug must exist** in the registry, and
  every `category` must too. A build-time check (`scripts/check-registry.ts`)
  fails the build if one doesn't.
- **Each slug is unique and stable.** It is the URL, the favorites key and the
  handoff target, so renaming one needs a redirect.
- **A handoff is used once.** The receiving tool reads it, then deletes it in the
  same IndexedDB transaction, so a refresh does not replay a stale file.

## API

Pages (all statically generated unless noted):

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| GET `/` | home: universal drop zone, launchpad, category cards | anyone | — | S02 | F01 F02 F04 |
| GET `/all-tools/` | directory of every tool | anyone | `?q=` (client-side filter) | S04 | F04 |
| GET `/[category]/` | category hub | anyone | slug | S05, 404 if unknown | F04 |
| GET `/tools/[slug]/` | tool page: header, workbench (client), explainer, related | anyone | slug, `?from=<handoffId>` | S06 + S07 | F05-F08 |
| GET `/recent/` | recents from localStorage | anyone | — | S08, empty state | F10 |
| GET `/favorites/` | favorites from localStorage | anyone | — | S09, empty state | F09 |
| GET `/settings/` | theme, analytics opt-out, clear data | anyone | — | S10 | F11 |
| GET `/contact/` | contact and tool-request form | anyone | — | S11 | — |
| GET `/about/` `/privacy/` `/terms/` | static pages, your own copy | anyone | — | S12 | — |
| GET `/not-found` | 404 with search | anyone | — | S15 | — |
| GET `/manifest.webmanifest`, `/sw.js` | PWA | browser | — | — | F12 |
| GET `/llms.txt` | generated from the registry at build time | anyone | — | text | could |
| POST `/api/contact` (dynamic) | validates, rate-limits, sends one email with Brevo | anyone | `{name?, email, kind: contact\|tool-request, message, hp}` (hp = honeypot) | `204`, `400` invalid, `429` too many | S11 |

Client modules (the real API of this app; each is one file with tests):

| module | does | used by | flow |
| --- | --- | --- | --- |
| `registry.get(slug)`, `byCategory`, `featured` | static lookups | everywhere | all |
| `route.forFiles(files) -> Tool[]` | matches MIME/extension against `accepts`, ranks by `rank`, one match navigates, several show a picker | S02 drop zone | F01 |
| `route.forText(text) -> Tool[]` | sniffers: JSON parse, JWT shape, URL, CSV header, HAR | S02 paste | F02 |
| `search(q) -> Tool[]` | MiniSearch + synonyms | S03 palette, S04, 404 | F03 |
| `handoff.put(to, payload) -> id`, `handoff.take(id)` | IndexedDB write, then a one-time read and delete | "Continue in" chips, tool mount | F08 |
| `prefs`, `favorites`, `recents` | tiny stores with a `useSyncExternalStore` hook and `storage` events for cross-tab sync | S01 S08 S09 S10 | F09-F11 |
| `runInWorker(tool, inputs, options)` | Comlink call into the tool's worker, with progress events and cancel | every file tool | F05 F06 |
| `download(blob, name)`, `copy(text)` | output step, with a toast | every tool | F05-F07 |

Webhooks in: none. Webhooks out: none.
Jobs: `janitor` runs on app start in an idle callback. It deletes handoffs past
`expiresAt` (1 hour) and trims recents to 30. Nothing runs on a server schedule.

Third-party APIs: none in the core. Brevo is the only one (changed from Resend at the
owner's request), with your own key in `BREVO_API_KEY` and a sender verified in Brevo. Never call any Jellykit endpoint.

## The parts that bite

- **Memory and file size.** Browsers can crash a tab past roughly 1-2 GB. Decide
  limits per tool (for example, warn at 200 MB per PDF and refuse over 1 GB) and
  show a clear message instead of a dead tab. Stream where the library allows it.
- **Main-thread freezes.** Everything heavier than a JSON parse of about 1 MB
  goes to a worker, and the worker sends progress events. Cancel means
  `worker.terminate()`.
- **Offline.** Precache only the shell, because precaching every tool's WASM
  would make the first visit huge. Cache each tool on first use. A tool never
  visited shows "Open this tool once online to use it offline". Version the
  cache and clean up old versions on activate.
- **Handoff across navigation.** Large Blobs do not fit in sessionStorage
  (about 5 MB), so they go in IndexedDB. Safari private mode can refuse
  IndexedDB, so fall back to "Download, then open the next tool" with a
  message.
- **localStorage unavailable** (private mode, disabled): every store has an
  in-memory fallback, and favorites show "won't be saved in this browser mode".
- **Clipboard permissions.** `navigator.clipboard.readText()` needs a user
  gesture and is blocked on some browsers. Fall back to a focused textarea with
  "Press ⌘V / Ctrl+V".
- **File type detection.** Extensions lie. Sniff magic bytes for PDF, PNG, JPEG,
  GIF, WebP, ZIP and MP4 before routing. Unknown types go to a "no tool for this
  file yet, request one" state.
- **Encrypted / corrupt input.** pdf-lib throws on encrypted PDFs, so catch it
  and link to the Unlock tool. Every tool has an error state with a plain message
  and "Try another file".
- **Hydration.** Favorites, recents and theme come from localStorage, which the
  server doesn't have. Render a neutral skeleton, then hydrate. Set the theme
  with a tiny inline script before paint to avoid a flash.
- **The privacy claim.** A Playwright test runs every starter tool's happy path
  and fails on any network request that isn't a same-origin static asset. The
  CSP `connect-src 'self'` backs it up at runtime.
- **Rate limits / spam** on `/api/contact`: a honeypot field, a per-IP limit
  (Vercel KV or Upstash, or start with an in-memory limit per instance) and a
  max message length.
- **Licences of libraries.** pdf.js is Apache-2.0 and pdf-lib is MIT. ffmpeg.wasm
  has GPL/LGPL builds, so pick an LGPL build or keep media tools out until the
  licence is checked.
- **SEO duplication.** Each tool page needs original copy. Templated FAQ text across
  hundreds of pages reads as thin content. Start with the 15 starter tools,
  each with written text.
- **GDPR.** Nothing is collected except contact emails, which you don't store,
  and opt-in analytics. Say exactly that on `/privacy/`. Times are not stored on
  a server, so there are no time-zone issues.
- Not applicable: payments idempotency, realtime, multi-tenancy, booking races.

## Build order

1. **Vertical slice** (proves the framework). Screens S01 (desktop + mobile drawer),
   S02 (drop zone only), S06a and S06b template. Tools: **Merge PDF** (multi-file +
   worker) and **JSON Formatter** (text, live). Modules: registry,
   `route.forFiles`, `runInWorker`, `download` / `copy`. Ugly is fine. Done when
   a dropped PDF on `/` lands in Merge and downloads a merged file, and the network
   test shows zero requests.
2. **Must-haves** (`features.csv`, 25 rows):
   - catalogue: S04 directory, S05 hub, category cards and launchpad on S02.
   - search: S03 palette with ⌘K, MiniSearch.
   - personal: Save star, S08 recents, S09 favorites with empty states, theme toggle.
   - framework: error states, multi-file queue reorder, sample files.
   - home: paste routing (`route.forText`), magic-byte sniffing.
   - tools: Image Compressor with live preview (jSquash in a worker).
3. **Should-haves** (21 rows): "Continue in" handoff (IndexedDB), related tools,
   S07 explainer blocks with your own copy, S10 settings with confirm-before-clear,
   PWA and offline (Serwist), installable manifest, synonyms in search,
   `/api/contact` + S11, S15 404, and starter tools: Compress PDF, Split PDF,
   Image Converter, Image Resizer, Remove Metadata, CSV⇄JSON, JWT Decoder,
   Regex Tester, QR Generator, Password Generator, Word Counter.
4. **Could-haves** (14 rows): second locale, opt-in analytics, studio archetype
   (Photo Editor, then PDF Editor), CSV Studio, media tools (after the ffmpeg licence check),
   llms.txt, then more tools by demand from the tool-request form.
5. **Fixes from `/replica-entrepreneur`**: not run yet. Run it before step 4 so
   the could-haves are chosen by what users of tools like this complain about.
