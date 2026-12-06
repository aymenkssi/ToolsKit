# Parity report: ToolsKit vs Jellykit

Build: 1cca524  Date: 2026-12-06 (second pass; the first report was at 595fcfb)
Tools: `parity.py` and `imgdiff.py` from replica-diff. Raw output is at the bottom.

## Verdict: shippable

| check | result | bar |
| --- | --- | --- |
| Must-haves | **25 of 25 done** | all |
| Feature score | **88.9** (was 68.3) | 80+ to ship |
| Open S1 / S2 bugs | **0 / 0** (9 found, 9 fixed) | none |
| Layout score | **42.2** (6 screens) | for information only, see below |
| Overall (parity.py) | **79.6** | — |

All four "top five" items that needed code are built: offline and install,
Continue in with Compress and Split PDF, the three image tools, and the five
small tools plus CSV to JSON. The fifth item, contact email, is configuration
only and still waits for a key.

"Better than the original" needs `/replica-entrepreneur` first: that is where
fixes users actually ask for come from.

## Feature score by area

100: shell, home, search, catalogue, saved and recent, settings, framework, PWA,
security and utility tools. Images 90, data 83, PDF 78, developer and text 67:
what's left in those areas is could-haves (studio editors, Markdown, unlock PDF,
token counter, HTTP client).
Zero: language, analytics, media, business, social: one could-have each.
Support 50: the contact form needs its email key.

## Layout score per screen

Same viewport (1280×900, mobile 390×844), same state (empty tool, or the
built-in example). The scores ignore colour on purpose.

| screen | original | clone | score | was |
| --- | --- | --- | --- | --- |
| S02 home | `screens/home.png` | `clone-screens/S02.png` | 54.3 | 39.1 |
| S06a Merge PDF (empty) | `screens/pdf-merge.png` | `clone-screens/S06a.png` | 48.4 | 46.7 |
| S06a Image Compressor (empty) | `screens/image-compress.png` | `clone-screens/S06a-image-empty.png` | 54.6 | 53.1 |
| S06b JSON Formatter (example) | `screens/json-formatter.png` | `clone-screens/S06b.png` | 34.6 | 41.1 |
| S09 Saved (empty) | `screens/favorites.png` | `clone-screens/S09-empty.png` | 26.8 | 25.5 |
| S06a Merge PDF, mobile | `screens/pdf-merge-mobile.png` | `clone-screens/S06a-mobile.png` | 34.8 | 34.8 |

Diff images are in `diffs/`. As in the first report, the screens share their
structure (sidebar, top bar, H1 and Save, workspace card, explainer) and the low
numbers come from heights, not placement. Home rose by 15 because the featured
grid now has 6 tools, closer to their 12-tool launchpad. JSON fell by 6 because
the page now ends with 3 related tools instead of 1, which pushes the footer down.
I still don't recommend chasing these: matching their spacing is copying their
trade dress.

There are no originals for the new screens (S06c generator, S14 offline). Their
clone screenshots are in `clone-screens/` for the record.

## Behaviour differences

| flow | original does | clone does | fix or keep |
| --- | --- | --- | --- |
| F05 merge, happy path | Choose files, then Merge & Download: 2 clicks + picker | the same | even |
| F01 drop on home | routing not observable (JS only) | one tool: opens it with the file; several: picker; several files only go to multi-file tools | keep |
| F06 inputs | JPEG, PNG, WebP, AVIF, GIF, SVG, ICO | JPEG, PNG, WebP, AVIF, GIF, BMP | keep; SVG and ICO input later if asked for |
| F08 Continue in | chips after every tool, shown before there is a result | a "Next, with this result" row that appears only once there is a result, and carries it over (IndexedDB, read once) | keep (no dead links) |
| F12 offline | a visited tool works offline on later visits | every page and tool is cached on the first visit, even ones never opened; "Offline · tools still work" badge | keep (better) |
| Compress PDF | one compression | Tidy (lossless) or Squeeze (images), size shown before download, refuses to offer a bigger file | keep |
| Remove metadata | not checked in depth | lists what it found (GPS flagged), removes it without re-encoding | keep |
| Regex | not checked | a runaway pattern is stopped instead of freezing the tab | keep |
| F13 language | English and Traditional Chinese | English only | later (could) |
| Analytics | GA4, Clarity, PostHog, Cloudflare | none; CSP blocks any outside request | keep |
| Contact | form, delivered by email | form and API built; sending needs `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | config only |

## Next

1. **Turn on contact email**: set the three Resend variables (`/replica-backend` covers it). Support goes from 50 to 100.
2. **`/replica-entrepreneur`**: read what users of tools like this complain about, then choose the could-haves from that instead of from the original's catalogue.
3. Then `/replica-brand` before launch: the name, logo and teal are placeholders.

---

## Raw output: `parity.py replica/features.csv --visual replica/diffs/*.json --markdown`

### Parity: 79.6 / 100

features 88.9  (60 counted, must-haves 25 of 25 done)
layout   42.2  (6 screens compared)

### By area, weakest first
- i18n                           0.0  (1 features)
- analytics                      0.0  (1 features)
- tools-media                    0.0  (1 features)
- tools-business                 0.0  (1 features)
- tools-social                   0.0  (1 features)
- support                       50.0  (1 features)
- content                       62.5  (3 features)
- tools-developer               66.7  (4 features)
- tools-text                    66.7  (2 features)
- tools-pdf                     77.8  (5 features)
- tools-data                    83.3  (3 features)
- tools-images                  90.0  (5 features)
- shell                        100.0  (4 features)
- framework                    100.0  (11 features)
- home                         100.0  (4 features)
- search                       100.0  (2 features)
- catalog                      100.0  (2 features)
- personal                     100.0  (3 features)
- settings                     100.0  (2 features)
- pwa                          100.0  (2 features)
- tools-utilities              100.0  (1 features)
- tools-security               100.0  (1 features)

### Missing, in build order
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
- clone-screens/S09-empty.png               26.8
- clone-screens/S06b.png                    34.6
- clone-screens/S06a-mobile.png             34.8
- clone-screens/S06a.png                    48.4
- clone-screens/S02.png                     54.3
- clone-screens/S06a-image-empty.png        54.6
