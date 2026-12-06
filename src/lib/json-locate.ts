// Finds where JSON is broken. Browsers word JSON.parse errors differently and
// some give no position at all, so on failure we walk the text ourselves.
// Only runs after JSON.parse has already failed.

export type JsonProblem = { message: string; line: number; column: number; offset: number };

export function locateJsonError(text: string): JsonProblem | null {
  let i = 0;

  const fail = (message: string, at = i): never => {
    const before = text.slice(0, at);
    const line = before.split("\n").length;
    const column = at - before.lastIndexOf("\n");
    throw { message, line, column, offset: at } satisfies JsonProblem;
  };

  const describe = (ch: string | undefined) => (ch === undefined ? "the end of the text" : JSON.stringify(ch));

  const ws = () => {
    while (i < text.length && " \t\n\r".includes(text[i])) i++;
  };

  function value(): void {
    ws();
    const ch = text[i];
    if (ch === "{") return object();
    if (ch === "[") return array();
    if (ch === '"') return string();
    if (ch === "-" || (ch >= "0" && ch <= "9")) return number();
    for (const word of ["true", "false", "null"]) {
      if (text.startsWith(word, i)) {
        i += word.length;
        return;
      }
    }
    if (ch === "'") fail("Strings need double quotes, not single quotes");
    fail(`Expected a value but found ${describe(ch)}`);
  }

  function object() {
    i++; // {
    ws();
    if (text[i] === "}") {
      i++;
      return;
    }
    for (;;) {
      ws();
      if (text[i] === "}") fail("Remove the comma before }");
      if (text[i] !== '"') fail(text[i] === "'" ? "Keys need double quotes, not single quotes" : `Expected a key in double quotes but found ${describe(text[i])}`);
      string();
      ws();
      if (text[i] !== ":") fail(`Expected ":" after the key but found ${describe(text[i])}`);
      i++;
      value();
      ws();
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "}") {
        i++;
        return;
      }
      fail(`Expected "," or "}" but found ${describe(text[i])}`);
    }
  }

  function array() {
    i++; // [
    ws();
    if (text[i] === "]") {
      i++;
      return;
    }
    for (;;) {
      ws();
      if (text[i] === "]") fail("Remove the comma before ]");
      value();
      ws();
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "]") {
        i++;
        return;
      }
      fail(`Expected "," or "]" but found ${describe(text[i])}`);
    }
  }

  function string() {
    const start = i;
    i++; // opening quote
    while (i < text.length) {
      const ch = text[i];
      if (ch === '"') {
        i++;
        return;
      }
      if (ch === "\\") {
        const esc = text[i + 1];
        if (esc === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail("A \\u escape needs four hex digits");
          i += 6;
          continue;
        }
        if (!esc || !'"\\/bfnrt'.includes(esc)) fail(`Unknown escape \\${esc ?? ""}`);
        i += 2;
        continue;
      }
      if (ch < " ") fail(ch === "\n" ? "Line breaks inside a string must be written as \\n" : "Control characters must be escaped");
      i++;
    }
    fail("This string is never closed with a double quote", start);
  }

  function number() {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m) fail("This number isn't written the JSON way");
    i += m![0].length;
    if (/[0-9.]/.test(text[i] ?? "")) fail("This number isn't written the JSON way");
  }

  try {
    ws();
    if (i >= text.length) fail("The text is empty");
    value();
    ws();
    if (i < text.length) fail(`Unexpected ${describe(text[i])} after the end of the JSON`);
    return null;
  } catch (e) {
    return e as JsonProblem;
  }
}
