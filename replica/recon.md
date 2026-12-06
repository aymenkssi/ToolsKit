# Recon map: Jellykit (web, installable PWA)

Scope: the **shell and the tool framework** (drop-or-paste launcher, search,
catalogue, category hubs, tool page template, favorites/recent, "Continue in"
handoff between tools, offline, theme) plus a **starter pack of ~15 tools**
across the categories. Not all 563 tools: the framework is the product, and tools
are added one by one afterwards.
For: assumed to be the user's own product ("ToolsKit"). Confirm or correct.
Date: 2026-12-06

Method: public pages only, read at normal speed (about 15 pages), plus 6
reference screenshots of public pages in `screens/`. No account exists, so none was
used. No JavaScript bundles, network calls or source code were read. The Terms
of Use (https://jellykit.net/terms/) contain no clause about competing products,
reverse engineering or scraping. Treat that as "nothing forbids it", not
as a licence: the name, logo, copy, guide articles and SEO pages belong to
Jellykit and are not copied.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | marketing home | https://jellykit.net/ | pitch, drop zone, Instant Launchpad, 12 categories with counts |
| 2 | all-tools directory | https://jellykit.net/all-tools/ | full tool list with one-line descriptions: the best feature list there is |
| 3 | machine-readable index | https://jellykit.net/llms.txt | tool index by category; counts differ from home (e.g. Developer 99 vs 149) |
| 4 | category hub | https://jellykit.net/pdf/ | hub layout: featured 3, all N, most used, related guides, FAQ |
| 5 | tool page (file, multi) | https://jellykit.net/tools/pdf-merge/ | drop zone, sample, queue, action, Continue in |
| 6 | tool page (file, single) | https://jellykit.net/tools/image-compress/ | single-file drop, sample, live preview (per FAQ) |
| 7 | tool page (text) | https://jellykit.net/tools/json-formatter/ | operation select, two panes, status bar, copy/download |
| 8 | recent | https://jellykit.net/recent/ | localStorage list |
| 9 | favorites | https://jellykit.net/favorites/ | localStorage list, empty state seen |
| 10 | settings | https://jellykit.net/settings/ | theme, analytics opt-out, clear local data |
| 11 | privacy center | https://jellykit.net/privacy/ | storage model (localStorage / sessionStorage), libraries used, analytics |
| 12 | about | https://jellykit.net/about/ | audience, positioning |
| 13 | terms | https://jellykit.net/terms/ | as-is, user owns data, no anti-competition clause |
| 14 | guides / alternatives / compare | https://jellykit.net/guides/ , https://jellykit.net/alternatives/ , https://jellykit.net/compare/jellykit-net-vs-cloud-tools/ | SEO content, not product |
| 15 | zh-TW locale | https://jellykit.net/zh-tw/ | second language |
| — | pricing, changelog, app stores, public API | none exist | it is free, web-only and has no API |

Reference screenshots: `screens/home.png`, `screens/pdf-merge.png`,
`screens/pdf-merge-mobile.png`, `screens/image-compress.png`,
`screens/json-formatter.png`, `screens/favorites.png` (empty state).

## Core loop

Drop a file or paste text, land in the right tool, process it **locally in the
browser**, then download or copy the result, or pass it straight to the next tool.
No account, no upload, no limits.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | App shell | every page | layout frame | sidebar (logo, search box ⌘K, Home / All Tools / Recent / Favorites, 12 categories with colour dot + count, footer links), top bar (breadcrumb, "100% Local · 0 Uploads" badge, language, Search, Theme), site footer (4 link columns) | desktop, mobile (sidebar collapses to a "Menu" button) |
| S02 | Home | `/` | launcher | hero headline + sub, **universal drop zone** (accepted types listed, Choose a file, Paste from clipboard, Search), Instant Launchpad grid (12 tool cards), "Browse all", category cards (colour top border, count, description) | filled; drag-over, unknown file type and multi-match not seen |
| S03 | Search palette | ⌘K, sidebar box, top-bar Search | find a tool by name | modal, input, result list, Esc hint | not seen (JS only). Guess: empty query, results, no results |
| S04 | All tools directory | `/all-tools/` | browse every tool | grouped/alphabetical list of tool cards, filter | filled |
| S05 | Category hub | `/{category}/` e.g. `/pdf/` | browse one category | title + count, Featured (3 cards), All N tools grid, Most used links, related guides, explainer, FAQ | filled |
| S06a | Tool page: file in, file out | `/tools/{slug}/` e.g. pdf-merge | do one job on a file | breadcrumb, H1 + subtitle, ☆ Save, "All {Category}" link, workbench card: dashed drop zone (icon, title, accepted types, Choose file(s), Try sample, "Processed locally · 0 bytes uploaded"), file queue, primary action (e.g. "Merge & Download PDF"), Clear Queue, **Continue in** chip row | empty seen; loading ("Loading local … workbench..."), queued, processing, done, error not seen |
| S06b | Tool page: text in, text out | `/tools/{slug}/` e.g. json-formatter | transform text live | operation select, Upload, Copy Output, Download, input pane, output pane, status bar ("Valid JSON · 620 B") | filled with sample; invalid-input error inferred |
| S06c | Tool page: generator / form | e.g. invoice-generator, qr-generator, password-generator | make an output from options | options form, live preview, download/copy | not seen (inferred from the directory) |
| S06d | Tool page: studio / editor | e.g. photo-editor, pdf-editor, csv-studio | multi-step editing on a canvas | toolbar, canvas/grid, layers/pages panel, export | not seen (inferred) |
| S07 | Tool page content block | below every workbench | explain + SEO | summary card (updated date, author, "browser-local"), How it works (3 steps), Specs table, Comparison table, FAQ accordion, Related tools grid, related guides | filled |
| S08 | Recent | `/recent/` | reopen recent tools | list of tool cards from localStorage | empty state inferred (same pattern as S09) |
| S09 | Favorites | `/favorites/` | pinned tools | list of tool cards; empty: "No favorite tools yet. Star any tool…" | **empty seen** |
| S10 | Settings | `/settings/` | local prefs | 3 rows: Color Theme (Toggle Theme), Analytics Opt-out (Opt out), Local History (Clear Data) | filled; confirmation not seen |
| S11 | Contact & tool requests | `/contact/` | feedback | form (name, email, message / tool request) | not read |
| S12 | Static pages | `/about/`, `/privacy/`, `/terms/` | trust + legal | prose, analytics toggle on privacy | filled |
| S13 | Guides / comparison pages | `/guides/*`, `/alternatives/*`, `/compare/*` | SEO acquisition | article layout, comparison tables | filled (content is not cloned, see Out of scope) |
| S14 | Offline / install | PWA | works offline after first visit | service worker, install prompt | not seen (claimed in FAQ) |
| S15 | 404 | unknown route | recover | — | not seen; must build |

## Flows

```
F01 Drop a file on the home page and get a result
    S02 drop/choose file -> (type detected) -> S06a tool with the file loaded -> action -> download
    happy path clicks: 3 (choose, pick tool if several match, action/download)
    edge: unknown type, several tools match (PDF -> merge? compress? split?), huge file,
          corrupt/encrypted file, unsupported browser API, drop several files of mixed types
    note: routing logic not seen; "one detected type -> suggested tools" is a guess

F02 Paste text on the home page
    S02 Paste from clipboard -> type sniffed (JSON / JWT / URL / CSV / HAR) -> S06b tool prefilled
    happy path clicks: 2
    edge: clipboard permission denied, plain text matches nothing, very large paste

F03 Find a tool by search
    any page ⌘K -> S03 type -> Enter -> S06
    happy path: 1 shortcut + typing + Enter
    edge: typo / synonym ("shrink pdf" -> Compress PDF), no results -> request a tool (S11)

F04 Browse to a tool
    S01 sidebar category -> S05 hub -> card -> S06
    happy path clicks: 2

F05 Merge PDFs (file tool, multi-file)
    S06a Choose files (or "Merge 2 sample PDFs") -> queue (reorder, remove) -> Merge & Download
    happy path clicks: 2 + file picker
    edge: only 1 file, password-protected PDF, 500-page files (memory), reordering on mobile

F06 Compress an image (file tool, live preview)
    S06a Choose file / Try sample -> adjust quality / format / size -> see before/after size -> Download
    happy path clicks: 2
    edge: output larger than input, animated GIF, SVG input, HEIC (unsupported?)

F07 Format JSON (text tool)
    S06b paste -> operation select (pretty 2/4/tab, minify, validate) -> Copy Output or Download
    happy path clicks: 1 (output is live)
    edge: invalid JSON (error with line/col), 50 MB input, duplicate keys

F08 Chain tools (handoff)
    S06a result -> "Continue in: Compress Merged PDF ->" -> next S06a with the output preloaded
    happy path clicks: 1
    edge: user opens the next tool in a new tab (sessionStorage handoff is per-tab, a guess);
          output too big for storage -> keep in memory only

F09 Save a favorite and reopen it
    S06 ☆ Save -> S09 favorites -> card -> S06
    edge: localStorage cleared or disabled (private mode)

F10 Reopen a recent tool
    S08 -> card -> S06

F11 Change theme / opt out of analytics / clear local data
    S10 -> button -> applied immediately
    edge: confirmation for Clear Data (not seen; should exist)

F12 Use offline
    first visit online -> later, no network -> visited tool still loads and works
    edge: a tool never visited is not cached -> offline message

F13 Switch language
    top bar English ▾ -> 繁體中文 -> same page under /zh-tw/
```

Numbers to beat: file tool in 2 clicks from landing on the page, text tool in 0
(the output is live), any tool reachable in 1 shortcut.

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Button | primary (blue, offset hard shadow), secondary (outlined), ghost/chip (small outlined, "->" suffix) | default, hover, focus, disabled, loading | all |
| Sidebar nav item | link, active (black pill), category (colour dot + count) | default, hover, active | S01 |
| Search box / trigger | sidebar field with ⌘K kbd, top-bar button, in-hero button | default, focus | S01, S02 |
| Command palette | modal | empty, results, no results, keyboard-highlighted row | S03 |
| Top bar | breadcrumb, privacy badge, language select, Search, Theme | — | S01 |
| Privacy badge | "100% Local · 0 Uploads" (green text) | — | S01, inside drop zones |
| Drop zone | universal (home), single file, multi file | idle, drag-over, invalid type, has file(s) | S02, S06a |
| File queue item | PDF / image / generic | ready, processing, done, error; reorder handle, remove | S06a |
| Tool card | launchpad (title + 2-line desc), directory, related | default, hover, favorited | S02, S04, S05, S07, S08, S09 |
| Category card | coloured top border, count, description | default, hover | S02 |
| Workbench card | rounded bordered panel holding the tool | loading, ready | S06* |
| Operation select | native select | — | S06b |
| Code / text pane | input (editable), output (read-only) | empty, filled, error highlight | S06b |
| Status bar | info, success, error | — | S06b |
| "Continue in" chip row | 1-4 chips | — | S06a/b |
| Save (favorite) toggle | ☆ Save / ★ Saved | off, on | S06 header |
| Slider / number input with live preview | quality, size | — | S06a (image) |
| Before/after preview | image split or side by side, size delta | — | S06a (image) |
| Info card | left blue border, summary + meta line | — | S07 |
| Steps list, Spec table, Comparison table | — | — | S07, S05 |
| FAQ accordion | — | open, closed | S05, S07 |
| Toast | success ("Copied"), error | enter, exit | S06 (inferred) |
| Settings row | label + description + button | — | S10 |
| Empty state | one line of muted text | — | S08, S09 |
| Footer | 4 link columns | — | all |
| Mobile menu | "Menu" button -> drawer with the sidebar | open, closed | S01 mobile |
| Language select | dropdown | — | S01 |

## Inferred data model

There is no server, so all state is in the browser. The "data model" is a static
tool registry plus a little local storage.

```
Tool        slug, name, short_desc, category_slug, keywords[], accepts (mime/ext list),
            input_kind (file | files | text | none), outputs (mime list),
            continue_in (slug[] with labels), related (slug[]), featured (bool),
            popularity_rank, has_sample (bool), faq (generated content), updated_at
            evidence: S06 header/breadcrumb, Continue in chips, Related tools, llms.txt index,
                      home "accepts" list on drop zone
            confidence: high for name/desc/category/related; medium for accepts/continue_in;
                        guess for keywords and ranking

Category    slug, name, color, description, tool_count
            evidence: sidebar dots + counts, S05 header, home category cards
            confidence: high

Favorite    tool_slug, added_at                          (localStorage)
Recent      tool_slug, last_opened_at  (capped list)     (localStorage)
            evidence: S08/S09 copy, privacy center "favorites and recents in localStorage"
            confidence: high (storage), guess (cap size, timestamps)

Preferences theme (light | dark), analytics_opt_out (bool), locale (en | zh-TW)
            evidence: S10, privacy center, language switch
            confidence: high

Handoff     id, from_tool, to_tool, payload (Blob / text), mime, filename, created_at
            (sessionStorage for small text; in-memory / IndexedDB for files — guess)
            evidence: privacy center "handoff data in sessionStorage", Continue in chips
            confidence: medium (exists), guess (how large files survive the navigation)

Job (runtime only) tool_slug, inputs[], options, status (idle|queued|running|done|error),
            progress, result, error
            evidence: Merge queue, live metrics, "Web Worker" mention on S06a
            confidence: medium
```

Relationships: Category 1-n Tool; Tool n-n Tool (related, continue_in);
Favorite/Recent n-1 Tool; Handoff 1-1 (from Tool, to Tool).

## Feature matrix

See `features.csv`. Must: 25, should: 21, could: 14, skip: 6.

## Out of scope (cannot or should not be cloned)

- **The Jellykit name, logo, "Zero file uploads" headline and other copy, colour
  dot palette as a brand.** Rebrand with `/replica-brand`.
- **The 563-tool catalogue as a whole.** The descriptions, FAQ text and spec tables
  are Jellykit's content. Write your own and grow the catalogue over time.
- **Guides, /alternatives/ and /compare/ articles.** These are their SEO content. You
  can write your own later, but never rewrite theirs.
- **Their search ranking / traffic and the "trust" built by being indexed.**
- **Third-party analytics setup** (GA4, Clarity, PostHog). Pick your own or none.
- **Unverified claims** (e.g. "re-encoding removes EXIF/GPS", "HIPAA"). Do not
  repeat compliance claims you have not tested and documented yourself.

## Size

Screens 15 (with 4 tool-page archetypes), flows 13, entities 7 (mostly static or
local). Hard parts:

1. **The tool framework.** One registry and one page template drive four
   archetypes (file, multi-file, text, studio), plus Web Workers so big files don't
   freeze the UI.
2. **File routing and handoff.** Detect what was dropped or pasted, suggest the
   right tools, and pass a result (possibly hundreds of MB) to the next tool without
   uploading it.
3. **Heavy in-browser processing.** PDF (pdf-lib / pdf.js), image codecs (Canvas,
   WebP/AVIF encode), and audio/video (ffmpeg.wasm is large and slow) all have to
   work offline through a service worker.

Size: the framework plus 15 starter tools is **M (a few weeks)**. Each extra simple
tool takes hours, and each "studio" tool (photo editor, PDF editor, video) is
its own M. Matching 563 tools is **XL, rescope it**: ship the framework, then
add tools by demand.
