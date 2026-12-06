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

Chosen by the owner on 2026-12-07: **the same setup as Waselni**, on your own server (VPS) with Docker Compose, behind the Traefik that already runs there. The files are in the repo: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.env.example`.

- [ ] **Production database: MongoDB 7 in a container** (`mongodb` service in `docker-compose.yml`), on a private network the internet cannot reach, data in the `atelino_mongo` volume. It holds the admin settings and the anonymous daily counters, nothing else. The app gets `MONGODB_URI` from the compose file, built from `MONGO_ROOT_USER` and `MONGO_ROOT_PASSWORD`. The database `atelino` and its two collections (`settings`, `stats_days`) are created on first use.
- [ ] **Secrets only in `.env` on the server**, never in a committed file (`.env*` is git-ignored and kept out of the Docker image). Names match `.env.example`:

  | name | value | when |
  | --- | --- | --- |
  | `SITE_URL` | `https://atelino.fr` (also passed to the build; must start with https:// so the admin cookie is marked Secure) | before the first build |
  | `ADMIN_PASSWORD` | a long password only you know | before launch |
  | `ADMIN_SECRET` | 32+ random characters (`openssl rand -base64 48`); changing it signs you out and makes a Brevo key saved in the admin unreadable | before launch |
  | `MONGO_ROOT_USER` | `atelino` | before launch |
  | `MONGO_ROOT_PASSWORD` | letters and digits only, `openssl rand -hex 24` | before launch |
  | `MONGODB_URI` | leave empty with Docker (the compose file sets it) | |
  | `BREVO_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | optional: easier to enter in the admin page | when you do email |

  The three Brevo values can be entered in the admin page at `https://atelino.fr/admin/`, Emails tab (the key is stored encrypted with `ADMIN_SECRET`); values saved there win over the variables. Until a key, a recipient and a sender exist one way or the other, the contact form says "The contact form isn't set up yet." The Emails tab has a "Send a test email" button.
- [ ] **Backups:** `docker exec atelino-mongodb mongodump --archive --gzip -u atelino -p … --authenticationDatabase admin > atelino-$(date +%F).gz`, from a cron job on the server. Losing it only loses counters and settings.
- [x] **Stripe live:** not applicable. Free, no payments.
- [x] **OAuth:** not applicable. No sign-in for visitors.
- [ ] **Email sending domain verified in Brevo:** later, with the email step.

## Host

Step-by-step manual for the owner, in French: **`DEPLOIEMENT.md`** at the repo root (checks, DNS, `.env`, build, verification, Brevo, backups with `scripts/backup-mongo.sh`, updates and rollback, troubleshooting, Docker/Traefik annexes).

Your server, the one that runs Waselni. It already has Traefik on the external Docker network `web`, with the `websecure` entrypoint and the `letsencrypt` certificate resolver; `docker-compose.yml` uses those same names. Steps for you:

1. On the server: `git clone` the repo (branch `claude/practical-brahmagupta-gnz873`, or `main` once merged) into its own folder, next to Waselni's.
2. `cp .env.example .env`, then fill in the values above (`nano .env`). Check `chmod 600 .env`.
3. `docker compose up -d --build`. The first build takes a few minutes. `docker compose ps` should show both containers healthy; `docker compose logs -f app` shows the server.
4. Open `https://atelino.fr/`: Traefik asks Let's Encrypt for the certificate on the first visit, once the DNS below points at the server. Then `https://atelino.fr/admin/`, sign in, and check the Security tab.
5. Updates: `git pull && docker compose up -d --build app`. The database is untouched.

Notes:
- The image runs `next start` as a non-root user on port 3000, only reachable through Traefik (no port is published). It is about 700 MB, mostly Next.js itself.
- It does not use Next's "standalone" output on purpose: in Next 16.5 that server, bound to 0.0.0.0, treats the proxy's internal rewrites as external requests, and the English pages loop. Tested here on 2026-12-07.
- No Docker daemon was available in the build environment, so the image itself was not built here. The same build and `next start` with production dependencies only were run and checked behind simulated Traefik headers.
- Vercel remains possible (`MONGODB_URI` from MongoDB Atlas, EU region), but it is not the chosen path.

## Domain

Chosen by the owner on 2026-12-06: **atelino.fr**. The AFNIC registry had no record of it that day, so it is likely free. Buy it at any registrar accredited for .fr. The holder must live in, or be a company in, the EU (or Iceland, Liechtenstein, Norway or Switzerland). Traefik gets the HTTPS certificate from Let's Encrypt automatically.

| record | name | value |
| --- | --- | --- |
| A | @ | your server's IPv4 address (the same one as Waselni) |
| A | www | the same address |
| AAAA | @ and www | the server's IPv6 address, only if the server has one |

- **Canonical host:** `atelino.fr`, the apex. `www.atelino.fr` is redirected to it (permanent) by the Traefik middleware in `docker-compose.yml`.
- **HTTPS:** check that the padlock appears and that http:// redirects (your Traefik's `web` entrypoint should already redirect to `websecure`, as for Waselni).

### Email DNS (when you turn on contact email)

In Brevo, go to Senders, Domains & Dedicated IPs, add `atelino.fr` and choose Authenticate. **Copy every value from Brevo's screen**; don't type them from here.

| type | name | value |
| --- | --- | --- |
| TXT | @ | Brevo's domain verification code (`brevo-code:…`) |
| CNAME or TXT | the DKIM names Brevo shows | Brevo's DKIM values |
| TXT | @ | SPF, as shown by Brevo. If you already have an SPF record, merge them into one: a domain may have only one SPF record. |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:you@atelino.fr`. Move to `p=quarantine` after a few weeks of clean reports. |

## Search engines (after the site is live)

What the site already does, checked by `e2e/seo.spec.ts`:
- `/sitemap.xml` lists the 54 public pages (27 in English, 27 in French), each naming its twin in the other language; `/robots.txt` points to it and keeps crawlers out of `/admin/` and `/api/`.
- Every page has its own title and a 90 to 160 character description in its language, a canonical link, `hreflang` links (en, fr, x-default) and its own social preview tags.
- Structured data (JSON-LD): the home page describes the site; each tool page is a free `WebApplication` with its breadcrumb and its visible questions as `FAQPage`; each category lists its tools. No ratings or review counts, since there are none.
- Personal pages (Recent, Saved, Settings), the admin, the design page, the offline page and the 404 carry `noindex`.
- All of it uses `SITE_URL`, which the Docker build receives. A build without it would point every link at localhost.

Steps for you, once https://atelino.fr answers:
1. **Google Search Console** (search.google.com/search-console): add a **Domain** property for `atelino.fr` and prove ownership with the DNS TXT record it gives you (at your registrar). Then Sitemaps, submit `https://atelino.fr/sitemap.xml`. Use URL inspection on the home page and one tool page, and ask for indexing.
2. **Bing Webmaster Tools** (bing.com/webmasters): import the site from Search Console, or verify the same way, and submit the sitemap. This also covers DuckDuckGo, Ecosia and Qwant, which rely partly on Bing.
3. If you prefer a meta tag to a DNS record, put the code in `.env` as `GOOGLE_SITE_VERIFICATION` or `BING_SITE_VERIFICATION` and rebuild (`docker compose up -d --build app`): the compose file passes both to the build.
4. Check one tool page in Google's Rich Results Test (search.google.com/test/rich-results) after launch.
5. After two to four weeks, look at Search Console, Performance: which searches show the pages, and which pages are "Crawled, not indexed". New sites take weeks to rank; links from relevant places help most (a Product Hunt or Hacker News post, French dev or productivity forums, directories of free tools).

## Watch

- [ ] **Error tracking.** No third-party tracker: the CSP blocks outside requests, and "no tracking" is a promise on the page.
  - Use `docker compose logs app`, which covers `/api/contact` and the proxy.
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

- Watch `docker compose logs app` for 5xx and unexpected 404s (old links).
- When email is on, send one test message through /contact/ and check it isn't in spam. If it is, the DNS records above are incomplete.
- Build fixes #8, #3 and #1 before the Show HN post (`launch/launch-plan.md`).
- After each change: the e2e suite, then a preview deploy, then production.
