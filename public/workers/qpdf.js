// Atelino: password protection for PDFs, with qpdf compiled to WebAssembly.
// A classic worker (qpdf's build is a script, not a module). Same messages as
// src/lib/worker-client.ts: { id, type, payload } in, { id, result } or { id, error } out.
/* global Module */
importScripts("/vendor/qpdf/qpdf.js");

// qpdf's build writes its messages straight to the console, whatever print options it is
// given. Catch them here instead: they are how a wrong password is told apart from a
// damaged file, and they mean nothing to the person using the page.
let errors = [];
console.error = (...a) => { errors.push(a.join(" ")); };
console.log = () => {};
console.warn = () => {};

let wasm = null;
async function engine() {
  wasm ??= fetch("/vendor/qpdf/qpdf.wasm").then((r) => r.arrayBuffer());
  const binary = await wasm;
  errors = [];
  const q = await Module({ wasmBinary: binary.slice(0), locateFile: (f) => "/vendor/qpdf/" + f });
  return { q, get errors() { return errors; } };
}

function run(q, args) {
  try {
    return q.callMain(args);
  } catch (e) {
    return typeof e === "object" && e && "status" in e ? e.status : 2;
  }
}

function randomPassword() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

const fail = (code, message) => ({ code, message });

async function protect({ bytes, user, owner, print, copy, edit }) {
  const { q, errors } = await engine();
  q.FS.writeFile("/in.pdf", new Uint8Array(bytes));
  const args = ["--encrypt", user, owner || randomPassword(), "256"];
  if (!print) args.push("--print=none");
  if (!copy) args.push("--extract=n");
  if (!edit) args.push("--modify=none", "--annotate=n", "--form=n", "--assemble=n");
  args.push("--", "/in.pdf", "/out.pdf");
  const rc = run(q, args);
  // 3 means "done, with warnings": the file is written.
  if (rc !== 0 && rc !== 3) {
    if (errors.some((e) => /password/i.test(e))) throw fail("encrypted", "This PDF already has a password. Remove it first with Unlock PDF.");
    throw fail("corrupt", "This file couldn't be read as a PDF. It may be damaged.");
  }
  return q.FS.readFile("/out.pdf");
}

async function unlock({ bytes, password }) {
  const { q, errors } = await engine();
  q.FS.writeFile("/in.pdf", new Uint8Array(bytes));
  const rc = run(q, ["--password=" + password, "--decrypt", "/in.pdf", "/out.pdf"]);
  if (rc !== 0 && rc !== 3) {
    if (errors.some((e) => /invalid password/i.test(e))) throw fail("password", password ? "That password isn't right." : "This PDF needs its password to open.");
    throw fail("corrupt", "This file couldn't be read as a PDF. It may be damaged.");
  }
  return q.FS.readFile("/out.pdf");
}

self.onmessage = async (e) => {
  const { id, type, payload } = e.data;
  try {
    const result = type === "protect" ? await protect(payload) : type === "unlock" ? await unlock(payload) : null;
    if (!result) throw fail("unsupported", "Unknown request.");
    self.postMessage({ id, result }, [result.buffer]);
  } catch (err) {
    self.postMessage({ id, error: err && err.code ? err : fail("unknown", String((err && err.message) || err)) });
  }
};
