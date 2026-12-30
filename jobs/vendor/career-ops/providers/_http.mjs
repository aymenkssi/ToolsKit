// Replacement for career-ops' own providers/_http.mjs (NOT the original file).
//
// It exports the same names the copied providers import, on top of Node's fetch.
// Left out on purpose: the browser-like User-Agent and TLS fingerprint the original
// can use to get past bot protection. A public site says who it is; a source that
// refuses that answer is a source we do not read.

const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;
const RETRY = { retries: 2, baseDelayMs: 800, maxDelayMs: 8_000 };

export const userAgent = () =>
  `Mozilla/5.0 (compatible; OffresBot/1.0${process.env.SITE_URL ? `; +${process.env.SITE_URL}/a-propos` : ''})`;

export const resolveDefaultTimeoutMs = (raw, fallback = DEFAULT_TIMEOUT_MS) => {
  const n = Number(raw);
  return raw != null && raw !== '' && Number.isFinite(n) && n >= 1 && n <= 2_147_483_647 ? n : fallback;
};

export const sleep = (ms, ctx) =>
  typeof ctx?.sleep === 'function' ? ctx.sleep(ms) : new Promise((r) => setTimeout(r, ms));

export function providerInfo(ctx, message) {
  if (typeof ctx?.info === 'function') ctx.info(message);
}

export const isCloudflareChallenge = (err) => /challenge/i.test(err?.cfMitigated ?? '');

export function isRetryableError(err) {
  if (isCloudflareChallenge(err)) return false;
  if (err?.status === 429 || err?.status >= 500) return true;
  if (err?.status !== undefined || err?.code === 'response_too_large' || err?.name === 'TimeoutError') return false;
  if (/redirect/i.test(err?.cause?.message ?? '')) return false; // a refused redirect stays refused
  return !(err instanceof SyntaxError);
}

async function readCapped(res, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body ?? []) {
    size += chunk.length;
    if (size > maxBytes) {
      throw Object.assign(new Error(`body over ${maxBytes} bytes`), { code: 'response_too_large' });
    }
    chunks.push(chunk);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** Redirects are refused unless a caller asks: a board must answer from its own host. */
export async function fetchText(url, opts = {}) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, maxBytes = DEFAULT_MAX_BYTES, headers = {}, method = 'GET', body, redirect = 'error' } = opts;
  const h = new Headers(headers);
  if (!h.has('user-agent')) h.set('user-agent', userAgent());
  const res = await fetch(url, { method, headers: h, body, redirect, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    await res.body?.cancel();
    throw Object.assign(new Error(`HTTP ${res.status}`), {
      status: res.status,
      retryAfter: res.headers.get('retry-after'),
      cfMitigated: res.headers.get('cf-mitigated'),
    });
  }
  return readCapped(res, maxBytes);
}

export const fetchJson = async (url, opts) => JSON.parse(await fetchText(url, opts));

async function withRetry(request, ctx, policy = {}) {
  const { retries, baseDelayMs, maxDelayMs, isRetryable = isRetryableError } = { ...RETRY, ...policy };
  for (let used = 0; ; used++) {
    try {
      return await request();
    } catch (err) {
      if (used >= retries || !isRetryable(err)) throw err;
      const asked = Number(err?.retryAfter) * 1000;
      const wait = asked > 0 ? Math.min(asked, maxDelayMs * 4) : Math.min(baseDelayMs * 2 ** used, maxDelayMs);
      await sleep(wait + Math.random() * 250, ctx);
    }
  }
}

export const fetchJsonWithRetry = (ctx, url, opts = {}, policy = {}) => withRetry(() => ctx.fetchJson(url, opts), ctx, policy);
export const fetchTextWithRetry = (ctx, url, opts = {}, policy = {}) => withRetry(() => ctx.fetchText(url, opts), ctx, policy);

export const makeHttpCtx = () => ({ transport: 'http', fetchJson, fetchText });
