/// <reference lib="webworker" />
// Runs a regular expression away from the page, so a pattern that never
// finishes (catastrophic backtracking) can be stopped without freezing the tab.

const LIMIT = 1000;
type In = { pattern: string; flags: string; text: string };
export type RegexMatch = { index: number; text: string; groups: (string | undefined)[]; named: Record<string, string | undefined> };

const post = (m: unknown) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

self.onmessage = (e: MessageEvent<{ id: number; payload: In }>) => {
  const { id, payload } = e.data;
  let re: RegExp;
  try {
    re = new RegExp(payload.pattern, payload.flags.includes("g") ? payload.flags : payload.flags + "g");
  } catch (err) {
    post({ id, error: { code: "unsupported", message: (err as Error).message.replace(/^Invalid regular expression: /, "") } });
    return;
  }
  const global = payload.flags.includes("g");
  const matches: RegexMatch[] = [];
  for (const m of payload.text.matchAll(re)) {
    matches.push({ index: m.index ?? 0, text: m[0], groups: m.slice(1), named: { ...(m.groups ?? {}) } });
    if (!global || matches.length >= LIMIT) break;
  }
  post({ id, result: { matches, capped: matches.length >= LIMIT } });
};
