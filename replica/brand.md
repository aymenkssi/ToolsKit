# Brand: Atelino

**Name decision (owner, 2026-12-06): Atelino, on atelino.fr.**
- Plainbench below was the first recommendation. The owner chose Atelino, from the second shortlist ("atelier": a workshop, which fits the bench mark), for a French-speaking audience.
- **Atelino checks, 2026-12-06:**
  - atelino.fr: AFNIC RDAP, no record.
  - atelino.com: registered.
  - atelino.net and atelino.app: no record.
  - App Store: no app of that name.
  - The web: no product named Atelino.
  - **Watch:** "Atelio Chiffrage" and "Atelio Pro" are garage quoting and management software, a different trade but a close name. Ask a trademark professional to check this.
- **To run:** the INPI (France), EUIPO, WIPO and USPTO trademark searches in classes 9 and 42, Google Play, and the handles.
- The palette, logo brief and voice below are unchanged. Read "Plainbench" in them as "Atelino".


The angle comes from `fixes.md` (option A): free tools with no catch, because files never leave the device.

`brand.json` holds the name, the words to avoid, the original's domains and its colours, for `sweep.py`, `listing.py` and replica-deploy.

## 1. Name

**Recommended: Plainbench.**
- "Plain" means no catch, no tricks and no upsell. "Bench" means a workbench with the tools laid out.
- It has nothing in common with the original's name: no "-kit" ending, no food or sweets image, and no shared sound.
- It is spelled the way it sounds. I know of no awkward meaning in English, Spanish, French, German or Portuguese. Native speakers should confirm this.

### 20 candidates

| style | candidates |
| --- | --- |
| descriptive | Plainfile, Tidyfile, Homefile, Staylocal |
| compound | Plainbench, Keepbench, Benchside, Localbench, Keepdesk, Snugfile |
| invented | Ovela, Quillet, Sillwork |
| metaphor | Hearth, Larder, Lathe, Porchlight, Fileburrow |
| verb or phrase | Stayput, Onhand |

Every one of the 20 was cut except the 5 in the shortlist below:
- **.com already registered** (RDAP lookup, 2026-12-06): Hearth, Larder, Lathe, Porchlight, Plainfile, Tidyfile, Homefile, Staylocal, Keepdesk, Benchside, Localbench, Ovela, Quillet, Onhand.
- **Quietfile:** an App Store app called "Quietfile: Unzip RAR, ZIP & 7z" is in the same category.
- **Fileburrow:** a [Product Hunt product](https://www.producthunt.com/products/fileburrow/makers) for sharing files without uploading.
- **Hearthbench:** it echoes a major game title.
- No candidate ends in "-kit", and none puns on the original's name.

### Shortlist and checks

Every check has a status. "To run" means nobody has run it yet. **These are screening checks, not legal clearance.** A trademark lawyer should search before you spend money on the name.

| check | Plainbench | Snugfile | Sillwork | Keepbench | Stayput |
| --- | --- | --- | --- | --- | --- |
| US trademark (tmsearch.uspto.gov, classes 9 and 42) | to run | to run | to run | to run | to run |
| EU trademark (EUIPO eSearch or TMview) | to run | to run | to run | to run | to run |
| Canada (ISED database) | to run | to run | to run | to run | to run |
| Global (WIPO Global Brand Database) | to run | to run | to run | to run | to run |
| .com (Verisign RDAP), 2026-12-06 | registered | registered | registered | registered | registered |
| .app (Google Registry RDAP), 2026-12-06 | no record, likely free | no record, likely free | no record, likely free | no record, likely free | no record, likely free |
| App Store (iTunes Search API), 2026-12-06 | no app of that name (closest: SimpleDB) | no app of that name | no results | no app of that name | **"StayPut: Phone Motion Alarm"** |
| Google Play | to run | to run | to run | to run | to run (an Android "Stay Put - Unplug Alert" is on F-Droid) |
| Handles (X, Instagram, TikTok, GitHub) | to run (this session can't look up GitHub users) | to run | to run | to run | to run |
| The web, 2026-12-06 | only a [benchmark CLI inside a browser project](https://plain-browser-docs.pages.dev/reference/benchmarks); no product | no product found | no product found | no product found | [Stay Put](https://f-droid.org/ca/packages/org.y20k.stayput), an anti-theft phone app |

About the domain checks:
- "No record" from RDAP means the registry has no registration for the name. It is a strong sign the name is free, but only the registrar can confirm when you try to buy it.
- **Every .com is taken.** Plan on **plainbench.app**, or a longer .com such as getplainbench.com (not checked).

Ranking:
1. **Plainbench:** the best fit with the angle, and the cleanest results.
2. **Keepbench:** a close second.
3. **Snugfile.**
4. **Sillwork:** clean, but says little.
5. **Stayput:** two phone apps already use the name.

## 2. Palette

- **Brand hue:** plum, `#7a2e6a`. The original uses blue (`#2563eb`), and the placeholder was teal.
- **Why plum:** it is clear of the original's blue. It is also clear of the colours that already carry a meaning here: red for danger and PDF, green for success, amber for warnings, and violet for the developer category.
- **Neutrals:** shifted from green-grey to a near-neutral grey with a faint warm tint. They don't use any of the original's paper-white values.

| role | light | dark |
| --- | --- | --- |
| accent | `#7a2e6a` | `#e09bd0` |
| accent-hover | `#63245a` | `#ecb8e0` |
| accent-soft | `#f6e9f2` | `#3a1a33` |
| on-accent | `#ffffff` | `#2a0d24` |
| focus | `#7a2e6a` | `#e09bd0` |
| bg | `#f8f7f8` | `#121012` |
| surface-2 / surface | `#efedef` | `#1b181b` |
| border | `#d8d4d8` | (unchanged) |

Results:
- `npm run contrast`: 38 pairs in each theme, 0 failing AA.
- The axe checks in the e2e suite pass on every page at desktop and phone width.
- The original's colours are in `brand.json`, so the sweep catches any that come back.

## 3. Logo brief

- **Idea:** a plain bench, seen side-on: one flat top and two splayed legs. It says "a place to do the job, nothing added".
- **Mark type:** a symbol plus a wordmark. The symbol works alone as the app icon.
- **Constraints:**
  - The symbol must read at 16px, as a favicon: no thin lines, no detail inside the top.
  - It must also hold at 1024px.
  - The wordmark is a geometric sans in heavy weight, lower-case "b" with no ligatures.
- **Colour:** white on plum (`#7a2e6a`), with a one-colour version for dark and light backgrounds.
- **Deliverables:**
  - SVG symbol and lockup;
  - app icon 1024×1024 with no transparency, for iOS;
  - maskable 512 with the symbol inside the safe zone;
  - favicon set (16, 32, 180, 192, 512);
  - social image 1200×630.
- **Must not resemble the original's mark:**
  - no jelly, blob or droplet shapes;
  - no "kit" box or toolbox;
  - no blue;
  - no letter "J".
  - Check the drafts next to their logo before choosing.
- **Interim mark:** now in the shell, `src/app/icon.svg` and `public/icons/`. It is a three-stroke bench drawn in code. It holds at 16px. It is a stand-in until a designer delivers the brief.

## 4. Voice

**Plain, warm, exact.**
- **Plain, not curt.** Short words and short sentences, but still a full sentence.
- **Warm, not cute.** Friendly to someone in a hurry, with no jokes, no exclamation marks and no mascots.
- **Exact, not technical.** Say what happens to the file in words anyone can check ("never leaves this device"), not jargon ("WASM", "client-side").

| do | don't |
| --- | --- |
| "No account, no trial, no limits." | "Unlimited* free usage!" |
| Say why it's free: nothing runs on a server. | Promise "military-grade privacy". |
| "That didn't send. Check your connection and try again." | "Oops! Something went wrong 🙈" |
| Name what the tool really does ("covers the text and removes it from the file"). | Call a drawn box "redacted", or lossy compression "lossless". |
| Tell people what will happen next ("Tools you open will show up here"). | Leave an empty state that only says what's missing. |

### The most-seen strings, rewritten

| where | before | after |
| --- | --- | --- |
| home headline | Your files stay yours. | Do the job. Skip the catch. |
| home subtitle | Merge PDFs, shrink photos and tidy up JSON right here in the browser. No account, no upload, no daily limit. | Merge PDFs, shrink photos and tidy up JSON in your browser. No account, no trial, no limits. Your files never leave this device, so there is no server bill to pass on to you. |
| main drop zone | Drop a file, or paste some text | Drop a file or paste text. It stays on this device. |
| top bar badge | Runs on your device | On your device · nothing uploaded |
| footer blurb | Tools for files and text that run in your browser. Nothing you open here is uploaded. | Free tools for files and text. They run in your browser, so nothing you open is uploaded and nothing is held back for a paid plan. |
| Saved, empty | Nothing saved yet | No saved tools yet |
| Recent, empty | No tools opened yet | Tools you open will show up here |
| contact form error | Something went wrong. Try again. | That didn't send. Check your connection and try again. |
| page title | Plainbench: private tools for files and text | Plainbench: free file tools with no catch |
| install and store description | Private tools for PDFs, images and text that run on your device and keep working offline. | Free tools for PDFs, images and text. They run on your device and keep working offline. |
| About | There is no account and no daily limit. | There is no account, no trial and no limit. A tool that runs on your device costs us almost nothing to serve, so every tool here is free, and a tool that is free today stays free. |

- All of this copy was written here. None of it echoes the original's phrasing.
- No reviewer quotes are used anywhere.

## 5. Sweep

The name changed from ToolsKit to Plainbench everywhere: the shell, the metadata, the manifest, the service worker header, the PDF producer field, the contact email subject, the tests and the package name. It is still ToolsKit in two places:
- **The repository name.** Rename it on GitHub if you want to; this session can't.
- **The `tk-` prefix on CSS variables and storage keys.** It is internal only, and renaming it would wipe people's saved tools.

```
python3 sweep.py . --config replica/brand.json
Clean. Nothing of the original's name, domain or colours found.
```

Checked by eye: the favicon and app icons (`public/icons/`), the page titles, the home page in light and dark (`clone-screens/brand-home-*.png`), and the manifest.
- No email templates: the contact route sends plain text.
- No OG image exists yet. Make the 1200×630 image from the logo brief.

Tests: type check clean, 38 unit tests and 125 e2e tests pass after the rebrand.
