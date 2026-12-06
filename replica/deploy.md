# Deploy checklist: Atelino

Date: 2026-12-06. Commit: the one that adds this file, on `claude/practical-brahmagupta-gnz873`.

**Go from user: not yet.** Nothing is live. Every account step below (buying the domain, signing in to the host, keys) is done by you; I write the records and commands.

## Preflight (all must pass)

- [x] **e2e suite green:** 125 passed of 125 (Chromium desktop and Pixel 7, with axe and console guards). 38 of 38 unit tests pass.
- [x] **No open S1 or S2 bugs.** 9 found, 9 fixed (`bugs.md`).
- [x] **Parity:** all must-haves done (25 of 25), feature score 88.9.
- [x] **Rebrand sweep clean:** `sweep.py` exit 0.
- [x] **Store listing passes:** `listing.py`, 0 errors and 0 warnings. Stores are not part of this deploy.
- [x] **Production build passes:** `npm run build`. `npm audit --omit=dev`: 0 vulnerabilities.
- [x] **Privacy policy and terms live, every processor listed.**
  - /privacy/ now names the hosting provider and Brevo.
  - It also explains the one-hour storage when a file is passed from one tool to the next, and the offline cache.
  - The "Draft" label is replaced by a date.
  - **Still recommended:** have someone qualified read Privacy and Terms for your country before you advertise.
- [x] **Account deletion works:** not applicable, there are no accounts. Settings, "Clear local data", removes everything the browser keeps.
- [x] **Cookie banner:** not needed. No cookies are set; preferences live in local storage and are strictly functional.
- [x] **Favicon, titles, OG image, emails, app icon are yours:**
  - Atelino name everywhere.
  - Interim bench mark in the favicon and PWA icons.
  - New `public/og.png` (1200×630).
  - The contact email subject reads "[Atelino]".
  - **Note:** set `SITE_URL` on the host, or the social preview link points at localhost.

## Production

- [ ] **Production database: MongoDB** (owner's choice, 2026-12-07). It holds the admin settings and the anonymous daily counters, nothing else. Steps for you:
  1. In Vercel, Project, Storage (or Marketplace), add **MongoDB Atlas**; or create a free M0 cluster at mongodb.com/atlas, in an EU region (Paris or Frankfurt).
  2. Atlas, Network Access: allow `0.0.0.0/0` (Vercel's addresses change), and keep the database user's password long and random.
  3. Copy the connection string into `MONGODB_URI` on Vercel. The database `atelino` and its two collections (`settings`, `stats_days`) are created on first use.
  Without `MONGODB_URI` the site still runs: the admin page warns that settings and counts are only kept in memory.
- [ ] **Env vars set on the host.** Names match `.env.example`:

  | name | value | when |
  | --- | --- | --- |
  | `SITE_URL` | `https://atelino.fr` (or the domain you buy) | before the first production build |
  | `BREVO_API_KEY` | from Brevo, SMTP & API, API keys | when you do email (you chose later) |
  | `CONTACT_TO` | the inbox that receives messages | same |
  | `CONTACT_FROM` | `Atelino <hello@atelino.fr>`, an address on the verified domain | same |

  | `MONGODB_URI` | the Atlas connection string | before launch |
  | `ADMIN_PASSWORD` | a long password only you know | before launch |
  | `ADMIN_SECRET` | 32+ random characters (`openssl rand -base64 48`); changing it signs you out and makes a Brevo key saved in the admin unreadable | before launch |

  The three Brevo values can now be entered in the admin page at `https://atelino.fr/admin/` instead (the key is stored encrypted with `ADMIN_SECRET`); values saved there win over the variables. Until a key, a recipient and a sender exist one way or the other, the contact form says "The contact form isn't set up yet." The admin page has a "Send a test email" button.
- [x] **Stripe live:** not applicable. Free, no payments.
- [x] **OAuth:** not applicable. No sign-in.
- [ ] **Email sending domain verified in Brevo:** later, with the email step.

## Host

Recommended: **Vercel** (Next.js 16 with the proxy, route handlers and partial prerendering work there without changes). Steps for you:

1. Sign in at vercel.com with GitHub. Choose Add New, Project, and import `aymenkssi/ToolsKit`.
2. **Production branch:** this work is on `claude/practical-brahmagupta-gnz873`. Either merge it into `main` and deploy `main` (recommended: pull requests then get preview URLs), or point production at this branch for now.
3. **Framework:** Next.js. Build command: `npm run build`, which already runs `tokens` and `vendor`. Node 20 or newer.
4. Add `SITE_URL` under Settings, Environment Variables, Production. Deploy.
5. Check the `*.vercel.app` URL. Then open DevTools and confirm:
   - the Network tab shows nothing leaving for other sites while you use a tool;
   - Application, Service Workers is active.

Netlify or Cloudflare Pages also run Next.js, but check their support for Next 16's proxy and partial prerendering first. Vercel is the low-risk choice.

## Domain

Chosen by the owner on 2026-12-06: **atelino.fr**. The AFNIC registry had no record of it that day, so it is likely free. Buy it at any registrar accredited for .fr. The holder must live in, or be a company in, the EU (or Iceland, Liechtenstein, Norway or Switzerland). Vercel issues the HTTPS certificate automatically.

| record | name | value |
| --- | --- | --- |
| A | @ | the apex IP Vercel shows in Project, Settings, Domains (copy it from there) |
| CNAME | www | `cname.vercel-dns.com` (or the value Vercel shows) |
| TXT | as Vercel asks | only if Vercel asks to verify the domain |

- **Canonical host:** `atelino.fr`, the apex. Add `www.atelino.fr` in Vercel too and set it to redirect to the apex (308).
- **HTTPS:** automatic on Vercel. Check that the padlock appears and http:// redirects.

### Email DNS (when you turn on contact email)

In Brevo, go to Senders, Domains & Dedicated IPs, add `atelino.fr` and choose Authenticate. **Copy every value from Brevo's screen**; don't type them from here.

| type | name | value |
| --- | --- | --- |
| TXT | @ | Brevo's domain verification code (`brevo-code:…`) |
| CNAME or TXT | the DKIM names Brevo shows | Brevo's DKIM values |
| TXT | @ | SPF, as shown by Brevo. If you already have an SPF record, merge them into one: a domain may have only one SPF record. |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:you@atelino.fr`. Move to `p=quarantine` after a few weeks of clean reports. |

## Watch

- [ ] **Error tracking.** No third-party tracker: the CSP blocks outside requests, and "no tracking" is a promise on the page.
  - Use Vercel's runtime logs, which cover `/api/contact` and the proxy.
  - Use the Playwright suite against previews.
  - "Report a problem" (fix #8) is the user-facing channel.
- [ ] **Uptime checks.** An external monitor (any uptime service; its checks don't touch the CSP) on:
  - `https://atelino.fr/`;
  - `https://atelino.fr/tools/merge-pdf/`;
  - `https://atelino.fr/sw.js`.
  - Alert to your email or phone.
- [x] **Analytics:** Atelino's own anonymous daily counters (page views by page, tool uses, language, device type), shown in the admin page. No cookie, no IP, no identifier; off for visitors who switch it off in Settings or send Do Not Track / Global Privacy Control. The privacy page says so and names MongoDB. Have the CNIL audience-measurement exemption checked by a lawyer before launch.
- [ ] **Core flow on the live site:**
  - **Desktop** (I can run this against the live URL once you share it): Merge PDF with two files; Image Compressor; JSON Formatter; offline reload.
  - **Phone** (you): open the site, add it to the home screen, turn on airplane mode, merge two PDFs.

## Mobile

No native app. The site is an installable PWA. Store builds would need a wrapper app (a Trusted Web Activity for Play). Apple may reject a pure web wrapper, so leave stores until there is a reason.

## First week

- Watch the Vercel logs for 5xx and unexpected 404s (old links).
- When email is on, send one test message through /contact/ and check it isn't in spam. If it is, the DNS records above are incomplete.
- Build fixes #8, #3 and #1 before the Show HN post (`launch/launch-plan.md`).
- After each change: the e2e suite, then a preview deploy, then production.
