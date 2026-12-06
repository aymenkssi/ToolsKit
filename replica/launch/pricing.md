# Pricing

## Decision: free, with no paid tier

The angle in `fixes.md` is "free with no catch". The top two complaints in the research are about money:
- trial traps, auto-renewal and refunds: 36 reviews;
- "free" that turns out to be a demo: 30 reviews.
- That is 66 of 197 rows, across both platforms.

A paid tier would undercut the angle. It costs little to stay free: every tool runs on the user's device, so hosting is static files plus a small contact endpoint.

## What others charge

Read on 2026-12-06 from the public pricing pages. Prices change; check again before quoting any of them.

| product | free plan | paid | trial | cancelling and refunds | source |
| --- | --- | --- | --- | --- | --- |
| Jellykit (the original) | everything free | none | none | n/a | recon: no pricing page exists |
| iLovePDF | "Basic", limited processing (e.g. Merge 25 files, Compress 2, Split 1, Merge up to 100 MB) | Premium: 9 US$ billed monthly, or 60 US$ billed annually (shown as 5 US$/month); Business by quote | none shown | "cancel anytime in your account settings"; no refund policy shown | [ilovepdf.com/pricing](https://www.ilovepdf.com/pricing) |
| Sejda | "Forever free" with page, hourly and per-tool limits (numbers not shown) | Web Week Pass $5 for 7 days, one-off; Web Monthly, shown as "$ 750" in the fetched text and probably $7.50; Desktop+Web Annual $63 per user per year | none | Week Pass doesn't renew; others renew until stopped on the account page | [sejda.com/pricing](https://www.sejda.com/pricing) |
| BentoPDF | "$0 Forever Free", no file limits, no sign-up, no watermarks | none; donations on Ko-fi and GitHub Sponsors | n/a | n/a | [bentopdf.com](https://www.bentopdf.com/) |
| Smallpdf | not read: the fetched page had no plan text | not read | not read | not read | [smallpdf.com/pricing](https://smallpdf.com/pricing) |

What this shows:
- The paid market charges about $5–9 a month for limits lifted.
- The free and open browser tools charge nothing and ask for donations.
- Plainbench sits with the free tools, and makes "no catch" the point.

## What reviewers said about price and billing (from `feedback.md`)

- **Trial traps, auto-renewal and refunds:** 36 reviews, 2 sources, average 1.1 stars.
  - Charged after cancelling.
  - A 7-day trial converted to a year.
  - Refunds refused.
- **"Free" that turns out to be a demo:** 30 reviews, 2 sources.
  - Export caps.
  - A 25-file cap.
  - "This is not free, it is s free trial."

## The model

Owner's decision (2026-12-06): **the whole site is free at launch, with no account.** A paid option may come later. If it does, it adds something new and never takes away or limits what is free.

- **One tier: Free.** No account, no card, no trial, no caps, no ads, no tracking.
- **The promise:** a tool that is free today stays free. This is on the home page FAQ. Don't make the promise bigger than that.
- **Optional, later: "Support Plainbench".** A voluntary payment, linked from the About page only:
  - no perks, no nag screens, never shown inside a tool;
  - a one-off amount by default.
  - Monthly only if the person picks it, and then:
    - a receipt that says how to stop it;
    - a reminder email 7 days before each annual renewal, if there is an annual option;
    - one-click cancel in the Stripe customer portal;
    - refunds on request within 30 days, no questions.

Keep it to one tier. A second tier means deciding what to hold back, and holding things back is the complaint.

### Stripe, only if you add Support (you create these; nothing is set up)

| product | price | type |
| --- | --- | --- |
| Support Plainbench | $5, $10, $25 | one-time (Payment Link with "customer chooses amount" is simpler) |
| Support Plainbench monthly | $3 | recurring monthly, opt-in only |

- Turn on the customer portal with cancel enabled.
- Use Stripe Payment Links or Checkout. Plainbench never touches card data, and the site needs no account system.
- The CSP will need `https://checkout.stripe.com` only in `form-action` or as a link target. Pages are not loading anything from Stripe.
- Payments count as income. Check the tax and registration side for your country before turning this on.
