"use client";

import { useCallback, useState } from "react";
import { Checkbox } from "@/components/ui/forms";
import { Segmented, TextTransform } from "@/components/tools/text-transform";
import { base64Decode, base64Encode } from "@/lib/convert";
import { useT } from "@/lib/i18n/client";

type Dir = "encode" | "decode";

export default function Base64Tool() {
  const tr = useT();
  const [dir, setDir] = useState<Dir>("encode");
  const [urlSafe, setUrlSafe] = useState(false);
  const [input, setInput] = useState("Bonjour, Atelino ! 👋");
  const run = useCallback((s: string) => (dir === "encode" ? base64Encode(s, urlSafe) : base64Decode(s)), [dir, urlSafe]);
  return (
    <TextTransform
      slug="base64"
      input={input}
      setInput={setInput}
      run={run}
      inputLabel={dir === "encode" ? tr("Text") : tr("Base64")}
      outputLabel={dir === "encode" ? tr("Base64") : tr("Text")}
      placeholder={dir === "encode" ? tr("Type or paste text to encode.") : tr("Paste Base64 to decode. Line breaks and a data: prefix are fine.")}
      accept=".txt,.b64,text/plain"
      download={{ name: dir === "encode" ? "encoded.txt" : "decoded.txt", type: "text/plain" }}
      onSwap={(out) => {
        setInput(out);
        setDir(dir === "encode" ? "decode" : "encode");
      }}
      controls={
        <>
          <Segmented label={tr("Direction")} value={dir} onChange={setDir} options={[{ value: "encode", label: tr("Encode") }, { value: "decode", label: tr("Decode") }]} />
          {dir === "encode" && <Checkbox className="pb-2" label={tr("URL-safe")} hint={tr("- and _ instead of + and /, no = at the end")} checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />}
        </>
      }
    />
  );
}
