# Parity report: ToolsKit vs Jellykit

Build: 595fcfb (+ tests ad4ef0d)  Date: 2026-12-06
Tools: `parity.py` and `imgdiff.py` from replica-diff. Raw output is at the bottom.

## Verdict: not shippable yet, but close

| check | result | bar |
| --- | --- | --- |
| Must-haves | **25 of 25 done** | all |
| Feature score | **68.3** | 80+ to ship |
| Open S1 / S2 bugs | **0 / 0** (4 found, 4 fixed) | none |
| Layout score | **40.1** (6 screens) | for information only, see below |
| Overall (parity.py) | **62.7** | — |

Nothing that matters is broken: every must-have works and there are no open bugs.
The score is under 80 because the original is a big catalogue and the clone
has 3 tools, plus no offline install. **15.3 more weighted points** (about 8
should-haves) gets it to 80. The top five below add about 16.

This scope is deliberate. The recon sized all 563 tools as XL and said to
ship the framework and add tools by demand. The framework area scores 96.8;
the tool areas are what's missing.

## Feature score by area

Built in full: shell, home, search, catalogue, saved and recent, settings (100 each),
framework 96.8 (only "Continue in" is partial).
Weak: every tool category except the 3 starter tools, PWA (0), language (0),
contact (50, needs an email key).

## Layout score per screen

Same viewport (1280×900, mobile 390×844), same state (empty tool, or the
built-in example). The scores ignore colour on purpose.

| screen | original | clone | score | grade |
| --- | --- | --- | --- | --- |
| S02 home | `screens/home.png` | `clone-screens/S02.png` | 39.1 | different |
| S06a Merge PDF (empty) | `screens/pdf-merge.png` | `clone-screens/S06a.png` | 46.7 | different |
| S06a Image Compressor (empty) | `screens/image-compress.png` | `clone-screens/S06a-image-empty.png` | 53.1 | partly |
| S06b JSON Formatter (example) | `screens/json-formatter.png` | `clone-screens/S06b.png` | 41.1 | different |
| S09 Saved (empty) | `screens/favorites.png` | `clone-screens/S09-empty.png` | 25.5 | different |
| S06a Merge PDF, mobile | `screens/pdf-merge-mobile.png` | `clone-screens/S06a-mobile.png` | 34.8 | different |

Diff images are in `diffs/`.

What these numbers do and don't mean. The tool compares where edges fall on
a 12-column grid. **Structurally the screens match**: the same left sidebar
with search and colour-coded categories, a top bar with breadcrumb, privacy
badge, search and theme, then H1, subtitle and Save, a bordered workspace card
with a dashed drop zone, and the explainer below. The scores are low because
things sit at different heights, not in different places:

- **Merge (46.7):** the original always shows a disabled "merge" button, "Clear
  queue" and a row of 3 "Continue in" chips under an empty drop zone. The
  clone shows no buttons until there are files, so its explainer starts about 150px
  higher. **Keep**: fewer dead controls.
- **Home (39.1):** the original lists 12 launchpad tools in a 2-column grid on the
  right. The clone has 3 featured tools in one column, so the right half is
  mostly empty. This gap closes as tools are added.
- **Saved, empty (25.5):** the original's empty state is one line of text, with the
  footer in view. The clone uses a bordered empty-state card with a button. **Keep.**
- **JSON (41.1):** same two-pane layout and status bar. The clone's controls row has
  a labelled select ("Layout") and taller panes, which moves edges.
- **Mobile (34.8):** same order of blocks. The clone puts Save under the title and
  stacks buttons at full width differently.

Chasing a higher number here would mean copying their spacing, which is
part of their trade dress and changes at rebrand anyway. I don't recommend it.

## Behaviour differences

| flow | original does | clone does | fix or keep |
| --- | --- | --- | --- |
| F05 merge, happy path | Choose files, then Merge & Download: 2 clicks + picker | the same: 2 clicks + picker | even |
| F01 drop on home | routing not observable (JS only) | one match opens the tool with the file loaded (1 drop); several show a picker | keep |
| F07 JSON | live output, "Valid JSON · size" status | live output, status with size and line count, errors point to line and column in plain words | keep (better) |
| F06 image | "live quality preview" (per their FAQ) | side-by-side before and after, size saved as %, warns when output is bigger | keep |
| F06 inputs | JPEG, PNG, WebP, AVIF, GIF, SVG, ICO (their spec table) | JPEG, PNG, WebP | fix later: add AVIF and GIF input with the Image Converter |
| F08 Continue in | chips after every tool (e.g. Merge → Compress, Page numbers, Watermark), output passed along in memory | chip row exists, no tool has a next step, no handoff | **fix** (top 5 #2) |
| F12 offline | service worker: a visited tool works offline on later visits (their FAQ) | works offline only within the page load that is already open (BUG-001 fixed); nothing cached across visits | **fix** (top 5 #1) |
| F03 search | ⌘K box, "Search 563 tools" | ⌘K or Ctrl K, plus "/", synonyms and typo tolerance, focus returns on close | keep |
| F09/F10 remembered between visits | favorites, recents, theme in localStorage | the same, plus sync across tabs and a confirm before clearing | even |
| F13 language | English and Traditional Chinese | English only | later (could) |
| 404 | not checked (we do not probe their server) | real 404 status for every unknown path | keep |
| Analytics | GA4, Clarity, PostHog, Cloudflare (their privacy page) | none; CSP blocks any outside request | keep, it's a selling point |
| Contact | form, delivered by email | form and API built; sending needs `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | config only |

## Top five to build next

Ordered by points per effort. Together they add about 16 points, which puts the
feature score at about 80.

1. **Offline and install (PWA)**: web manifest and a service worker that
   caches the shell up front and each tool on first use (Serwist). Adds 2
   should-haves. It is also the last part of the "works offline" promise.
2. **Continue in, with Compress PDF and Split PDF**: an IndexedDB handoff
   (`src/lib/handoff.ts`, as in `architecture.md`) and two PDF tools on the existing
   PDF worker, chained from Merge. Adds 3 should-haves (the handoff is partial now).
3. **Image Converter, Image Resizer, Remove Metadata**: all three are the
   existing image worker with different options. Add AVIF and GIF input while you're there.
4. **Small text tools: JWT Decoder, Regex Tester, Word Counter, Password
   Generator, QR Code Maker**: about an hour each. QR brings the generator archetype (S06c). They fill
   4 empty categories at once.
5. **Turn on contact email**: set the three Resend variables. Moves "support" from
   50 to 100 at no code cost. It also starts the tool-request loop that should decide what comes after this list.

Then `/replica-build` for these gaps. Run `/replica-entrepreneur` before the
could-haves, so user complaints about tools like this choose them, not the
original's catalogue.

---

## Raw output: `parity.py replica/features.csv --visual replica/diffs/*.json --markdown`

### Parity: 62.7 / 100

features 68.3  (60 counted, must-haves 25 of 25 done)
layout   40.1  (6 screens compared)

### By area, weakest first
- pwa                            0.0  (2 features)
- tools-developer                0.0  (4 features)
- tools-utilities                0.0  (1 features)
- tools-security                 0.0  (1 features)
- tools-text                     0.0  (2 features)
- i18n                           0.0  (1 features)
- analytics                      0.0  (1 features)
- tools-media                    0.0  (1 features)
- tools-business                 0.0  (1 features)
- tools-social                   0.0  (1 features)
- tools-images                  30.0  (5 features)
- tools-pdf                     33.3  (5 features)
- tools-data                    50.0  (3 features)
- support                       50.0  (1 features)
- content                       62.5  (3 features)
- framework                     96.8  (11 features)
- shell                        100.0  (4 features)
- home                         100.0  (4 features)
- search                       100.0  (2 features)
- catalog                      100.0  (2 features)
- personal                     100.0  (3 features)
- settings                     100.0  (2 features)

### Missing, in build order
- [should] pwa: Installable PWA manifest, no  (S14)
- [should] pwa: Offline support with service worker after first visit, no  (F12)
- [should] tools-data: Starter tool: CSV to JSON and JSON to CSV, no
- [should] tools-developer: Starter tool: JWT Decoder, no
- [should] tools-developer: Starter tool: Regex Tester, no
- [should] tools-images: Starter tool: Image Converter PNG JPEG WebP AVIF, no
- [should] tools-images: Starter tool: Image Resizer, no
- [should] tools-images: Starter tool: Remove image metadata, no
- [should] tools-pdf: Starter tool: Compress PDF, no
- [should] tools-pdf: Starter tool: Split PDF, no
- [should] tools-security: Starter tool: Password Generator, no  (Web Crypto)
- [should] tools-text: Starter tool: Word and character counter, no
- [should] tools-utilities: Starter tool: QR Code Generator, no  (generator archetype S06c)
- [should] framework: Continue in handoff to the next tool, partial  (chip row is built; no tool has a next step yet and the IndexedDB handoff is not built)
- [should] support: Contact and tool request form, partial  (form and /api/contact are built; sending needs RESEND_API_KEY, CONTACT_TO and CONTACT_FROM)
- [could] analytics: Privacy-respecting analytics with opt-out, no  (or none at all)
- [could] content: llms.txt machine-readable index, no  (generate from the registry)
- [could] i18n: Second language with locale routes, no  (original has zh-TW)
- [could] tools-business: Invoice Generator, no
- [could] tools-data: CSV Studio grid editor, no
- [could] tools-developer: AI Token Counter, no  (needs tokenizer files)
- [could] tools-developer: HTTP Client, no  (CORS limits in browser)
- [could] tools-images: Studio archetype: Photo Editor, no  (its own M)
- [could] tools-media: Media tools: trim audio and video to GIF, no  (ffmpeg.wasm is heavy)
- [could] tools-pdf: Studio archetype: PDF Editor fill sign redact, no  (its own M)
- [could] tools-pdf: Unlock and protect PDF, no
- [could] tools-social: Social image maker, no
- [could] tools-text: Markdown Editor, no
- [could] content: Privacy Center page, partial  (draft /privacy page; needs review)

### Left out on purpose (not scored)
- Full 563-tool catalogue: their catalogue and copy; grow your own by demand
- Guides alternatives and compare articles: their SEO content
- Jellykit name logo and copy: rebrand with /replica-brand
- Their search traffic and indexing: not part of the product
- Compliance claims (GDPR HIPAA): do not repeat untested claims
- Third-party analytics stack: their vendor choices

### Screens
- replica/clone-screens/S09-empty.png       25.5
- replica/clone-screens/S06a-mobile.png     34.8
- replica/clone-screens/S02.png             39.1
- replica/clone-screens/S06b.png            41.1
- replica/clone-screens/S06a.png            46.7
- replica/clone-screens/S06a-image-empty.png  53.1
