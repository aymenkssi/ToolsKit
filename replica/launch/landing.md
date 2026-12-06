# Landing page

Built into the home page:
- the hero and drop zone are already at the top of `src/app/page.tsx`;
- the pitch sections are in `src/components/pages/landing.tsx`.

The home page *is* the product, so the button opens a tool, not a sign-up. Voice: plain, warm, exact (`brand.md`). Every claim is true of the current build. Features not built yet are named as "not yet".

1. **Hero** (existing, rewritten in /replica-brand)
   - Headline: "Do the job. Skip the catch."
   - Line: "Merge PDFs, shrink photos and tidy up JSON in your browser. No account, no trial, no limits. Your files never leave this device, so there is no server bill to pass on to you."
   - Button: "Choose files" in the drop zone. That is the real product, not a screenshot of it.
2. **The problem.** The top two "hate" themes, paraphrased, with no reviewer quotes:
   - "Most 'free' file tools are free until you need them."
   - Sign-up, daily limit, a trial that becomes a yearly charge, refund fights.
   - Files sent to an unknown server "with a promise that it will be deleted later".
3. **How it works:** open your file, pick what you need (with the size shown before you save), save the result.
4. **What's different.** Each card is tied to a fix or a built behaviour:

   | card | evidence |
   | --- | --- |
   | Free means free | fix #1 |
   | Your files never leave | the CSP; fix #2 will make it visible |
   | Works with the Wi-Fi off | built PWA; answers the "blocked on office networks" theme |
   | Says what it really does | Compress PDF's size check and Remove Metadata's listing; answers the "labels that lie" theme |

5. **Price:** one card, "Free", with three lines: no trial so nothing renews, no cap, no ads or tracking. See `pricing.md`.
6. **FAQ.** The real objections:
   - What's the catch?
   - How can I check nothing is uploaded? (the offline test)
   - Is there a size limit? (only your device's memory)
   - Do I need to install anything?
   - Can it fill and sign forms, or redact? (not yet, and real redaction is next)
7. **Final call to action:** "Got a file to sort out?", with "Merge PDFs now" and "See every tool".

Not on the page, on purpose:
- testimonials, user counts, ratings or logos (there are none yet);
- reviewer quotes from the research;
- any competitor's name.

When real users agree to be quoted, add a proof section then.

Checks:
- `npm run contrast`: 0 AA failures in both themes.
- The e2e axe scans of `/` pass on desktop and phone.
- Screenshot: `clone-screens/landing-full.png`.
