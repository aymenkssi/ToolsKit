# Fixes and positioning

Read with `feedback.md`. The data is in `reviews.csv`; the themes are in `themes.json`.

## What the sample is (read this first)

- **197 rows from 2 platforms**:
  - 130 Hacker News comments, from 14 launch threads for browser-based PDF, image and developer tools, 2018 to 2026.
  - 67 Trustpilot reviews, all rated 1 to 3 stars: iLovePDF 25, Smallpdf 25, Sejda 17.
- **This is category evidence, not reviews of Jellykit.** Jellykit has no public reviews I could find:
  - its Hacker News launch posts have no comments;
  - Product Hunt and Reddit returned nothing;
  - the only third-party pages are two automated trust scores (Gridinsoft 23/100 for jellykit.online, Scamadviser "very young site" for jellykit.site).
- **Unreachable:** Reddit (API answered 403 from here), App Store and Google Play (Jellykit has no app). I did not try G2 or Capterra.
- **The skill's target of 3+ sources was not met.** There are 2 platforms. Any theme that appears on only one of them is marked thin.
- **The Trustpilot rows are biased to the negative.** I filtered to 1 to 3 stars on purpose, to find complaints, so they show what goes wrong, not how often it does.
- **Trustpilot texts are verbatim but cut at about 125 characters**, ending in "…". The full text is at each link.
- **Hacker News texts are verbatim and complete** up to 700 characters.

## 1. What they hate

1. **Trial traps, auto-renewal and refund fights.**
   - 36 reviews, 2 sources, average 1.1 stars.
   - "Charged after the free trial, even though I'd received an email that the account was cancelled." ([Trustpilot](https://www.trustpilot.com/reviews/6b0b1e0350af3e6bdc537110))
   - "I tried out iLovePDF for a one-time thing with my PDFs. I thought I was just paying for what I needed right then,…" ([Trustpilot](https://www.trustpilot.com/reviews/6ac91bc421762596d0bcfb9e))
2. **"Free" that turns out to be a demo: export caps, file caps, sign-up walls.**
   - 30 reviews, 2 sources.
   - "This is not free, it is s free trial." ([HN](https://news.ycombinator.com/item?id=47568963))
   - "I can't even upload more than 25 files without paying for a subscription." ([Trustpilot](https://www.trustpilot.com/reviews/6ac615ab8c4ec1993d1c0471))
3. **Tools that don't work, or that do something other than what the label says.**
   - 21 reviews, 2 sources.
   - "Please don't call black overlay rectangles as "Redact" - it is maliciously misleading." ([HN](https://news.ycombinator.com/item?id=47569622))
   - "Lossless compression means the pixels of the output image are 100% identical…" ([HN](https://news.ycombinator.com/item?id=43601404))
4. **No source code or licence clarity** (thin: Hacker News only).
   - 24 reviews.
   - "Would you consider open-sourcing the client-side code?" ([HN](https://news.ycombinator.com/item?id=48734121))
5. **"No upload" can't be checked by a normal person** (thin: Hacker News only).
   - 17 reviews.
   - "No one is going to take your word at face value. Assume people don't know how to open the developer tools." ([HN](https://news.ycombinator.com/item?id=48729600))
   - "Browsers need a "block all outgoing request from this page from now" button." ([HN](https://news.ycombinator.com/item?id=37111663))
6. **Looks generic or AI-made, so it doesn't feel safe** (thin).
   - 10 reviews.
   - "would help trustworthiness if the design looked a little less vibe-coded." ([HN](https://news.ycombinator.com/item?id=48729582))
7. **Lost work: timeouts, refreshes, failed saves** (thin: Trustpilot only).
   - 7 reviews, average 1.4 stars.
   - "any small accidental refresh means losing all my work." ([Trustpilot](https://www.trustpilot.com/reviews/6a56694af83a29a23010a785))
   - "terrible timeout policy. I've lost so much work" ([Trustpilot](https://www.trustpilot.com/reviews/6382e201b84cc27618f81fd6))
8. **Scroll-jacking and animation on a tool site** (thin).
   - 11 reviews.
   - "Please remove the scroll jacking, there is just no need." ([HN](https://news.ycombinator.com/item?id=48572335))

## 2. What is missing

1. **Edit, annotate and properly redact PDFs.**
   - 29 reviews, 2 sources.
   - "I think a nice feature would be to remove all PII from documents" ([HN](https://news.ycombinator.com/item?id=47563257))
2. **Fill forms and sign.**
   - 21 reviews, 2 sources.
   - "As long as I can fill in forms and add a signature I'm sold." ([HN](https://news.ycombinator.com/item?id=38770004))
   - "lets me upload an image file of my signature to sign a pdf" ([HN](https://news.ycombinator.com/item?id=38768235))
3. **Works offline or on locked-down networks, installable** (thin).
   - 17 reviews.
   - "most common online pdf tools like smallpdf.com and ilovepdf.com are blocked on office networks" ([HN](https://news.ycombinator.com/item?id=37111061))
   - **Already built:** PWA plus full precache, F12.
4. **Smaller files to a target size, and batches** (thin).
   - 14 reviews.
   - "Just enter in the desired file size and it will compress down to it" ([HN](https://news.ycombinator.com/item?id=43602374))
   - "When you're handling a large number of files…" ([HN](https://news.ycombinator.com/item?id=43600446))
5. **OCR and data extraction** (thin).
   - 8 reviews.
   - "Add text extraction -> segmentation -> small ML models -> txt, json, etc." ([HN](https://news.ycombinator.com/item?id=34734914))
6. **A way to report bugs.**
   - 6 reviews, 2 sources.
   - "Having a form/link to report bugs would be nice." ([HN](https://news.ycombinator.com/item?id=48570365))
7. **Remove edit restrictions, or add a password** (thin: 2 reviews).
   - ([HN](https://news.ycombinator.com/item?id=34724722), [HN](https://news.ycombinator.com/item?id=24834379))
8. **Strip all metadata** (thin: 1 review).
   - ([HN](https://news.ycombinator.com/item?id=34726797))
   - **Already built** for images; PDF metadata is not built yet.

## 3. What is unsolved

1. **People on office or regulated networks** where upload sites are blocked, or where sending a document out is not allowed (thin).
   - "Start with lawyers" ([HN](https://news.ycombinator.com/item?id=34725530))
   - "the tools can't manipulate bookmarks, which are required for electronic filing in most courts" ([HN](https://news.ycombinator.com/item?id=34728486))
   - [HN](https://news.ycombinator.com/item?id=37111061)
2. **Non-technical people who want proof, not promises** (thin).
   - "it's really hard to trust as a non IT person" ([HN](https://news.ycombinator.com/item?id=37118122))
   - "to avoid my partner uploading sensitive documents to random PDF manipulation websites" ([HN](https://news.ycombinator.com/item?id=38765763))
3. **One-off users who need one job done and get billed for a year.** This is the biggest group in the sample.
   - Evidence: the trial and auto-renewal theme above.
   - "I thought I was just paying for what I needed right then,…" ([Trustpilot](https://www.trustpilot.com/reviews/6ac91bc421762596d0bcfb9e))
4. **People filling government forms** made for Adobe Reader (thin).
   - "I'm struggling with many PDF forms, usually from various government agencies." ([HN](https://news.ycombinator.com/item?id=37114654))

## 4. Fix plan

Ranked by evidence times how cheap the fix is. All eight are added to `features.csv` with `original=no`.

| # | build or change | size | skill | evidence |
| --- | --- | --- | --- | --- |
| 1 | **Free with no catch, in writing.** No account, no trial, no export or file-count cap, no ads, ever. Say so on every tool, and add a short "why it's free" page: nothing runs on a server, so there is nothing to pay for. | S | `/replica-launch` (pricing and copy), `/replica-build` (page) | trial traps 36, fake free 30, 2 sources |
| 2 | **"Nothing left this page" receipt.** A live line under each tool showing that 0 requests were sent while the file was open, read from the browser's own resource timing, plus a one-click "test it offline" explainer. The CSP already blocks outside requests; this makes that visible. | M | `/replica-build` | can't verify 17 (thin), unsolved #2 |
| 3 | **Licences and source page.** List every library and its licence (pdf-lib, pdf.js, fflate, qrcode…), and link the repository if the user decides to open it. | S | `/replica-build`; making the repo public is the user's call | source 24 (thin), AGPL complaints ([HN](https://news.ycombinator.com/item?id=47566142)) |
| 4 | **Fill and sign PDF.** Fill AcroForm fields, tick boxes by clicking, type text anywhere, place a drawn or uploaded signature, and optionally flatten. | L | `/replica-build` | fill and sign 21, 2 sources |
| 5 | **Real redaction.** Rebuild redacted pages as images with the boxes burned in and drop the text layer, then check that the redacted text is gone before offering the download. | M | `/replica-build` | [HN](https://news.ycombinator.com/item?id=47569622), [HN](https://news.ycombinator.com/item?id=47563257), edit 29 |
| 6 | **Never lose work.** Keep editor state, including fill and sign, in IndexedDB on the device, with no timeout and a real undo stack. A refresh brings it back. | M (with #4) | `/replica-build` | lost work 7 (thin, Trustpilot only) |
| 7 | **Compress to a target size, and in batches.** "Make it under 500 KB" for images and PDFs, and several files at once, zipped, with no file cap. | M | `/replica-build` | target and batch 14 (thin), 25-file cap complaint |
| 8 | **Report a problem from any tool.** A link on each tool that opens the contact form with the tool name and browser filled in. It sends no file and no file name. | S | `/replica-build` | report bugs 6, 2 sources |

Not in the plan:
- OCR (heavy model download) and unlock/protect PDF (needs encryption that pdf-lib doesn't have) stay could-haves until more people ask.
- Labels must say what the tool really does. Don't call lossy compression "lossless", or a box drawn on top "redacted". Apply this rule in every build; it isn't a separate item.

## 5. Positioning

**A. For one-off jobs** (recommended)
> For people who need one PDF or image job done and don't want to end up billed for a year, ToolsKit does it free with no account, no trial and no limits, because your files never leave your device and there is no server to pay for.
> Evidence: trial traps and "fake free", 66 reviews across 2 sources.

**B. For sensitive documents**
> For people handling documents they can't send to a stranger's server, ToolsKit shows you that nothing left the page and keeps working with the Wi-Fi off.
> Evidence: can't-verify and source themes, 41 reviews, 1 source (thin).

**C. For forms**
> For people stuck with forms built for one desktop app, ToolsKit fills, signs and flattens them in the browser, and your progress survives a refresh.
> Evidence: fill and sign 21, plus lost work 7, across 2 sources.

**Recommendation: A, with B as its proof.** A answers the loudest complaint, which has the most reviews, appears on both platforms and is the most recent. It also costs us nothing to keep, because there are no servers. B is how we make A believable: the receipt (#2) and the licences page (#3). C is a feature story for after fill and sign (#4) ships.

Don't name iLovePDF, Smallpdf, Sejda or Jellykit in the product, ads or store listing. A comparison page is a question for a lawyer. These quotes are research, not testimonials: keep them off the landing page.
