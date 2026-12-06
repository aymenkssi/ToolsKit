// Email addresses from environment variables, for the contact route.
/** "Plainbench <hello@example.com>" or "hello@example.com" -> { name?, email }. */
export function parseAddress(value: string | undefined): { email: string; name?: string } | null {
  const v = value?.trim();
  if (!v) return null;
  const m = /^(.*?)\s*<([^<>\s]+@[^<>\s]+)>$/.exec(v);
  if (m) return m[1] ? { name: m[1].replace(/^"|"$/g, ""), email: m[2] } : { email: m[2] };
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? { email: v } : null;
}
