# Bugs

Found by the e2e suite on 2026-12-06 and reproduced before fixing. Browser:
Chromium (Playwright 1.63), 1280×900 unless noted. Every fix kept its failing
test.

| ID | severity | title | status |
| --- | --- | --- | --- |
| BUG-001 | S2 | Tools stop working if the connection drops before first use | fixed in a3f64ca |
| BUG-002 | S3 | Search palette loses keyboard focus on close | fixed in eb08ae3 |
| BUG-003 | S3 | Unknown URLs sometimes answer 200 instead of 404 | fixed in 595fcfb |
| BUG-004 | S3 | React hydration error on some 404 pages | fixed in 595fcfb |
| BUG-005 | S2 | Image Resizer could download the previous size | fixed in e77a82f |
| BUG-006 | S3 | Drop zone text fails contrast while a PDF is read | fixed in 3cf1c38 |
| BUG-007 | S1 | Every tool breaks once the service worker takes over | fixed in 1cca524 |
| BUG-008 | S3 | Hydration error on the offline page | fixed in 1cca524 |
| BUG-009 | S3 | Several PDFs dropped on home offered single-file tools | fixed in a417b89 |

BUG-005 to BUG-009 were found by the new e2e specs and a scripted smoke run during
the second build pass, before anything shipped. Open: none.

---

### BUG-001: Tools stop working if the connection drops before first use

- Severity: S2 (the "works offline" promise fails, no workaround while offline)
- Flow / case: F05 / F05-E5, F06 / F06-E4
- Screen: S06a
- Build: 6c7fd19  Browser / device: Chromium, 1280px

Steps
1. Open /tools/merge-pdf/ and wait for it to load.
2. Go offline (DevTools or `context.setOffline(true)`).
3. Add two PDFs.

Expected: page counts appear and Merge works, because nothing needs the network.
Actual: the files stay at "Reading…" and merging never finishes.
Evidence: failing test `F05-E5 works offline once the page has loaded` (timed out waiting for "3 pages").
Suspected cause: the Web Worker was only created on the first call, and creating it fetches its script, which fails offline. Image Compressor also killed and restarted its worker on every slider move, so it would break offline after the first change.
Status: fixed in a3f64ca. The worker now starts when the tool mounts and Image Compressor keeps one worker, dropping stale answers by sequence number. Covered by F05-E5 and F06-E4.

### BUG-002: Search palette loses keyboard focus on close

- Severity: S3 (keyboard and screen reader users lose their place; they can Tab back)
- Flow / case: F03 / F03-E3
- Screen: S03
- Build: 6c7fd19  Browser / device: Chromium, 1280px

Steps
1. Tab to the top bar Search button and press Enter.
2. Press Esc.

Expected: focus returns to the Search button.
Actual: focus goes to the page body.
Evidence: failing test `F03-E3 Esc closes and focus returns to the trigger` (Received: inactive).
Suspected cause: the palette is opened from several places, not from a Radix `Dialog.Trigger`, so Radix had nothing to return focus to. The input's `autoFocus` also moved focus before the opener could be recorded.
Status: fixed in eb08ae3. The palette records the focused element on open and restores it on close.

### BUG-003: Unknown URLs sometimes answer 200 instead of 404

- Severity: S3 (the page looks right, but search engines see a "soft 404")
- Flow / case: F04 / F04-N1, F04-N2
- Screen: S15
- Build: 6c7fd19  Browser / device: Chromium and curl

Steps
1. `curl -H 'Accept: text/html' -o /dev/null -w '%{http_code}' localhost:3100/xyz1/`
2. Also try /tools/nope/ several times, and after browsing other pages.

Expected: 404 every time.
Actual: 200 for /xyz1/; /tools/nope/ alternated between 200 and 404 between runs.
Evidence: failing test `F04-N1 unknown pages answer 404` (/tools/nope/ Expected 404, Received 200; later /media/ Received 200).
Suspected cause: with partial prerendering, `/[category]/` and `/tools/[slug]/` can stream a 200 shell before `notFound()` runs. The first fix rewrote unknown tools to another dynamic path, so it had the same race.
Status: fixed in 595fcfb. The proxy checks every page path against the registry and rewrites unknown ones to a path no route matches, which always gives a static 404.

### BUG-004: React hydration error on some 404 pages

- Severity: S3 (console error; the breadcrumb could show the wrong text)
- Flow / case: F04 / F04-N1, F04-N2
- Screen: S01 top bar on S15
- Build: working tree during the BUG-003 fix (introduced and caught in the same fix loop)  Browser / device: Chromium, production build

Steps
1. Open /media/ (a category with no tools) or /pdf/extra/.

Expected: 404 page, no errors.
Actual: `Minified React error #418` (text mismatch).
Evidence: failing tests F04-N1 and F04-N2 (console errors guard).
Suspected cause: the server rendered the rewritten path (breadcrumb "Not found") while the browser saw /media/ (breadcrumb "Audio and video tools").
Status: fixed in 595fcfb. The breadcrumb and the proxy share `isKnownPath`, which has unit tests.

### BUG-005: Image Resizer could download the previous size

- Severity: S2 (wrong output, silently)
- Flow / case: IR-H1
- Screen: S06a (Image Resizer)
- Build: working tree before e77a82f  Browser / device: Chromium, 1280px

Steps
1. Open /tools/image-resizer/, press "Try a sample image" (1600 × 1000).
2. Type 800 in Width and press Download straight away.

Expected: an 800 × 500 PNG.
Actual: a 1600 × 1000 PNG.
Evidence: failing test `IR-H1 exact width keeps proportions` (Expected 800, Received 1600).
Suspected cause: during the 250 ms debounce the last result was still marked ready.
Status: fixed in e77a82f. Each result remembers the file and settings that made it; Download is only enabled for a result that matches what's on screen.

### BUG-006: Drop zone text fails contrast while a PDF is read

- Severity: S3
- Flow / case: SP-H1 (intermittent)
- Screen: S06a (Compress PDF, Split PDF)

Steps: open /tools/split-pdf/, press "Try a 6-page sample", run axe at once.
Expected: no violations. Actual: `color-contrast` on the drop zone's hint (2.62:1), because the zone was shown disabled at 50% opacity while the file was read.
Status: fixed in 3cf1c38. A "Reading the PDF…" progress panel replaces the dimmed zone.

### BUG-007: Every tool breaks once the service worker takes over

- Severity: S1 (core flow blocked: no tool can process anything)
- Flow / case: F12, smoke run
- Screen: all S06

Steps
1. Open any page so the service worker installs.
2. Open /tools/split-pdf/ and press the sample button.

Expected: the sample loads. Actual: nothing happens; console shows `Missing worker bootstrap config`.
Suspected cause: Turbopack's worker bootstrap reads its settings from its own URL's query string. The service worker matched the cached script ignoring the query and returned the cached response, whose URL had no query, so the worker started without its settings.
Status: fixed in 1cca524 before it was ever committed. Cached hits are returned as a rebuilt Response with no URL of its own, so the worker keeps the requested URL. Covered by F12-H1 (a never-opened tool works offline).

### BUG-008: Hydration error on the offline page

- Severity: S3
- Flow / case: F12-E1

Steps: install, go offline, open a page that was never cached (/design/).
Expected: the offline page, no errors. Actual: offline page shown with React error #418, because its HTML was served under the address /design/ and the breadcrumb disagreed.
Status: fixed in 1cca524. The service worker redirects to /offline/ instead.

### BUG-009: Several PDFs dropped on home offered single-file tools

- Severity: S3
- Flow / case: F01-H1

Steps: choose two PDFs on the home page.
Expected: Merge PDF opens with both. Actual: a picker offering Merge, Compress and Split, where the last two would only use one file.
Status: fixed in a417b89. Several files only go to tools that take several.

---

## To check (not reproduced, or not testable here)

- **Brief low contrast while the sidebar's active item fades** (about 120 ms during navigation). axe flagged it once, mid-transition. It isn't a lasting state and disappears with reduced motion. Watch whether anyone notices it.
- **Safari**: WebP encoding through `OffscreenCanvas.convertToBlob` may not be supported. The tool shows "Your browser can't save WEBP files. Pick another format." Not tested here.
- **Firefox**: module workers and `OffscreenCanvas` are supported in current versions, but not tested here.
- **Memory near the 500 MB merge limit**: not tested.
- **Service worker in Firefox and Safari**: not tested here. Precache is 3.5 MB plus pages on the first visit.
- **AVIF and HEIC input** depend on the browser's decoder: Chromium opens AVIF; HEIC only in Safari.

Test-side notes (not product bugs): Playwright drops files whose path contains an emoji, so F01-E3 passes the file as a buffer. Two selectors were ambiguous, because the drop zone repeats its message in a screen-reader live region and the theme button and select share the word "Theme".
