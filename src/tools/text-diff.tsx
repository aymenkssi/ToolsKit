"use client";

import { ArrowLeftRight } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar } from "@/components/ui/feedback";
import { Checkbox, Field, Textarea } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { publishOutput } from "@/lib/outbox";
import { diffLines, type DiffLine } from "@/lib/convert";
import { useT } from "@/lib/i18n/client";

const BEFORE = "Opening hours\nMonday to Friday: 9:00 to 18:00\nSaturday: 10:00 to 16:00\nSunday: closed\nPhone: 01 23 45 67 89";
const AFTER = "Opening hours\nMonday to Friday: 8:30 to 18:00\nSaturday: 10:00 to 16:00\nSunday: 10:00 to 13:00\nPhone: 01 23 45 67 89\nEmail: hello@example.com";

/** Unified diff text, as `diff -u` would print the body. */
function unified(d: DiffLine[]) {
  return d.map((l) => (l.kind === "add" ? "+" : l.kind === "del" ? "-" : " ") + l.text).join("\n");
}

export default function TextDiff() {
  const tr = useT();
  const [a, setA] = useState(BEFORE);
  const [b, setB] = useState(AFTER);
  const [ignoreSpace, setIgnoreSpace] = useState(false);
  const [onlyChanges, setOnlyChanges] = useState(false);
  const da = useDeferredValue(a);
  const db = useDeferredValue(b);

  useIncoming("text-diff", ({ text, files }) => {
    if (text) setA(text);
    if (files[0]) void files[0].text().then(setA);
    if (files[1]) void files[1].text().then(setB);
  });

  const diff = useMemo(() => {
    if (!ignoreSpace) return diffLines(da, db);
    // Compare with spaces squeezed, but show the real lines.
    const norm = (s: string) => s.split(/\r?\n/).map((l) => l.trim().replace(/\s+/g, " ")).join("\n");
    const d = diffLines(norm(da), norm(db));
    if (!d) return null;
    const A = da.split(/\r?\n/), B = db.split(/\r?\n/);
    return d.map((l) => ({ ...l, text: l.kind === "add" ? B[l.b! - 1] : A[l.a! - 1] }));
  }, [da, db, ignoreSpace]);

  const added = diff?.filter((l) => l.kind === "add").length ?? 0;
  const removed = diff?.filter((l) => l.kind === "del").length ?? 0;

  useEffect(() => {
    publishOutput("text-diff", diff && (added || removed) ? { text: unified(diff) } : null);
  }, [diff, added, removed]);

  // With "only changes", keep two lines of context around each change.
  const shown = useMemo(() => {
    if (!diff || !onlyChanges) return diff?.map((l) => ({ ...l, gap: false })) ?? [];
    const keep = diff.map(() => false);
    diff.forEach((l, i) => {
      if (l.kind !== "same") for (let j = Math.max(0, i - 2); j <= Math.min(diff.length - 1, i + 2); j++) keep[j] = true;
    });
    const out: (DiffLine & { gap: boolean })[] = [];
    diff.forEach((l, i) => {
      if (keep[i]) out.push({ ...l, gap: i > 0 && !keep[i - 1] });
    });
    return out;
  }, [diff, onlyChanges]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Field label={tr("Original")}>
          {({ id }) => <Textarea id={id} mono rows={10} value={a} placeholder={tr("Paste the first version.")} onChange={(e) => setA(e.target.value)} />}
        </Field>
        <Field label={tr("Changed")}>
          {({ id }) => <Textarea id={id} mono rows={10} value={b} placeholder={tr("Paste the second version.")} onChange={(e) => setB(e.target.value)} />}
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Checkbox label={tr("Ignore spaces")} hint={tr("Extra or missing spaces don't count as changes")} checked={ignoreSpace} onChange={(e) => setIgnoreSpace(e.target.checked)} />
        <Checkbox label={tr("Show only changes")} checked={onlyChanges} onChange={(e) => setOnlyChanges(e.target.checked)} />
        <Button className="sm:ml-auto" variant="secondary" icon={<ArrowLeftRight className="size-4" aria-hidden="true" />} onClick={() => { setA(b); setB(a); }}>{tr("Swap")}</Button>
      </div>

      <div aria-live="polite">
        {diff === null ? (
          <StatusBar tone="error">{tr("These texts differ in too many places to compare here.")}</StatusBar>
        ) : !da && !db ? (
          <StatusBar>{tr("Paste two versions to compare them.")}</StatusBar>
        ) : added || removed ? (
          <StatusBar tone="success">{tr("{added} lines added, {removed} removed", { added, removed })}</StatusBar>
        ) : (
          <StatusBar tone="success">{tr("The two texts are the same.")}</StatusBar>
        )}
      </div>

      {diff && (added > 0 || removed > 0) && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse font-mono text-[13px] leading-5">
            <caption className="sr-only">{tr("Differences, line by line")}</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">{tr("Original line")}</th>
                <th scope="col">{tr("Changed line")}</th>
                <th scope="col">{tr("Change")}</th>
                <th scope="col">{tr("Text")}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l, i) => (
                <tr key={i} className={(l.kind === "add" ? "bg-success-soft" : l.kind === "del" ? "bg-danger-soft" : "") + (l.gap ? " border-t-2 border-dashed border-border-strong" : "")}>
                  <td className="w-12 border-r border-border px-2 text-right text-muted select-none">{l.a ?? ""}</td>
                  <td className="w-12 border-r border-border px-2 text-right text-muted select-none">{l.b ?? ""}</td>
                  <td className="w-6 px-1 text-center font-bold select-none">
                    {l.kind === "add" ? <><span aria-hidden="true">+</span><span className="sr-only">{tr("added")}</span></> : l.kind === "del" ? <><span aria-hidden="true">−</span><span className="sr-only">{tr("removed")}</span></> : ""}
                  </td>
                  <td className="px-2 whitespace-pre-wrap break-all">{l.text || " "}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
