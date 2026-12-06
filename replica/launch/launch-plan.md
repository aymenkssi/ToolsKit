# Launch plan

## Before launch

- **Deploy first** (`/replica-deploy`). Then turn on contact email: set `BREVO_API_KEY`, `CONTACT_TO` and `CONTACT_FROM`. You chose to do this after the build. Launch needs it, because the contact form is the only way people can reach you.
- **Build the cheap fixes from `fixes.md`:**
  - #8, "Report a problem" on every tool;
  - #3, the licences page;
  - #1, the "why it's free" page.
  - All three are S. A launch post invites "where's the source?" and "how do I report a bug?" on day one: 24 and 6 rows in the research.
- **Beta list:** no waitlist. The product works today, so a waitlist would only delay it. Instead, add a "Tell me about new tools" option to the contact form: an email address only, stored by you, with nothing pre-ticked. Do this only once Brevo is live. The research had one request for exactly this ([HN](https://news.ycombinator.com/item?id=48570410)).
- **Analytics and error tracking:** none from a third party. The CSP blocks outside requests, and "no tracking" is on the landing page.
  - What you do get: host request logs (page views, 404s) and the `/api/contact` logs.
  - If you want more later, use a self-hosted, cookieless counter on your own domain, and update the Privacy page and the FAQ first.
- **Social image:** make the 1200×630 image from the logo brief before posting anywhere.

## Where the unhappy users are

From the research:
- **Hacker News "Show HN".** Every in-browser PDF tool launch gets 20–200 comments. The same questions come up each time: proof that nothing is uploaded, source code, "free" with limits, and an AI-made look.
- **Trustpilot pages of the big PDF sites.** These are where billing complaints land. They are research only: don't post there and don't reply to reviewers.
- **Reddit.** I couldn't reach it from here (403). Search it yourself for "pdf tool free no upload", "smallpdf alternative" and "ilovepdf charged". Read the community rules before posting: most ban self-promotion outside set threads.
- **Office and government-form users.** "Online PDF tools are blocked at work" came up in the research. Look for IT, admin, paralegal and student communities. These are not verified; check each one's rules.

## The launch post (Show HN; reuse for Product Hunt)

Lead with the fix, not the tool count:

> **Show HN: Plainbench – PDF and image tools that run on your device, free with no catch**
>
> No account, no trial, no caps, no ads. Every tool runs in your browser; the page's security policy stops it contacting any other site, and after one visit it works with the Wi-Fi off, which is the easiest way to check it isn't uploading anything. Compress PDF shows the new size before you download and refuses to give you a bigger file. Remove Metadata shows what it found, location included, before removing it. Fill and sign, and real redaction, are next. Tell me which first.

Answer every comment the same day. Have answers ready for:
- Source code and libraries: point to the licences page; say plainly whether the repo is open.
- "How do I know nothing is uploaded?": the offline test.
- "How do you make money?": you don't need to. It's static hosting. Mention Support only if you've added it.
- "Isn't this the same as the other N tools?": the differences are no catch, the size check, offline use and honest labels. Don't argue.

Don't post to a forum or subreddit whose rules forbid it, and don't ask friends to upvote. HN and Product Hunt both penalise voting rings.

## The first 10 users, by hand

Find people you can actually talk to. Don't cold-message strangers from the research threads.
1. Two or three people who handle documents at work on a locked-down network: admin staff, a paralegal, a school office.
2. Two students who send PDFs for coursework and hit upload size limits.
3. Two people who have been billed by a PDF subscription. Ask around; it's common.
4. Two developers, for the JSON, JWT and regex tools.
5. One person on an older phone, for the memory limit.

For each: watch them do one real job without helping. Note where they hesitate. Ask what they would have used instead, and whether "free with no catch" sounded believable. Those notes decide whether fill and sign (#4) or target-size compression (#7) comes first.

## First week

- Read every contact form message. Requests decide the next tool.
- Re-run `/replica-diff` and the e2e suite after each fix ships.
- Ask beta users who liked it whether you may quote them, by name and in writing. Only then add a proof section to the landing page.
