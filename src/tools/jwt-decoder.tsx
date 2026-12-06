"use client";

import { msg } from "@/lib/i18n";
import { Copy } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Field, Textarea } from "@/components/ui/forms";
import { useIncoming } from "@/lib/incoming";
import { copyText } from "@/lib/output";
import { publishOutput } from "@/lib/outbox";
import { decodeJwt } from "@/lib/text-tools";
import { useLocale, useT } from "@/lib/i18n/client";
import { intlLocale, type Locale } from "@/lib/i18n";

// A made-up token for the example. Its signature is not real.
const EXAMPLE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTQyIiwibmFtZSI6IlNhbXBsZSBQZXJzb24iLCJyb2xlIjoiZWRpdG9yIiwiaWF0IjoxNzY0OTc5MjAwLCJleHAiOjE3NjQ5ODI4MDB9.c2lnbmF0dXJlLW5vdC1jaGVja2Vk";

const TIME_CLAIMS: Record<string, string> = { exp: msg("Expires"), iat: msg("Issued"), nbf: msg("Not before"), auth_time: msg("Signed in") };
const NAMES: Record<string, string> = { iss: msg("Issuer"), sub: msg("Subject"), aud: msg("Audience"), jti: msg("Token ID"), ...TIME_CLAIMS };

function when(sec: number, locale: Locale) {
  return new Date(sec * 1000).toLocaleString(intlLocale(locale), { dateStyle: "medium", timeStyle: "long" });
}

export default function JwtDecoder() {
  const tr = useT();
  const locale = useLocale();
  const toast = useToast();
  const [token, setToken] = useState(EXAMPLE);
  // Read the clock once per token, not on every render.
  const [now, setNow] = useState(() => Date.now() / 1000);
  const deferred = useDeferredValue(token);
  const r = useMemo(() => decodeJwt(deferred), [deferred]);

  useIncoming("jwt-decoder", ({ text }) => {
    if (text) {
      setToken(text.trim());
      setNow(Date.now() / 1000);
    }
  });

  const payloadText = r.ok ? JSON.stringify(r.jwt.payload, null, 2) : "";
  useEffect(() => {
    publishOutput("jwt-decoder", r.ok ? { text: payloadText } : null);
  }, [r, payloadText]);

  const exp = r.ok && typeof r.jwt.payload.exp === "number" ? r.jwt.payload.exp : null;
  const nbf = r.ok && typeof r.jwt.payload.nbf === "number" ? r.jwt.payload.nbf : null;

  async function copy(text: string) {
    const ok = await copyText(text);
    toast(ok ? tr("Copied to clipboard") : tr("Your browser blocked copying."), ok ? "success" : "error");
  }

  return (
    <div className="flex flex-col gap-4">
      <Field label={tr("Token")} hint={tr("Paste a JSON Web Token. A leading “Bearer ” is fine.")}>
        {({ id, describedBy }) => (
          <Textarea id={id} mono rows={4} className="break-all" wrap="soft" value={token} aria-describedby={describedBy} aria-invalid={!r.ok && token.trim() !== "" ? true : undefined} onChange={(e) => { setToken(e.target.value); setNow(Date.now() / 1000); }} />
        )}
      </Field>

      {!r.ok ? (
        <StatusBar tone={token.trim() ? "error" : "neutral"}>{r.message}</StatusBar>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{String(r.jwt.header.alg ?? "no alg")}</Badge>
            {exp !== null && (exp < now ? <Badge tone="danger">{tr("Expired")}</Badge> : <Badge tone="success">{tr("Not expired")}</Badge>)}
            {nbf !== null && nbf > now && <Badge tone="danger">{tr("Not valid yet")}</Badge>}
            {r.jwt.header.alg === "none" && <Badge tone="danger">{tr("Unsigned")}</Badge>}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section aria-labelledby="jwt-h" className="flex min-w-0 flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <h2 id="jwt-h" className="text-sm font-semibold">{tr("Header")}</h2>
                <Button size="sm" variant="ghost" icon={<Copy className="size-4" aria-hidden="true" />} onClick={() => copy(JSON.stringify(r.jwt.header, null, 2))}>{tr("Copy")}</Button>
              </div>
              <pre className="overflow-auto rounded-md border border-border bg-surface-2 p-3 font-mono text-[13px] leading-5">{JSON.stringify(r.jwt.header, null, 2)}</pre>
            </section>
            <section aria-labelledby="jwt-p" className="flex min-w-0 flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <h2 id="jwt-p" className="text-sm font-semibold">{tr("Payload")}</h2>
                <Button size="sm" variant="ghost" icon={<Copy className="size-4" aria-hidden="true" />} onClick={() => copy(payloadText)}>{tr("Copy")}</Button>
              </div>
              <pre className="overflow-auto rounded-md border border-border bg-surface-2 p-3 font-mono text-[13px] leading-5">{payloadText}</pre>
            </section>
          </div>
          {Object.keys(r.jwt.payload).some((k) => k in NAMES) && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{tr("Standard claims")}</caption>
                <tbody>
                  {Object.entries(r.jwt.payload).filter(([k]) => k in NAMES).map(([k, v]) => (
                    <tr key={k} className="odd:bg-surface even:bg-surface-2">
                      <th scope="row" className="w-1/3 px-4 py-2 font-semibold">{NAMES[k] ? tr(NAMES[k]) : k} <span className="font-mono text-xs font-normal text-muted">{k}</span></th>
                      <td className="px-4 py-2 break-all text-secondary">{k in TIME_CLAIMS && typeof v === "number" ? when(v, locale) : typeof v === "string" ? v : JSON.stringify(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <StatusBar>{tr("The signature is shown but not checked: that needs the secret or public key, which should never be pasted into a website.")}</StatusBar>
        </>
      )}
    </div>
  );
}
