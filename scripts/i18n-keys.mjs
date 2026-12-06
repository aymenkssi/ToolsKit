// Lists every string the app translates: t("…")/tr("…") literals in src, plus registry copy.
// Used by src/lib/__tests__/i18n.test.ts and when adding French entries.
import fs from "node:fs";
import path from "node:path";

export function sourceKeys(root = "src") {
  const keys = new Set();
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!p.includes("__tests__") && !p.endsWith(path.join("lib", "i18n")) && !p.endsWith(path.join("app", "[lang]", "design-system"))) walk(p); continue; }
      if (!/\.(tsx?|mjs)$/.test(e.name)) continue;
      const s = fs.readFileSync(p, "utf8");
      for (const m of s.matchAll(/\b(?:t|tr|msg)\(\s*("(?:[^"\\]|\\.)*")/g)) keys.add(JSON.parse(m[1]));
      for (const m of s.matchAll(/\b(?:t|tr)\(\s*[\w.]+ (?:===|!==|>|<|>=|<=) [\w.]+ \?\s*("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*")/g)) { keys.add(JSON.parse(m[1])); keys.add(JSON.parse(m[2])); }
    }
  };
  walk(root);
  return keys;
}

if (process.argv[1] && process.argv[1].endsWith("i18n-keys.mjs")) {
  for (const k of [...sourceKeys()].sort()) console.log(JSON.stringify(k));
}
