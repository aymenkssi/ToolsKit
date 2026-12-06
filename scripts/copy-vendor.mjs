// Copies the pdf.js data files the PDF worker loads at runtime (fonts, CMaps,
// image decoders) into public/, so they are served from our own origin.
import { cpSync, mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const from = root + "node_modules/pdfjs-dist/";
const to = root + "public/vendor/pdfjs/";
mkdirSync(to, { recursive: true });
for (const dir of ["standard_fonts", "cmaps", "wasm", "iccs"]) cpSync(from + dir, to + dir, { recursive: true });
cpSync(from + "LICENSE", to + "LICENSE");
console.log("vendor: copied pdf.js data to public/vendor/pdfjs/");
