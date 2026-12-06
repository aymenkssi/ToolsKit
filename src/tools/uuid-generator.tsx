"use client";

import { Copy, Download, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/forms";
import { Segmented } from "@/components/tools/text-transform";
import { publishOutput } from "@/lib/outbox";
import { copyText, downloadBlob } from "@/lib/output";
import { uuidV4, uuidV7 } from "@/lib/convert";
import { trackToolUse } from "@/lib/track";
import { useT } from "@/lib/i18n/client";

type Version = "4" | "7";

export default function UuidGenerator() {
  const tr = useT();
  const toast = useToast();
  const [version, setVersion] = useState<Version>("4");
  const [count, setCount] = useState(5);
  const [upper, setUpper] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [ids, setIds] = useState<string[]>([]);

  const make = useCallback(() => {
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      // v7 IDs made in the same millisecond still sort in order: add i to the clock.
      let id = version === "4" ? uuidV4() : uuidV7(Date.now() + i);
      if (!hyphens) id = id.replace(/-/g, "");
      if (upper) id = id.toUpperCase();
      out.push(id);
    }
    setIds(out);
  }, [count, version, upper, hyphens]);

  // Make a fresh set whenever an option changes, and on first load.
  useEffect(() => {
    make();
  }, [make]);

  const text = ids.join("\n");
  useEffect(() => {
    publishOutput("uuid-generator", text ? { text } : null);
  }, [text]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <Segmented label={tr("Version")} value={version} onChange={setVersion} options={[{ value: "4", label: tr("v4 (random)") }, { value: "7", label: tr("v7 (sorted by time)") }]} />
        <div className="w-28">
          <Field label={tr("How many")}>
            {({ id }) => <Input id={id} type="number" min={1} max={1000} value={count} onChange={(e) => setCount(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))} />}
          </Field>
        </div>
        <Checkbox className="pb-2" label={tr("Uppercase")} checked={upper} onChange={(e) => setUpper(e.target.checked)} />
        <Checkbox className="pb-2" label={tr("Hyphens")} checked={hyphens} onChange={(e) => setHyphens(e.target.checked)} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<RefreshCw className="size-4" aria-hidden="true" />} onClick={() => { make(); trackToolUse("uuid-generator"); }}>{tr("Make new ones")}</Button>
        <Button variant="primary" icon={<Copy className="size-4" aria-hidden="true" />} onClick={async () => {
          const ok = await copyText(text);
          toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying."), ok ? "success" : "error");
          trackToolUse("uuid-generator");
        }}>{count === 1 ? tr("Copy") : tr("Copy all")}</Button>
        <Button variant="secondary" icon={<Download className="size-4" aria-hidden="true" />} onClick={() => downloadBlob(new Blob([text + "\n"], { type: "text/plain" }), "uuids.txt")}>{tr("Download")}</Button>
      </div>
      <Field label={tr("Your IDs")}>
        {({ id }) => <Textarea id={id} mono readOnly rows={Math.min(14, Math.max(3, ids.length))} value={text} />}
      </Field>
      <StatusBar>{version === "4" ? tr("Made with your browser's cryptographic generator. Two v4 IDs colliding is, in practice, impossible.") : tr("v7 IDs start with the current time, so they sort in the order they were made. Good for database keys.")}</StatusBar>
    </div>
  );
}
