"use client";

import { useCallback, useState } from "react";
import { Checkbox, Field, Select } from "@/components/ui/forms";
import { Segmented, TextTransform } from "@/components/tools/text-transform";
import { urlDecode, urlEncode, urlParts, type UrlMode } from "@/lib/convert";
import { useT } from "@/lib/i18n/client";

type Dir = "encode" | "decode";

export default function UrlEncoder() {
  const tr = useT();
  const [dir, setDir] = useState<Dir>("decode");
  const [mode, setMode] = useState<UrlMode>("component");
  const [plus, setPlus] = useState(false);
  const [input, setInput] = useState("https://shop.example/search?q=caf%C3%A9%20cr%C3%A8me&sort=price&page=2");
  const run = useCallback((s: string) => (dir === "encode" ? urlEncode(s, mode, plus) : urlDecode(s, plus)), [dir, mode, plus]);
  return (
    <TextTransform
      slug="url-encoder"
      input={input}
      setInput={setInput}
      run={run}
      inputLabel={dir === "encode" ? tr("Text") : tr("Encoded text")}
      outputLabel={dir === "encode" ? tr("Encoded text") : tr("Text")}
      placeholder={tr("Type or paste text or a web address.")}
      onSwap={(out) => {
        setInput(out);
        setDir(dir === "encode" ? "decode" : "encode");
      }}
      controls={
        <>
          <Segmented label={tr("Direction")} value={dir} onChange={setDir} options={[{ value: "encode", label: tr("Encode") }, { value: "decode", label: tr("Decode") }]} />
          {dir === "encode" && (
            <div className="w-full sm:w-72">
              <Field label={tr("What you're encoding")}>
                {({ id }) => (
                  <Select id={id} value={mode} onChange={(e) => setMode(e.target.value as UrlMode)}>
                    <option value="component">{tr("A value (query parameter, path part)")}</option>
                    <option value="uri">{tr("A whole address (keeps : / ? & =)")}</option>
                  </Select>
                )}
              </Field>
            </div>
          )}
          <Checkbox className="pb-2" label={dir === "encode" ? tr("Spaces as +") : tr("Read + as a space")} hint={tr("As in web forms")} checked={plus} onChange={(e) => setPlus(e.target.checked)} />
        </>
      }
    >
      {(text, result) => {
        const parts = urlParts(dir === "decode" ? text : result.ok ? result.output : "") ?? urlParts(text);
        if (!parts) return null;
        const rows: [string, string][] = [[tr("Protocol"), parts.protocol], [tr("Host"), parts.host], [tr("Path"), parts.path], ...(parts.hash ? [[tr("Fragment"), parts.hash] as [string, string]] : [])];
        return (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <caption className="px-4 pt-3 text-left text-sm font-semibold">{tr("Parts of this address")}</caption>
              <tbody>
                {rows.map(([k, v]) => (
                  <tr key={k} className="odd:bg-surface even:bg-surface-2">
                    <th scope="row" className="w-1/4 px-4 py-2 font-semibold">{k}</th>
                    <td className="px-4 py-2 font-mono break-all text-secondary">{v}</td>
                  </tr>
                ))}
                {parts.params.map(([k, v], i) => (
                  <tr key={`${k}-${i}`} className="odd:bg-surface even:bg-surface-2">
                    <th scope="row" className="w-1/4 px-4 py-2 font-mono font-semibold break-all">?{k}</th>
                    <td className="px-4 py-2 font-mono break-all text-secondary">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }}
    </TextTransform>
  );
}
