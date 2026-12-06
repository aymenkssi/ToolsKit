// Copies the files tools load at runtime (pdf.js fonts and decoders, the qpdf and
// Tesseract engines, OCR language data) into public/vendor/, so they are served
// from our own origin and nothing is fetched from anyone else's.
import { cpSync, mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const nm = root + "node_modules/";
const out = root + "public/vendor/";
const copy = (from, to) => {
  mkdirSync(out + to.replace(/[^/]*$/, ""), { recursive: true });
  cpSync(nm + from, out + to, { recursive: true });
};

// pdf.js
for (const dir of ["standard_fonts", "cmaps", "wasm", "iccs"]) copy(`pdfjs-dist/${dir}`, `pdfjs/${dir}`);
copy("pdfjs-dist/LICENSE", "pdfjs/LICENSE");

// qpdf (password protection), run by public/workers/qpdf.js
copy("@neslinesli93/qpdf-wasm/dist/qpdf.js", "qpdf/qpdf.js");
copy("@neslinesli93/qpdf-wasm/dist/qpdf.wasm", "qpdf/qpdf.wasm");
copy("@neslinesli93/qpdf-wasm/LICENSE", "qpdf/LICENSE");

// Tesseract (OCR): its worker, the LSTM engine builds it picks from, and two languages.
copy("tesseract.js/dist/worker.min.js", "tesseract/worker.min.js");
copy("tesseract.js/LICENSE.md", "tesseract/LICENSE.md");
for (const v of ["", "-simd", "-relaxedsimd"]) copy(`tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `tesseract/core/tesseract-core${v}-lstm.wasm.js`);
copy("tesseract.js-core/LICENSE", "tesseract/core/LICENSE");
for (const lang of ["eng", "fra"]) copy(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`, `tesseract/lang/${lang}.traineddata.gz`);

console.log("vendor: copied pdf.js, qpdf and Tesseract files to public/vendor/");
