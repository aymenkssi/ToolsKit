"use client";

import { Copy, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Checkbox, Slider } from "@/components/ui/forms";
import { copyText } from "@/lib/output";
import { entropyBits, makePassword, type SetName } from "@/lib/text-tools";

const SET_LABELS: { set: SetName; label: string; hint: string }[] = [
  { set: "lower", label: "Lowercase", hint: "a–z" },
  { set: "upper", label: "Uppercase", hint: "A–Z" },
  { set: "digits", label: "Numbers", hint: "0–9" },
  { set: "symbols", label: "Symbols", hint: "! # $ % & * + - = ? @" },
];

function strength(bits: number) {
  if (bits < 50) return { label: "Weak", tone: "danger" as const };
  if (bits < 80) return { label: "Fair", tone: "neutral" as const };
  if (bits < 110) return { label: "Strong", tone: "success" as const };
  return { label: "Very strong", tone: "success" as const };
}

export default function PasswordGenerator() {
  const toast = useToast();
  const [length, setLength] = useState(20);
  const [sets, setSets] = useState<SetName[]>(["lower", "upper", "digits", "symbols"]);
  const [noLookalikes, setNoLookalikes] = useState(false);
  const [round, setRound] = useState(0);
  // A new password whenever a setting changes or the user asks for one.
  const password = useMemo(() => makePassword(length, sets, noLookalikes), [length, sets, noLookalikes, round]); // eslint-disable-line react-hooks/exhaustive-deps -- round forces a new one
  const bits = entropyBits(length, sets, noLookalikes);
  const s = strength(bits);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface-2 p-4">
        <output aria-label="Generated password" aria-live="polite" className="block min-h-8 font-mono text-xl break-all text-text">
          {password || "—"}
        </output>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            disabled={!password}
            icon={<Copy className="size-4" aria-hidden="true" />}
            onClick={async () => {
              const ok = await copyText(password);
              toast(ok ? "Password copied" : "Your browser blocked copying. Select the password and copy it.", ok ? "success" : "error");
            }}
          >
            Copy
          </Button>
          <Button variant="secondary" icon={<RefreshCw className="size-4" aria-hidden="true" />} disabled={!sets.length} onClick={() => setRound((r) => r + 1)}>
            New password
          </Button>
          {password && (
            <span className="ml-auto flex items-center gap-2 text-sm text-muted">
              <Badge tone={s.tone}>{s.label}</Badge> about {bits} bits
            </span>
          )}
        </div>
      </div>

      <Slider label="Length" value={length} min={6} max={128} format={(v) => `${v} characters`} onChange={(e) => setLength(Number(e.target.value))} />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Use</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SET_LABELS.map(({ set, label, hint }) => (
            <Checkbox
              key={set}
              label={label}
              hint={hint}
              checked={sets.includes(set)}
              onChange={(e) => setSets((p) => (e.target.checked ? [...p, set] : p.filter((x) => x !== set)))}
            />
          ))}
        </div>
      </fieldset>
      <Checkbox label="Skip look-alike characters" hint="Leaves out I, l, 1, O, 0 and o, for passwords you read aloud or type by hand" checked={noLookalikes} onChange={(e) => setNoLookalikes(e.target.checked)} />

      {!sets.length && <StatusBar tone="error">Pick at least one kind of character.</StatusBar>}
      <p className="text-xs text-muted">Made with your browser&apos;s cryptographic random generator. The password is never stored or sent: once you leave the page, it is gone.</p>
    </div>
  );
}
