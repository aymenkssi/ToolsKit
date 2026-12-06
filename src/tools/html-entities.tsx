"use client";

import { useCallback, useState } from "react";
import { Checkbox } from "@/components/ui/forms";
import { Segmented, TextTransform } from "@/components/tools/text-transform";
import { htmlDecode, htmlEncode } from "@/lib/convert";
import { useT } from "@/lib/i18n/client";

type Dir = "encode" | "decode";

// Named entities (&eacute;, &hellip;...) are read with the browser's own table.
// A <textarea> parses its content as text, so no tag or script can come to life.
let decoder: HTMLTextAreaElement | null = null;
function named(entity: string) {
  decoder ??= document.createElement("textarea");
  decoder.innerHTML = entity;
  const v = decoder.value;
  return v === entity ? null : v;
}

export default function HtmlEntities() {
  const tr = useT();
  const [dir, setDir] = useState<Dir>("encode");
  const [nonAscii, setNonAscii] = useState(false);
  const [input, setInput] = useState(`<p class="note">Café & "crème" — 5 > 3</p>`);
  const run = useCallback((s: string) => (dir === "encode" ? htmlEncode(s, nonAscii) : htmlDecode(s, named)), [dir, nonAscii]);
  return (
    <TextTransform
      slug="html-entities"
      input={input}
      setInput={setInput}
      run={run}
      inputLabel={dir === "encode" ? tr("Text or HTML") : tr("Text with entities")}
      outputLabel={dir === "encode" ? tr("Escaped") : tr("Decoded")}
      placeholder={dir === "encode" ? tr("Paste text to show as-is inside HTML.") : tr("Paste text with &amp; &lt; &#233; and similar.")}
      accept=".html,.htm,.txt,text/html,text/plain"
      onSwap={(out) => {
        setInput(out);
        setDir(dir === "encode" ? "decode" : "encode");
      }}
      controls={
        <>
          <Segmented label={tr("Direction")} value={dir} onChange={setDir} options={[{ value: "encode", label: tr("Encode") }, { value: "decode", label: tr("Decode") }]} />
          {dir === "encode" && <Checkbox className="pb-2" label={tr("Also encode accents and emoji")} hint={tr("For old systems that only accept ASCII")} checked={nonAscii} onChange={(e) => setNonAscii(e.target.checked)} />}
        </>
      }
    />
  );
}
