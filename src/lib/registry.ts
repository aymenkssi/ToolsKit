// The tool registry: one source of truth for nav, hubs, search and tool pages.
// Metadata only. Workbench code lives in src/tools/ and is loaded per page.
// Every string here is Atelino's own copy.

import type { CategoryColor } from "@/components/ui/display";

export type CategorySlug = CategoryColor;
export type InputKind = "file" | "files" | "text" | "none";
export type TextSniffer = "json" | "jwt" | "url" | "csv";

export interface Category {
  slug: CategorySlug;
  name: string;
  title: string; // hub H1
  description: string;
  seo?: { title: string; description: string };
}

export interface Tool {
  slug: string;
  name: string;
  short: string;
  category: CategorySlug;
  input: InputKind;
  accepts: string[]; // MIME or .ext, matched by sniffed type
  outputs: string[];
  sniff?: TextSniffer[];
  continueIn: { slug: string; label: string }[];
  related: string[];
  featured: boolean;
  rank: number;
  keywords: string[];
  updatedAt: string;
  about: string; // one paragraph for the info card
  steps: string[];
  specs: [string, string][];
  faq: { q: string; a: string }[];
  /** Search-engine title and description, written around what people type; the page's own copy stays as it is. */
  seo?: { title: string; description: string };
  /** A short written guide under the tool, for the most searched tools: what to know before using it. */
  guide?: { title: string; sections: { heading: string; text: string }[] };
}

export const CATEGORIES: Category[] = [
  { slug: "pdf", name: "PDF", title: "PDF tools", description: "Edit, sign, combine, shrink and convert PDFs without sending them anywhere.",
    seo: {
      title: "Free online PDF tools: edit, merge, compress, convert",
      description: "Edit, merge, split, compress, sign, protect and convert PDF files for free. No sign-up, no upload: every tool runs right in your browser.",
    },
  },
  { slug: "images", name: "Images", title: "Image tools", description: "Shrink, convert and tidy up photos and graphics on your device." },
  { slug: "data", name: "Data", title: "Data tools", description: "Clean up and convert JSON and CSV right in the browser." },
  { slug: "developer", name: "Developer", title: "Developer tools", description: "Decode, test and inspect the bits of text developers handle every day." },
  { slug: "text", name: "Text", title: "Text tools", description: "Count, clean and reshape plain text." },
  { slug: "security", name: "Security", title: "Security tools", description: "Generate secrets with your browser's own cryptography." },
  { slug: "utilities", name: "Utilities", title: "Everyday utilities", description: "Small helpers for links, codes and conversions." },
  { slug: "design", name: "Design", title: "Design tools", description: "Colour and layout helpers." },
  { slug: "files", name: "Files", title: "File tools", description: "Inspect and package files locally." },
  { slug: "business", name: "Business", title: "Business tools", description: "Documents and numbers for running a business." },
  { slug: "social", name: "Social", title: "Social tools", description: "Images and text sized for social posts." },
  { slug: "media", name: "Media", title: "Audio and video tools", description: "Edit, trim and convert audio and video files." },
];

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/bmp"];

export const PRIVACY_FAQ = {
  q: "Do my files leave my computer?",
  a: "No. This tool runs inside your browser tab. The page makes no network request with your data, and you can check that yourself in your browser's developer tools.",
};

export const TOOLS: Tool[] = [
  {
    slug: "merge-pdf",
    seo: {
      title: "Merge PDF files online free: combine PDFs into one",
      description: "Combine several PDF files into one, in the order you choose. Free, no sign-up, no file limit, no watermark, and your PDFs are never uploaded.",
    },
    guide: {
      title: "How to merge PDF files into one",
      sections: [
        {
          heading: "Combine PDFs in the order you want",
          text: "Add your PDF files, then move each one up or down the list until the order is right: the pages of the first file come first, then those of the second, and so on. Press Merge and download and you get a single PDF to download. It is the quickest way to send one attachment instead of five, or to gather a contract, its annexes and a signed page into one document.",
        },
        {
          heading: "What is kept, and what isn't",
          text: "Every page keeps its text, images and size, so the merged file looks exactly like the originals placed one after another. Bookmarks from the original files are not carried over yet. A password-protected PDF has to be unlocked first: Unlock PDF does that if you know the password.",
        },
        {
          heading: "Private by design",
          text: "Many online services upload your files to their servers to merge them. Here the merge happens in your browser, on your device: the PDFs are never sent anywhere, which matters for payslips, ID scans or medical letters. There is no sign-up, no watermark and no limit on the number of merges.",
        },
        {
          heading: "Tips",
          text: "To leave out some pages, merge first and then remove them with Delete PDF Pages, or use Organize PDF Pages to reorder pages one by one. If the merged file is too heavy for email, run it through Compress PDF.",
        },
      ],
    },
    name: "Merge PDF",
    short: "Join several PDFs into one file, in the order you choose.",
    category: "pdf",
    input: "files",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [
      { slug: "compress-pdf", label: "Compress it" },
      { slug: "split-pdf", label: "Split it" },
    ],
    related: ["compress-pdf", "split-pdf", "image-compressor"],
    featured: true,
    rank: 1,
    keywords: ["combine", "join", "append", "concatenate", "pdf"],
    updatedAt: "2026-12-10",
    about:
      "Merge PDF puts several PDF documents together into a single file. Add the files, set their order, and download one PDF. All of the work happens in your browser.",
    steps: [
      "Add two or more PDFs, or try the sample files.",
      "Move files up or down until the order is right.",
      "Press Merge and download, and save the new PDF.",
    ],
    specs: [
      ["Input", "Two or more PDF files"],
      ["Output", "One PDF, pages in the order of the list"],
      ["Size", "Up to 500 MB in total. Your device's memory is the real limit"],
      ["Not supported", "Password-protected PDFs (remove the password first)"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Will bookmarks and form fields survive?", a: "Pages, text and images are kept. Bookmarks from the original files are not carried over yet." },
      { q: "Is there a limit on the number of files?", a: "No fixed limit. Very large merges depend on how much memory your device has." },
    ],
  },
  {
    slug: "image-compressor",
    name: "Image Compressor",
    short: "Make photos smaller and compare the result before you save.",
    category: "images",
    input: "file",
    accepts: IMAGE_TYPES,
    outputs: ["image/jpeg", "image/webp", "image/png"],
    continueIn: [
      { slug: "remove-metadata", label: "Remove hidden data" },
      { slug: "image-resizer", label: "Resize it" },
    ],
    related: ["image-converter", "image-resizer", "remove-metadata"],
    featured: true,
    rank: 2,
    keywords: ["compress", "shrink", "reduce", "optimize", "smaller", "jpeg", "webp", "photo"],
    updatedAt: "2026-12-06",
    about:
      "Image Compressor re-encodes a photo at the quality and size you pick, and shows the new file size and a preview as you adjust. Nothing is uploaded: your browser does the encoding.",
    steps: [
      "Add a photo or graphic, or try the sample.",
      "Pick a format, a quality and, if you want, a maximum width.",
      "Compare the sizes, then download the smaller file.",
    ],
    specs: [
      ["Input", "JPEG, PNG, WebP, GIF (first frame), AVIF, BMP"],
      ["Output", "JPEG, WebP or PNG"],
      ["Size", "Up to 50 MB per image"],
      ["Metadata", "The new file is drawn from pixels only, so camera and location data are not copied into it"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Why is my PNG bigger after compressing?", a: "PNG is lossless, so quality has no effect on it. Pick JPEG or WebP for photos to get a much smaller file." },
      { q: "Is the original changed?", a: "No. You get a new file to download and the original stays as it was." },
    ],
  },
  {
    slug: "json-formatter",
    name: "JSON Formatter",
    short: "Tidy, check or minify JSON as you paste it.",
    category: "data",
    input: "text",
    accepts: ["application/json", ".json"],
    outputs: ["application/json"],
    sniff: ["json"],
    continueIn: [{ slug: "csv-json", label: "Turn it into CSV" }],
    related: ["csv-json", "jwt-decoder", "regex-tester"],
    featured: true,
    rank: 3,
    keywords: ["json", "pretty", "beautify", "minify", "validate", "lint", "format"],
    updatedAt: "2026-12-06",
    about:
      "JSON Formatter checks your JSON and lays it out with the indentation you choose, or squeezes it onto one line. Errors point to the line and column.",
    steps: [
      "Paste JSON, open a .json file, or start from the example.",
      "Choose how to lay it out: 2 spaces, 4 spaces, tabs, or minified.",
      "Copy the result or download it as a file.",
    ],
    specs: [
      ["Input", "JSON text or a .json file"],
      ["Output", "Formatted or minified JSON"],
      ["Size", "Comfortable up to about 20 MB"],
      ["Checks", "Syntax, with line and column of the first error"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Does it sort keys?", a: "No. Keys keep their original order so the output matches your data." },
    ],
  },
  {
    slug: "compress-pdf",
    seo: {
      title: "Compress PDF online free: make files smaller",
      description: "Reduce the size of a PDF to email or upload it: choose the level and see the new size. Free, no sign-up, no watermark, and nothing is uploaded.",
    },
    guide: {
      title: "How to reduce the size of a PDF",
      sections: [
        {
          heading: "Two ways to make a PDF smaller",
          text: "Compress PDF offers two methods. Tidy rewrites the file without the parts it doesn't need, such as unused objects and metadata, and packs the rest more tightly. It loses nothing: text stays sharp and searchable. Squeeze redraws each page as a JPEG image at 96, 120 or 150 dpi. It shrinks scanned documents and photo-heavy files the most, but the text can no longer be selected.",
        },
        {
          heading: "Which one to choose",
          text: "Start with Tidy for documents made on a computer: invoices, reports, files exported from Word. If the file came from a scanner or a phone camera, Squeeze usually saves far more. You see the new size before downloading, so you can try both and keep the smaller result that still looks good.",
        },
        {
          heading: "Why some PDFs barely shrink",
          text: "Files saved by recent apps are often compact already, and a page made only of text weighs very little. Most of a PDF's weight comes from its images; if your file has none, there is little to gain. Bookmarks, form fields and links are not kept in the compressed copy, so keep the original if you need them.",
        },
        {
          heading: "Without uploading anything",
          text: "Email services and online forms often cap attachments at a few megabytes. Compress PDF works in your browser, so you can shrink confidential documents without sending them to a server. It is free, with no sign-up and no watermark.",
        },
      ],
    },
    name: "Compress PDF",
    short: "Make a PDF smaller for email or upload limits.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [{ slug: "split-pdf", label: "Split it" }],
    related: ["merge-pdf", "split-pdf"],
    featured: true,
    rank: 4,
    keywords: ["compress", "shrink", "reduce", "smaller", "size", "email", "pdf", "optimize"],
    updatedAt: "2026-12-10",
    about:
      "Compress PDF has two ways to save space. Tidy rewrites the file without the parts it doesn't need and keeps text sharp. Squeeze redraws each page as an image, which shrinks scanned documents the most. You see the new size before you download.",
    steps: [
      "Add a PDF, or try the sample.",
      "Pick Tidy for documents made on a computer, or Squeeze for scans and photos.",
      "Press Compress, check the new size, and download.",
    ],
    specs: [
      ["Input", "One PDF, up to 200 MB"],
      ["Tidy", "Lossless. Removes unused objects and metadata, packs the rest more tightly"],
      ["Squeeze", "Pages become JPEG images at 96, 120 or 150 dpi. Text stops being selectable"],
      ["Not kept", "Bookmarks, form fields and links"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Why did my file barely shrink?", a: "PDFs made by modern apps are often compact already. Tidy can only remove what is unused. Squeeze helps most when pages are scans or large photos." },
      { q: "Can I still search the text afterwards?", a: "With Tidy, yes. With Squeeze, no: each page is a picture of itself." },
    ],
  },
  {
    slug: "split-pdf",
    seo: {
      title: "Split PDF online free: extract or separate pages",
      description: "Cut a PDF into several files or pull out the pages you need, by range or one file per page. Free, no sign-up, and the PDF never leaves your device.",
    },
    guide: {
      title: "How to split a PDF into several files",
      sections: [
        {
          heading: "Three ways to split",
          text: "Type page ranges such as 1-3, 5, 8- to get one file per range; a range like 8- runs to the end of the document. Cut every few pages to divide a long PDF into equal parts. Or save every page as its own file. One file downloads as a PDF; several come back together in a zip.",
        },
        {
          heading: "Extract only the pages you need",
          text: "To pull a single page or chapter out of a long report, enter just that range. Ranges may overlap, so one page can go into two files. To gather scattered pages, such as 2 and 4, into one file, split them out and put them back together with Merge PDF.",
        },
        {
          heading: "Good to know",
          text: "The original PDF is not changed: you get new files. A password-protected PDF has to be unlocked first with Unlock PDF. Files up to 200 MB work on most computers.",
        },
        {
          heading: "Free and private",
          text: "The split happens in your browser, so your document is never sent to a server. There is no sign-up, no watermark and no daily limit.",
        },
      ],
    },
    name: "Split PDF",
    short: "Pull out pages or cut a PDF into several files.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf", "application/zip"],
    continueIn: [{ slug: "compress-pdf", label: "Compress it" }],
    related: ["merge-pdf", "compress-pdf"],
    featured: false,
    rank: 5,
    keywords: ["split", "extract", "separate", "pages", "cut", "divide", "pdf"],
    updatedAt: "2026-12-10",
    about:
      "Split PDF makes new PDFs from parts of one. Type the pages you want, cut every few pages, or save every page on its own. Several files come back together in one zip.",
    steps: [
      "Add a PDF, or try the 6-page sample.",
      "Choose page ranges, a fixed size, or one file per page.",
      "Press Split and download a PDF, or a zip of several.",
    ],
    specs: [
      ["Input", "One PDF, up to 200 MB"],
      ["Ranges", "Like 1-3, 5, 8- (to the end). Each range is its own file"],
      ["Output", "One PDF, or a .zip when there are several"],
      ["Not supported", "Password-protected PDFs"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Can a page go into two files?", a: "Yes. Ranges may overlap, for example 1-3, 3-5." },
      { q: "How do I get pages 2 and 4 in a single file?", a: "Split out each one, then put them together with Merge PDF." },
    ],
  },
  {
    slug: "image-converter",
    name: "Image Converter",
    short: "Change an image to PNG, JPEG, WebP or AVIF.",
    category: "images",
    input: "file",
    accepts: IMAGE_TYPES,
    outputs: ["image/png", "image/jpeg", "image/webp", "image/avif"],
    continueIn: [
      { slug: "image-compressor", label: "Compress it" },
      { slug: "remove-metadata", label: "Remove hidden data" },
    ],
    related: ["image-resizer", "image-compressor", "remove-metadata"],
    featured: true,
    rank: 6,
    keywords: ["convert", "png", "jpg", "jpeg", "webp", "avif", "gif", "bmp", "heic", "format", "change", "to"],
    updatedAt: "2026-12-06",
    about:
      "Image Converter opens most common image formats and saves them as another. It offers only the formats your browser can write, so what you download always works.",
    steps: ["Add an image, or try the sample.", "Pick the format you need and, for JPEG, WebP or AVIF, a quality.", "Compare the two previews and download."],
    specs: [
      ["Input", "JPEG, PNG, WebP, GIF, AVIF, BMP, up to 50 MB"],
      ["Output", "PNG, JPEG, WebP, and AVIF where your browser supports it"],
      ["Transparency", "Kept in PNG, WebP and AVIF. Turned white in JPEG"],
      ["Animation", "GIFs are converted from their first frame"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Can I convert iPhone HEIC photos?", a: "Only if your browser can open HEIC, which today is mostly Safari. Elsewhere, set your phone to share photos as JPEG." },
      { q: "Which format should I pick?", a: "JPEG for photos that must open anywhere, PNG for screenshots and graphics with sharp edges, WebP or AVIF for the smallest files on the web." },
    ],
  },
  {
    slug: "image-resizer",
    name: "Image Resizer",
    short: "Set an image's width and height in pixels or by percentage.",
    category: "images",
    input: "file",
    accepts: IMAGE_TYPES,
    outputs: ["image/png", "image/jpeg", "image/webp"],
    continueIn: [
      { slug: "image-compressor", label: "Compress it" },
      { slug: "image-converter", label: "Convert it" },
    ],
    related: ["image-compressor", "image-converter"],
    featured: false,
    rank: 7,
    keywords: ["resize", "scale", "dimensions", "width", "height", "pixels", "smaller", "bigger", "shrink"],
    updatedAt: "2026-12-06",
    about:
      "Image Resizer changes an image's dimensions. Type an exact size with the proportions locked or free, or scale by a percentage, and download it in the same format.",
    steps: ["Add an image, or try the sample.", "Type a width or height, or pick a percentage.", "Check the preview and download."],
    specs: [
      ["Input", "JPEG, PNG, WebP, GIF, AVIF, BMP, up to 50 MB"],
      ["Output", "Same format as the original where the browser can write it, otherwise PNG"],
      ["Largest size", "16,384 pixels on a side"],
    ],
    faq: [PRIVACY_FAQ, { q: "Will making it bigger make it sharper?", a: "No. Enlarging spreads the same pixels further, so the result looks softer. Shrinking keeps it crisp." }],
  },
  {
    slug: "remove-metadata",
    name: "Remove Metadata",
    short: "Strip location, camera and other hidden data from photos.",
    category: "images",
    input: "file",
    accepts: IMAGE_TYPES,
    outputs: IMAGE_TYPES,
    continueIn: [{ slug: "image-compressor", label: "Compress it" }],
    related: ["image-compressor", "image-converter"],
    featured: false,
    rank: 8,
    keywords: ["exif", "metadata", "gps", "location", "privacy", "strip", "remove", "clean", "hidden", "data"],
    updatedAt: "2026-12-06",
    about:
      "Photos often carry hidden data: where they were taken, the camera, the date, the editing app. Remove Metadata shows what your photo holds and gives you a copy without it. For JPEG, PNG and WebP the picture itself isn't re-encoded, so quality is unchanged.",
    steps: ["Add a photo.", "See what hidden data it carried.", "Download the clean copy."],
    specs: [
      ["Input", "JPEG, PNG, WebP, GIF, AVIF, BMP, up to 50 MB"],
      ["Removed", "EXIF (including GPS), XMP, IPTC, comments and text notes"],
      ["Kept", "The colour profile, so colours don't shift"],
      ["Rotated photos", "Redrawn upright, because their rotation lives in the data being removed"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Do social networks remove this anyway?", a: "Many do, but not all, and not when you send the file by email, chat or cloud link. Cleaning it yourself is the only way to be sure." },
    ],
  },
  {
    slug: "csv-json",
    name: "CSV to JSON",
    short: "Convert CSV to JSON and back, quotes and all.",
    category: "data",
    input: "text",
    accepts: ["text/csv", ".csv", ".tsv"],
    outputs: ["application/json", "text/csv"],
    sniff: ["csv"],
    continueIn: [{ slug: "json-formatter", label: "Format the JSON" }],
    related: ["json-formatter"],
    featured: false,
    rank: 9,
    keywords: ["csv", "json", "convert", "spreadsheet", "excel", "table", "tsv", "comma"],
    updatedAt: "2026-12-06",
    about:
      "CSV to JSON turns rows into a list of objects, using the first row as keys, and turns a JSON array back into a spreadsheet-ready CSV. It handles quoted fields, commas inside values and line breaks.",
    steps: ["Paste CSV or JSON, or open a file.", "Choose the direction and, if needed, the separator.", "Copy or download the result."],
    specs: [
      ["Input", "CSV with commas, semicolons, tabs or pipes; or a JSON array"],
      ["Numbers", "Converted only when they read back the same, so 007 and long IDs stay text"],
      ["Nested JSON", "Written into a single CSV cell as JSON"],
    ],
    faq: [PRIVACY_FAQ, { q: "My spreadsheet uses semicolons. Will it work?", a: "Yes. The separator is detected from the first lines, and you can set it by hand." }],
  },
  {
    slug: "jwt-decoder",
    name: "JWT Decoder",
    short: "Read a JSON Web Token's header, claims and expiry.",
    category: "developer",
    input: "text",
    accepts: [],
    outputs: ["application/json"],
    sniff: ["jwt"],
    continueIn: [{ slug: "json-formatter", label: "Open the payload as JSON" }],
    related: ["json-formatter", "regex-tester"],
    featured: false,
    rank: 10,
    keywords: ["jwt", "token", "decode", "bearer", "auth", "claims", "oauth", "openid"],
    updatedAt: "2026-12-06",
    about:
      "JWT Decoder splits a token into its header and payload, shows standard claims in plain words, and tells you if it has expired. Tokens are credentials, so it's worth decoding them somewhere that doesn't send them anywhere.",
    steps: ["Paste a token.", "Read the header, payload and claim dates.", "Copy either part as JSON."],
    specs: [
      ["Input", "A signed JWT (JWS), with or without “Bearer ”"],
      ["Shows", "Algorithm, claims, issue and expiry times in your time zone"],
      ["Not done", "Signature checking, which needs the key"],
    ],
    faq: [PRIVACY_FAQ, { q: "Why isn't the signature checked?", a: "Checking needs the secret or the public key. Secrets should never be pasted into a web page, so the tool doesn't ask for one." }],
  },
  {
    slug: "regex-tester",
    name: "Regex Tester",
    short: "Try a regular expression and see every match live.",
    category: "developer",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["json-formatter", "jwt-decoder"],
    featured: false,
    rank: 11,
    keywords: ["regex", "regexp", "regular", "expression", "pattern", "match", "test", "grep"],
    updatedAt: "2026-12-06",
    about:
      "Regex Tester runs a JavaScript regular expression on your text, highlights each match and lists its groups. A pattern that runs too long is stopped instead of freezing the page.",
    steps: ["Type a pattern.", "Pick options such as ignore case or multiline.", "Paste test text and read the matches."],
    specs: [
      ["Flavour", "JavaScript (ECMAScript), as in browsers and Node.js"],
      ["Options", "g, i, m, s, u"],
      ["Limits", "First 1,000 matches; stops after 1.5 seconds"],
    ],
    faq: [PRIVACY_FAQ, { q: "Will my pattern work in Python or PHP?", a: "Mostly. Simple patterns are the same everywhere, but lookbehind, named groups and Unicode classes differ between languages." }],
  },
  {
    slug: "word-counter",
    name: "Word Counter",
    short: "Count words, characters, sentences and reading time.",
    category: "text",
    input: "text",
    accepts: [".txt", ".md"],
    outputs: [],
    continueIn: [],
    related: ["regex-tester"],
    featured: false,
    rank: 12,
    keywords: ["word", "count", "counter", "characters", "letters", "length", "essay", "reading", "time"],
    updatedAt: "2026-12-06",
    about:
      "Word Counter counts as you type: words, characters with and without spaces, sentences, paragraphs and lines, plus how long the text takes to read and to say. It counts words correctly in languages that don't use spaces.",
    steps: ["Type or paste your text.", "Read the counts above the box.", "Check the most used words to spot repetition."],
    specs: [
      ["Characters", "Counted as you see them, so an emoji is one"],
      ["Reading time", "About 230 words a minute"],
      ["Speaking time", "About 140 words a minute"],
    ],
    faq: [PRIVACY_FAQ, { q: "Why does my word processor give a different number?", a: "Apps disagree on hyphens, numbers and web addresses. Differences of a few words are normal." }],
  },
  {
    slug: "password-generator",
    name: "Password Generator",
    short: "Make strong random passwords with your browser's own cryptography.",
    category: "security",
    input: "none",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["qr-code"],
    featured: false,
    rank: 13,
    keywords: ["password", "generator", "random", "secure", "strong", "secret", "passphrase"],
    updatedAt: "2026-12-06",
    about:
      "Password Generator makes random passwords with the cryptographic generator built into your browser. Choose the length and the kinds of characters, and see roughly how hard it would be to guess.",
    steps: ["Set the length.", "Choose which characters to use.", "Copy the password into your password manager."],
    specs: [
      ["Randomness", "crypto.getRandomValues, with no bias between characters"],
      ["Length", "6 to 128 characters"],
      ["Guarantee", "At least one character from each kind you pick"],
    ],
    faq: [PRIVACY_FAQ, { q: "How long should a password be?", a: "For an account, 16 characters or more from all four kinds is plenty. Use a password manager so you never have to remember it." }],
  },
  {
    slug: "qr-code",
    name: "QR Code Maker",
    short: "Turn a link or text into a QR code to print or share.",
    category: "utilities",
    input: "text",
    accepts: [],
    outputs: ["image/png", "image/svg+xml"],
    sniff: ["url"],
    continueIn: [],
    related: ["password-generator"],
    featured: true,
    rank: 14,
    keywords: ["qr", "code", "barcode", "link", "url", "scan", "generator", "menu"],
    updatedAt: "2026-12-06",
    about:
      "QR Code Maker turns a link or any text into a code phones can scan. Pick the colours and how much damage it should survive, and download a PNG or an SVG that scales to any size.",
    steps: ["Type a link or text.", "Choose colours and error correction.", "Download a PNG or SVG, and test it with your phone."],
    specs: [
      ["Content", "Links, text, Wi-Fi strings: up to about 2,900 bytes"],
      ["Output", "PNG (256 to 2048 px) or SVG"],
      ["Tracking", "None. The code holds your text directly and never expires"],
    ],
    faq: [PRIVACY_FAQ, { q: "Will the code stop working one day?", a: "No. Some sites make codes that point to their own short link, which they can switch off. These codes contain your text itself." }],
  },

  {
    slug: "base64",
    name: "Base64 Encoder and Decoder",
    short: "Turn text into Base64 and back, including URL-safe Base64.",
    category: "developer",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [{ slug: "json-formatter", label: "Open the decoded text as JSON" }],
    related: ["url-encoder", "hash-generator", "jwt-decoder"],
    featured: false,
    rank: 15,
    keywords: ["base64", "encode", "decode", "b64", "atob", "btoa", "data uri", "binary"],
    updatedAt: "2026-12-06",
    about:
      "Base64 writes any text using only letters, digits and a few signs, so it survives email, URLs and config files. This tool encodes and decodes UTF-8 text, so accents and emoji come back intact, and reads the URL-safe variant too.",
    steps: ["Choose Encode or Decode.", "Type or paste your text.", "Copy the result, or swap it back to check."],
    specs: [
      ["Text encoding", "UTF-8, so accents and emoji round-trip"],
      ["Variants read", "Standard and URL-safe, with or without = padding"],
      ["Also accepted", "Line breaks and a data: prefix"],
    ],
    faq: [PRIVACY_FAQ, { q: "Is Base64 a way to hide or protect data?", a: "No. Anyone can decode it in a second. It only changes how data is written, so never use it to protect a password or a secret." }],
  },
  {
    slug: "url-encoder",
    name: "URL Encoder and Decoder",
    short: "Encode text for a web address, or make an encoded link readable.",
    category: "developer",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [{ slug: "qr-code", label: "Make a QR code from it" }],
    related: ["base64", "qr-code", "html-entities"],
    featured: false,
    rank: 16,
    keywords: ["url", "encode", "decode", "percent", "escape", "query", "parameter", "uri", "link"],
    updatedAt: "2026-12-06",
    about:
      "Web addresses can't contain spaces, accents or some signs, so they are written as codes like %20. This tool encodes text for a link and decodes an encoded link back into words, then lists the address's parts and query parameters.",
    steps: ["Choose Encode or Decode.", "Paste the text or the address.", "Copy the result, and read the parameters below."],
    specs: [
      ["Encodes", "A single value (everything special) or a whole address (keeps : / ? & =)"],
      ["Forms", "Optional + for spaces, as in web forms"],
      ["Shows", "Protocol, host, path, fragment and every query parameter"],
    ],
    faq: [PRIVACY_FAQ, { q: "Which option should I pick to encode?", a: "To put a value inside a link, such as a search term after ?q=, encode it as a value. To fix spaces or accents in a full address, encode it as a whole address." }],
  },
  {
    slug: "uuid-generator",
    name: "UUID Generator",
    short: "Make random v4 or time-sorted v7 UUIDs, one or a thousand at once.",
    category: "developer",
    input: "none",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["password-generator", "hash-generator"],
    featured: false,
    rank: 17,
    keywords: ["uuid", "guid", "id", "identifier", "random", "v4", "v7", "unique", "generator"],
    updatedAt: "2026-12-06",
    about:
      "UUIDs are 128-bit identifiers you can make anywhere without asking a server for the next number. Version 4 is fully random; version 7 starts with the time, so new IDs sort after old ones, which keeps database indexes fast.",
    steps: ["Choose v4 or v7.", "Set how many you need and the format.", "Copy them or download a text file."],
    specs: [
      ["Versions", "4 (random) and 7 (time, then random), as in RFC 9562"],
      ["Randomness", "crypto.getRandomValues"],
      ["Batch", "1 to 1,000 at a time"],
    ],
    faq: [PRIVACY_FAQ, { q: "Can two UUIDs ever be the same?", a: "In theory yes, in practice no: you would need to make billions every second for many years before a repeat became likely." }],
  },
  {
    slug: "hash-generator",
    name: "Hash Generator",
    short: "Get the MD5, SHA-1 and SHA-256 of text or a file, and check a download.",
    category: "security",
    input: "file",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["password-generator", "base64", "uuid-generator"],
    featured: false,
    rank: 18,
    keywords: ["hash", "checksum", "md5", "sha1", "sha256", "sha512", "digest", "verify", "integrity", "fingerprint"],
    updatedAt: "2026-12-06",
    about:
      "A hash is a short fingerprint of some data: change one byte and it changes completely. Use it to check that a download is the file its publisher meant, by comparing it with the checksum they publish.",
    steps: ["Type text or choose a file.", "Read its MD5, SHA-1, SHA-256, SHA-384 and SHA-512.", "Paste a published checksum to see if it matches."],
    specs: [
      ["Algorithms", "MD5, SHA-1, SHA-256, SHA-384, SHA-512"],
      ["Files", "Up to 1 GB, read on your device"],
      ["Text", "Hashed as UTF-8, exactly as typed"],
    ],
    faq: [PRIVACY_FAQ, { q: "Can I use MD5 or SHA-1 to store passwords?", a: "No. Both are broken for security, and even SHA-256 is too fast for passwords. Use them to check files; store passwords with a slow algorithm such as Argon2 or bcrypt." }],
  },
  {
    slug: "timestamp-converter",
    name: "Unix Timestamp Converter",
    short: "Turn a Unix time into a readable date, or a date into a Unix time.",
    category: "developer",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["uuid-generator", "jwt-decoder"],
    featured: false,
    rank: 19,
    keywords: ["timestamp", "unix", "epoch", "time", "date", "convert", "iso", "8601", "utc", "milliseconds"],
    updatedAt: "2026-12-06",
    about:
      "Logs, databases and APIs often store time as a count of seconds since 1 January 1970. Paste one and read it as a date in your time zone, in UTC and in ISO 8601, or type a date to get its Unix time.",
    steps: ["Paste a Unix time or type a date, or press Now.", "Read it in every format.", "Copy the one you need."],
    specs: [
      ["Reads", "Seconds, milliseconds and microseconds, guessed from the size"],
      ["Shows", "ISO 8601, your time zone, another zone, HTTP date, time from now"],
      ["Range", "Any date JavaScript can hold, about 270,000 years either way"],
    ],
    faq: [PRIVACY_FAQ, { q: "How does it know seconds from milliseconds?", a: "By size. Today's time is about 1.8 billion in seconds and 1.8 trillion in milliseconds, so a 13-digit number is read as milliseconds. The line under the box says which reading it used." }],
  },
  {
    slug: "json-yaml",
    name: "JSON to YAML Converter",
    short: "Convert JSON to YAML and YAML to JSON, with errors shown by line.",
    category: "data",
    input: "text",
    accepts: [".yaml", ".yml"],
    outputs: ["text/yaml", "application/json"],
    continueIn: [{ slug: "json-formatter", label: "Check it in JSON Formatter" }],
    related: ["json-formatter", "csv-json"],
    featured: false,
    rank: 20,
    keywords: ["yaml", "yml", "json", "convert", "config", "docker", "compose", "kubernetes", "ci"],
    updatedAt: "2026-12-06",
    about:
      "YAML is the format of most config files (Docker Compose, Kubernetes, CI pipelines); JSON is what programs and APIs exchange. Convert one into the other and see exactly which line is wrong when the input isn't valid.",
    steps: ["Choose the direction.", "Paste JSON or YAML, or open a file.", "Copy or download the result."],
    specs: [
      ["YAML", "Version 1.2, with anchors and multiple types"],
      ["Errors", "Line and column of the first problem"],
      ["Comments", "YAML comments are dropped, since JSON has none"],
    ],
    faq: [PRIVACY_FAQ, { q: "Why did my YAML comments disappear?", a: "JSON has no comments, so they can't be carried over. Keep your original YAML file if you need them." }],
  },
  {
    slug: "html-entities",
    name: "HTML Entity Encoder",
    short: "Escape text for HTML, or turn &amp; and &eacute; back into characters.",
    category: "developer",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["url-encoder", "base64"],
    featured: false,
    rank: 21,
    keywords: ["html", "entity", "entities", "escape", "unescape", "encode", "decode", "amp", "xss"],
    updatedAt: "2026-12-06",
    about:
      "To show text such as <b> or a lone & on a web page, it has to be written as an entity. This tool escapes text so it shows as-is, and decodes entities back into characters while leaving real tags alone.",
    steps: ["Choose Encode or Decode.", "Paste your text or HTML.", "Copy the result."],
    specs: [
      ["Encodes", "& < > \" and ', plus accents and emoji if you ask"],
      ["Decodes", "Named entities (&eacute;), decimal (&#233;) and hex (&#xE9;)"],
      ["Safety", "Decoding never runs scripts or creates tags"],
    ],
    faq: [PRIVACY_FAQ, { q: "Is escaping enough to stop XSS?", a: "Escaping text placed between tags is the main defence, but text inside attributes, scripts or URLs needs other rules. Use your framework's built-in escaping where you can." }],
  },
  {
    slug: "number-base-converter",
    name: "Number Base Converter",
    short: "Convert numbers between binary, octal, decimal, hexadecimal and any base.",
    category: "developer",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["color-converter", "hash-generator"],
    featured: false,
    rank: 22,
    keywords: ["binary", "hex", "hexadecimal", "octal", "decimal", "base", "convert", "radix", "bits"],
    updatedAt: "2026-12-06",
    about:
      "Type a whole number written in one base and read it in binary, octal, decimal, hexadecimal and one more base of your choice. Numbers of any length are converted exactly, without rounding.",
    steps: ["Type a number.", "Say which base it is written in.", "Read and copy it in the other bases."],
    specs: [
      ["Bases", "2 to 36"],
      ["Size", "Any length, exact (big integers)"],
      ["Input", "Prefixes 0x, 0b, 0o, a minus sign and _ separators"],
    ],
    faq: [PRIVACY_FAQ, { q: "Does it handle decimals like 3.14?", a: "No, whole numbers only. Fractions often have no exact form in other bases, so they would be rounded." }],
  },
  {
    slug: "case-converter",
    name: "Case Converter",
    short: "Switch text to UPPERCASE, Title Case, camelCase, snake_case and more.",
    category: "text",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [{ slug: "slug-generator", label: "Make a URL slug" }],
    related: ["slug-generator", "word-counter", "line-tools"],
    featured: false,
    rank: 23,
    keywords: ["case", "uppercase", "lowercase", "title", "sentence", "camel", "snake", "kebab", "pascal", "capitalize"],
    updatedAt: "2026-12-06",
    about:
      "Type once and see your text in ten styles at the same time, from UPPERCASE and Sentence case to the naming styles programmers use. Each line is converted on its own, so a list stays a list.",
    steps: ["Type or paste text.", "Find the style you need.", "Copy it with its button."],
    specs: [
      ["Styles", "UPPER, lower, Title, Sentence, camel, Pascal, snake, kebab, CONSTANT, dot"],
      ["Words", "Split on spaces, punctuation and inside camelCase"],
      ["Languages", "Accented letters are kept and changed correctly"],
    ],
    faq: [PRIVACY_FAQ, { q: "Does Title Case follow English style rules?", a: "It capitalises every word. Style guides that keep short words like “of” or “de” in lowercase differ between languages, so check those by hand." }],
  },
  {
    slug: "slug-generator",
    name: "Slug Generator",
    short: "Turn titles into clean URL slugs, without accents or punctuation.",
    category: "text",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["case-converter", "url-encoder"],
    featured: false,
    rank: 24,
    keywords: ["slug", "url", "permalink", "seo", "title", "accents", "friendly", "wordpress"],
    updatedAt: "2026-12-06",
    about:
      "A slug is the readable end of a web address, like /creme-brulee-recipe. This tool removes accents, punctuation and spaces, and can shorten long titles at a word boundary. Paste a list to get one slug per line.",
    steps: ["Paste one title per line.", "Choose the separator and maximum length.", "Copy or download the slugs."],
    specs: [
      ["Characters kept", "a to z, 0 to 9 and the separator"],
      ["Accents", "é becomes e, ß becomes ss, œ becomes oe"],
      ["Length", "Cut at a word boundary when you set a maximum"],
    ],
    faq: [PRIVACY_FAQ, { q: "Hyphens or underscores?", a: "Hyphens. Search engines read a hyphen as a space between words, but may read an underscore as part of one long word." }],
  },
  {
    slug: "line-tools",
    name: "Sort and Remove Duplicate Lines",
    short: "Sort a list, remove duplicate or empty lines, trim and shuffle.",
    category: "text",
    input: "text",
    accepts: [".log"],
    outputs: [],
    continueIn: [],
    related: ["text-diff", "word-counter", "case-converter"],
    featured: false,
    rank: 25,
    keywords: ["lines", "sort", "duplicate", "dedupe", "unique", "remove", "empty", "shuffle", "list", "alphabetical"],
    updatedAt: "2026-12-06",
    about:
      "Clean up a list of emails, names or log lines: remove duplicates (keeping the first), drop empty lines, trim spaces, and sort alphabetically, naturally (item 2 before item 10), by length, or at random.",
    steps: ["Paste your list, one item per line.", "Tick what to clean and choose an order.", "Copy or download the result."],
    specs: [
      ["Duplicates", "The first one is kept; optionally ignoring case"],
      ["Sorting", "A to Z by your language's rules, natural, length, reverse, shuffle"],
      ["Size", "Hundreds of thousands of lines"],
    ],
    faq: [PRIVACY_FAQ, { q: "Is the shuffle random enough for a prize draw?", a: "It is fine for everyday use, but it isn't audited. For a draw with legal weight, use an official process." }],
  },
  {
    slug: "text-diff",
    name: "Text Compare",
    short: "Compare two texts and see which lines were added or removed.",
    category: "text",
    input: "files",
    accepts: [".txt", ".md"],
    outputs: [],
    continueIn: [],
    related: ["line-tools", "json-formatter", "word-counter"],
    featured: false,
    rank: 26,
    keywords: ["diff", "compare", "difference", "changes", "text", "versions", "merge", "check"],
    updatedAt: "2026-12-06",
    about:
      "Paste two versions of a text, a contract or some code, and see every added and removed line, numbered on both sides. It uses the same method as git, so it finds the smallest set of changes.",
    steps: ["Paste the original on the left.", "Paste the changed version on the right.", "Read the highlighted lines, or show only the changes."],
    specs: [
      ["Method", "Myers' line diff, as in git"],
      ["Options", "Ignore spaces; show only changes with two lines of context"],
      ["Output", "Unified diff text for the next tool"],
    ],
    faq: [PRIVACY_FAQ, { q: "Can it compare Word or PDF files?", a: "Not yet: it compares plain text. Copy the text out of the document and paste it here." }],
  },
  {
    slug: "lorem-ipsum",
    name: "Lorem Ipsum Generator",
    short: "Make placeholder text by paragraphs, sentences or words.",
    category: "text",
    input: "none",
    accepts: [],
    outputs: [],
    continueIn: [{ slug: "word-counter", label: "Count its words" }],
    related: ["word-counter", "case-converter"],
    featured: false,
    rank: 27,
    keywords: ["lorem", "ipsum", "placeholder", "dummy", "filler", "text", "latin", "mockup"],
    updatedAt: "2026-12-06",
    about:
      "Fill a layout with neutral text before the real copy is ready. Choose how many paragraphs, sentences or words, start with the classic “Lorem ipsum dolor sit amet” or not, and wrap paragraphs in HTML tags.",
    steps: ["Choose the amount and the unit.", "Press Make new text for another version.", "Copy it into your design."],
    specs: [
      ["Source", "Scrambled Latin from Cicero, the typesetters' classic"],
      ["Amounts", "Up to 50 paragraphs, 200 sentences or 2,000 words"],
      ["HTML", "Optional <p> tags around paragraphs"],
    ],
    faq: [PRIVACY_FAQ, { q: "Does lorem ipsum mean anything?", a: "It comes from a text by Cicero on ethics, but the words were cut and mixed long ago, so it no longer reads as Latin. That is the point: readers look at the layout, not the words." }],
  },
  {
    slug: "color-converter",
    seo: {
      title: "HEX to RGB, HSL and OKLCH colour converter, free",
      description: "Convert a colour between HEX, RGB, HSL and OKLCH codes and check the contrast of two colours for readable text. Free, instant, in your browser.",
    },
    name: "Colour Converter",
    short: "Convert colours between HEX, RGB, HSL and OKLCH, and check contrast.",
    category: "design",
    input: "text",
    accepts: [],
    outputs: [],
    continueIn: [],
    related: ["number-base-converter", "qr-code"],
    featured: false,
    rank: 28,
    keywords: ["color", "colour", "hex", "rgb", "hsl", "oklch", "convert", "picker", "contrast", "wcag", "css"],
    updatedAt: "2026-12-06",
    about:
      "Type or pick a colour and get it in the four formats CSS understands, ready to paste. The contrast check tells you if text in that colour is readable on white or black, by the WCAG accessibility rules.",
    steps: ["Type a colour or use the picker.", "Copy the format you need.", "Check its contrast on white and on black."],
    specs: [
      ["Reads", "HEX (3, 4, 6 or 8 digits), rgb(), hsl() and common names"],
      ["Writes", "HEX, rgb(), hsl() and oklch()"],
      ["Contrast", "WCAG 2 ratio with AA and AAA results"],
    ],
    faq: [PRIVACY_FAQ, { q: "What is OKLCH, and why use it?", a: "It is a newer way to write colours where equal steps look equally different to the eye. That makes it easier to build palettes with even lightness. All current browsers support it." }],
  },
  {
    slug: "edit-pdf",
    seo: {
      title: "Edit PDF online free: change text, add images, sign",
      description: "Edit a PDF for free: change its existing text, add text, images, highlights and your signature. No sign-up, no watermark, and the file stays on your device.",
    },
    guide: {
      title: "How to edit a PDF online",
      sections: [
        {
          heading: "Change the text that is already there",
          text: "Click a line of the PDF's own text and type. The editor covers the old line and writes your text in its place, with the same size, colour, bold and italic, fitted to the width the line had. The new text uses a standard font (sans serif, serif or monospace), so it can look slightly different from the original typeface. The old words are hidden, not removed: someone who copies text from the file could still find them, so don't rely on this for secrets.",
        },
        {
          heading: "Add text, images and your signature",
          text: "Type new text anywhere on a page, draw by hand, highlight lines, cover parts with white-out, draw boxes, insert a picture, today's date or your signature. Everything you add can be moved, resized and deleted, and every step can be undone with Ctrl+Z.",
        },
        {
          heading: "Which characters work",
          text: "Every letter used in French, English and other Western European languages. Emoji and other alphabets aren't in the PDF's built-in fonts yet and are written as a question mark; the editor tells you when that happens.",
        },
        {
          heading: "Free, with nothing uploaded",
          text: "Online PDF editors usually upload your document to their servers. This one works in your browser, so contracts, payslips and forms stay on your device. There is no sign-up and no watermark. A password-protected PDF has to be unlocked first.",
        },
      ],
    },
    name: "PDF Editor",
    short: "Add text, drawings, highlights, images and signatures to a PDF.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [
      { slug: "compress-pdf", label: "Compress it" },
      { slug: "add-page-numbers", label: "Number its pages" },
    ],
    related: ["sign-pdf", "organize-pdf", "watermark-pdf"],
    featured: true,
    rank: 29,
    keywords: ["edit", "editor", "write", "fill", "annotate", "text", "draw", "highlight", "white-out", "image", "signature", "pdf"],
    updatedAt: "2026-12-10",
    about:
      "Change the PDF's own text by clicking a line and typing, or write on it as if it were paper: type text anywhere, draw by hand, highlight lines, cover parts with white-out, add boxes, pictures, today's date or your signature. Move and resize what you add, undo any step, then download the new PDF. Nothing is uploaded.",
    steps: [
      "Open a PDF, or try the sample.",
      "Pick a tool and click on a page; drag what you add to place it.",
      "Press Save and download.",
    ],
    specs: [
      ["Tools", "Text, freehand drawing, highlighter, white-out, box, image, signature, date"],
      ["The PDF's own text", "Click a line to retype it; the old line is covered, and the new one keeps its size, colour and style"],
      ["Text", "Three fonts, 8 to 64 pt, bold, italic, any colour"],
      ["Undo", "Every step, with Ctrl+Z and Ctrl+Y"],
      ["Not supported", "Password-protected PDFs (remove the password first)"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Can I change the text that is already in the PDF?", a: "Yes. Click a line of text and type: the old line is covered and your text takes its place, in a standard font with the same size, colour, bold and italic. The old words are only hidden, so anyone who copies text from the file can still read them." },
      { q: "Which characters can I type?", a: "Every letter used in French, English and other Western European languages. Emoji and other alphabets aren't in the PDF's built-in fonts yet, and are written as a question mark." },
    ],
  },
  {
    slug: "sign-pdf",
    seo: {
      title: "Sign PDF online free: add your signature in seconds",
      description: "Sign a PDF in seconds: draw your signature, type it or import a photo, then place it and add the date. Free, no account, and the document stays private.",
    },
    guide: {
      title: "How to sign a PDF online",
      sections: [
        {
          heading: "Draw, type or import your signature",
          text: "Open the PDF, press Signature and choose how to create it: draw it with your mouse, finger or stylus, type your name in one of three handwriting styles, or import a photo of your signature on paper. Drag it onto the page, resize it, and add today's date, your initials or a short note if the document asks for them. Then press Save and download.",
        },
        {
          heading: "Is it legally valid?",
          text: "A drawn or typed signature is a simple electronic signature. It is accepted for many everyday documents, such as quotes, delivery slips, leases or school forms. Some contracts require a certified (advanced or qualified) signature, which this tool does not create. If in doubt, ask the person who sent you the document.",
        },
        {
          heading: "Your signature isn't kept",
          text: "The signature exists only in your browser tab while you work and is gone when you close it. The PDF is never uploaded, so nobody else gets a copy of your document or of your signature. There is no account to create and no watermark.",
        },
        {
          heading: "Before you send it",
          text: "Check every page where a signature or initials are expected. To fill in other parts of a form, add text with the PDF Editor; if the signed file is too heavy to email, run it through Compress PDF.",
        },
      ],
    },
    name: "Sign PDF",
    short: "Draw, type or import your signature and place it on a PDF.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [{ slug: "compress-pdf", label: "Compress it" }],
    related: ["edit-pdf", "merge-pdf", "jpg-to-pdf"],
    featured: true,
    rank: 30,
    keywords: ["sign", "signature", "e-sign", "esign", "initials", "contract", "fill", "date", "pdf"],
    updatedAt: "2026-12-10",
    about:
      "Sign a contract or a form without printing it. Draw your signature with a mouse or finger, type your name in a handwritten style, or import a photo of it with the paper made see-through. Drag it into place, add the date, and download the signed PDF.",
    steps: [
      "Open the PDF to sign.",
      "Press Signature, then draw, type or import yours.",
      "Drag it into place, resize it, and press Save and download.",
    ],
    specs: [
      ["Signature", "Drawn, typed in three styles, or imported from a photo"],
      ["Also", "Today's date, text, initials and boxes"],
      ["Storage", "Your signature stays in this tab and is never saved anywhere"],
      ["Type of signature", "A picture of your signature, not a certificate-based digital signature"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Is this signature legally valid?", a: "A drawn or typed signature is a simple electronic signature. It is accepted for many everyday documents, but some contracts require a certified (advanced or qualified) signature. If in doubt, ask the person who sent you the document." },
      { q: "Do you keep my signature?", a: "No. It only exists in this browser tab while you work, and it is gone when you close it." },
    ],
  },
  {
    slug: "organize-pdf",
    seo: {
      title: "Organize PDF pages online: reorder, rotate, delete",
      description: "Reorder the pages of a PDF by dragging thumbnails, turn them and remove the ones you don't need. Free, no sign-up, and nothing is uploaded.",
    },
    name: "Organize PDF Pages",
    short: "Reorder, rotate and delete the pages of a PDF, then save it.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [
      { slug: "add-page-numbers", label: "Number its pages" },
      { slug: "compress-pdf", label: "Compress it" },
    ],
    related: ["rotate-pdf", "delete-pdf-pages", "split-pdf"],
    featured: false,
    rank: 31,
    keywords: ["organize", "organise", "reorder", "rearrange", "sort", "move", "pages", "rotate", "delete", "remove", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "See every page of a PDF as a thumbnail. Drag pages into a new order, turn the ones scanned sideways, and delete the ones you don't need, then save the result as a new PDF. Text stays sharp: pages are moved, not redrawn.",
    steps: [
      "Open a PDF to see its pages.",
      "Drag pages, or use their buttons to move, turn or delete them.",
      "Press Save and download.",
    ],
    specs: [
      ["Changes", "Order, quarter turns, deletion"],
      ["Quality", "Pages are copied as they are, never redrawn"],
      ["Keyboard", "Every page has buttons for moving, turning and deleting"],
      ["Not supported", "Password-protected PDFs (remove the password first)"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Will links and form fields survive?", a: "Text, pictures and links on each page are kept. Bookmarks to other pages are not carried over yet." },
    ],
  },
  {
    slug: "rotate-pdf",
    seo: {
      title: "Rotate PDF online free: turn pages and save",
      description: "Turn sideways or upside-down PDF pages the right way, one page or all of them, and save the file. Free, no sign-up, no watermark, nothing uploaded.",
    },
    name: "Rotate PDF",
    short: "Turn some or all pages of a PDF and save it the right way up.",
    category: "pdf",
    input: "file",
    accepts: [],
    outputs: ["application/pdf"],
    continueIn: [{ slug: "compress-pdf", label: "Compress it" }],
    related: ["organize-pdf", "delete-pdf-pages", "rotate-image"],
    featured: false,
    rank: 32,
    keywords: ["rotate", "turn", "landscape", "portrait", "upside down", "sideways", "orientation", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "Scanned a page sideways or upside down? Turn single pages or the whole document by a quarter turn, check the thumbnails, and save. The pages keep their quality, since only their orientation changes.",
    steps: ["Open the PDF.", "Turn single pages, or all of them at once.", "Press Save and download."],
    specs: [
      ["Turns", "90° left, 90° right, 180°"],
      ["Pages", "One at a time or all together"],
      ["Quality", "Unchanged: the page is turned, not redrawn"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Does it stay turned in every PDF reader?", a: "Yes. The new orientation is saved in the file itself, so every reader shows it the same way." },
    ],
  },
  {
    slug: "delete-pdf-pages",
    seo: {
      title: "Delete pages from a PDF online, free and private",
      description: "Remove blank or unwanted pages from a PDF: tick them or type ranges like 2-4, then save. Free, no sign-up, and the file stays on your device.",
    },
    name: "Delete PDF Pages",
    short: "Remove pages from a PDF by clicking them or typing their numbers.",
    category: "pdf",
    input: "file",
    accepts: [],
    outputs: ["application/pdf"],
    continueIn: [{ slug: "add-page-numbers", label: "Number its pages" }],
    related: ["organize-pdf", "split-pdf", "rotate-pdf"],
    featured: false,
    rank: 33,
    keywords: ["delete", "remove", "pages", "cut", "blank", "extract", "trim", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "Take blank, duplicate or private pages out of a PDF. Click their thumbnails, or type numbers like 2, 5-7, check what will go, and download the shorter file. The pages you keep are copied as they are.",
    steps: ["Open the PDF.", "Click the pages to delete, or type their numbers.", "Press Save and download."],
    specs: [
      ["Choose by", "Clicking thumbnails, or page numbers and ranges"],
      ["Quality", "Kept pages are copied as they are"],
      ["Undo", "Click a page again to keep it, or start over"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Is the deleted page really gone from the file?", a: "Yes. The new PDF is built from the pages you keep only, so the deleted ones aren't hidden inside it." },
    ],
  },
  {
    slug: "pdf-to-jpg",
    seo: {
      title: "PDF to JPG online free: turn pages into images",
      description: "Convert each page of a PDF to a JPG or PNG image, at 72, 150 or 300 dpi, in one image or a zip. Free, no sign-up, and nothing is uploaded.",
    },
    guide: {
      title: "How to convert a PDF to JPG images",
      sections: [
        {
          heading: "One image per page",
          text: "PDF to JPG turns each page of a PDF into a picture you can post, insert into a slide or send in a chat app that doesn't open PDFs. Choose the pages you want, the format and the resolution, then press Convert. A single page comes back as one image; several pages come back together in a zip file, one image per page.",
        },
        {
          heading: "JPG or PNG?",
          text: "JPG makes smaller files and suits pages with photos; you can adjust its quality. PNG keeps sharp edges without any blur, which is better for text, diagrams and screenshots, at the cost of larger files.",
        },
        {
          heading: "Which resolution to pick",
          text: "72 dpi is enough for a thumbnail. 150 dpi suits screens, email and social media. Choose 300 dpi to print the image or zoom into small text: files are then about four times larger than at 150 dpi.",
        },
        {
          heading: "Your PDF stays with you",
          text: "The pages are drawn by your browser on your device, so the PDF is never uploaded. It is free, with no sign-up and no watermark on the images. To go the other way, JPG to PDF turns photos back into a single PDF.",
        },
      ],
    },
    name: "PDF to JPG",
    short: "Turn PDF pages into JPG or PNG images, one picture per page.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["image/jpeg", "image/png", "application/zip"],
    continueIn: [
      { slug: "image-compressor", label: "Compress the image" },
      { slug: "crop-image", label: "Crop it" },
    ],
    related: ["jpg-to-pdf", "pdf-to-text", "compress-pdf"],
    featured: false,
    rank: 34,
    keywords: ["pdf to jpg", "pdf to png", "pdf to image", "convert", "export", "pages", "picture", "jpeg"],
    updatedAt: "2026-12-10",
    about:
      "Save each page of a PDF as a picture, to post it, put it in a slide or send it where PDFs aren't accepted. Choose JPG or PNG and the sharpness, convert every page or only some, and get one image or a zip of them.",
    steps: ["Open the PDF.", "Choose the format, the resolution and the pages.", "Press Convert and download."],
    specs: [
      ["Formats", "JPG (adjustable quality) or PNG"],
      ["Resolution", "72, 150 or 300 dpi"],
      ["Output", "One image, or a zip with one image per page"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Which resolution should I choose?", a: "150 dpi suits screens and email. Choose 300 dpi to print the image or zoom into small text; files will be about four times larger." },
    ],
  },
  {
    slug: "jpg-to-pdf",
    seo: {
      title: "JPG to PDF online free: combine photos into one file",
      description: "Turn photos and images (JPG, PNG, WebP) into one PDF, A4 or Letter, with margins and the order you choose. Free, no sign-up, nothing uploaded.",
    },
    name: "JPG to PDF",
    short: "Put photos and scans into one PDF, one image per page.",
    category: "pdf",
    input: "files",
    accepts: ["image/jpeg", "image/png", "image/webp"],
    outputs: ["application/pdf"],
    continueIn: [
      { slug: "compress-pdf", label: "Compress it" },
      { slug: "merge-pdf", label: "Merge it with other PDFs" },
    ],
    related: ["pdf-to-jpg", "merge-pdf", "image-compressor"],
    featured: false,
    rank: 35,
    keywords: ["jpg to pdf", "image to pdf", "png to pdf", "photo", "scan", "convert", "combine", "pictures"],
    updatedAt: "2026-12-06",
    about:
      "Turn photos of receipts, documents or drawings into a single PDF to send or print. Put the images in order, choose A4, US Letter or pages the size of each image, pick a margin, and download. Phone photos come out the right way up.",
    steps: ["Add one or more images.", "Put them in order and choose the page size.", "Press Make the PDF."],
    specs: [
      ["Input", "JPEG, PNG, WebP, GIF or BMP, up to 300 MB in total"],
      ["Pages", "A4, US Letter or the size of each image; portrait, landscape or automatic"],
      ["Margin", "None, small or large"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Will my photos lose quality?", a: "Very little. Images larger than 4,000 pixels are scaled down to keep the PDF a sensible size, which is still sharper than a printed page needs." },
    ],
  },
  {
    slug: "add-page-numbers",
    seo: {
      title: "Add page numbers to PDF online free",
      description: "Number the pages of a PDF: choose the position, the format (1, Page 1 of 10…) and skip the cover page. Free, no sign-up, nothing uploaded.",
    },
    name: "Add Page Numbers to PDF",
    short: "Number the pages of a PDF, where and how you want.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [{ slug: "compress-pdf", label: "Compress it" }],
    related: ["organize-pdf", "watermark-pdf", "merge-pdf"],
    featured: false,
    rank: 36,
    keywords: ["page numbers", "number", "paginate", "pagination", "footer", "header", "bates", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "Add page numbers to a report, a thesis or a merged file. Put them at the top or bottom, left, centre or right, write them as 1, 1 / 10 or Page 1 of 10, start from any number, and leave the cover page out if you like. A preview shows the result before you save.",
    steps: ["Open the PDF.", "Choose the position, the format and the first number.", "Press Add numbers and download."],
    specs: [
      ["Positions", "Top or bottom; left, centre or right"],
      ["Formats", "1 · 1 / 10 · Page 1 · Page 1 of 10"],
      ["Options", "First number, text size, skip the cover page"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Do the numbers follow sideways pages?", a: "Yes. Each number is placed on the page as you see it, so it stays at the bottom even on a page turned to landscape." },
    ],
  },
  {
    slug: "watermark-pdf",
    seo: {
      title: "Add a watermark to PDF online free",
      description: "Stamp text such as CONFIDENTIAL or DRAFT across every page of a PDF, with size, colour, opacity and angle. Free, no sign-up, nothing uploaded.",
    },
    name: "Watermark PDF",
    short: "Stamp text like CONFIDENTIAL or DRAFT across every page of a PDF.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [{ slug: "compress-pdf", label: "Compress it" }],
    related: ["add-page-numbers", "edit-pdf", "sign-pdf"],
    featured: false,
    rank: 37,
    keywords: ["watermark", "stamp", "confidential", "draft", "copy", "mark", "overlay", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "Mark a document before you share it: CONFIDENTIAL, DRAFT, COPY or your company name, large and see-through across the middle of each page. Choose the direction, size, colour and opacity, and check the preview first.",
    steps: ["Open the PDF.", "Type the text and choose its look.", "Press Add watermark and download."],
    specs: [
      ["Text", "Up to 60 characters, shrunk to fit each page"],
      ["Look", "Diagonal or horizontal, any colour, 5 to 100% opacity"],
      ["Pages", "Every page, over the content"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Can someone remove the watermark?", a: "With PDF editing software, yes: a watermark discourages copying but doesn't prevent it. For stronger protection, convert the pages to images afterwards with PDF to JPG and JPG to PDF." },
    ],
  },
  {
    slug: "pdf-to-text",
    seo: {
      title: "PDF to text online free: extract every word",
      description: "Get all the text out of a PDF, page by page, to copy it or save it as a .txt file. Free, no sign-up, and the PDF never leaves your device.",
    },
    name: "PDF to Text",
    short: "Get all the text out of a PDF, to copy or save as a .txt file.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["text/plain"],
    continueIn: [
      { slug: "word-counter", label: "Count its words" },
      { slug: "text-diff", label: "Compare it with another version" },
    ],
    related: ["pdf-to-jpg", "word-counter", "text-diff"],
    featured: false,
    rank: 38,
    keywords: ["pdf to text", "extract", "copy", "txt", "text", "words", "convert", "read"],
    updatedAt: "2026-12-06",
    about:
      "Pull the words out of a PDF to quote it, count them, translate them or paste them elsewhere. The text comes page by page in reading order, ready to copy or download as a plain text file.",
    steps: ["Open the PDF.", "Wait a moment while its text is read.", "Copy it, or download it as .txt."],
    specs: [
      ["Output", "Plain text, page by page, with optional page markers"],
      ["Works with", "PDFs made from documents (Word, web pages, exports)"],
      ["Not supported", "Scanned pages: reading pictures of text (OCR) isn't available yet"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Why is the result empty?", a: "The PDF probably holds scans: pictures of pages rather than text. Reading those needs text recognition (OCR), which this tool doesn't do yet." },
    ],
  },
  {
    slug: "crop-image",
    name: "Crop Image",
    short: "Cut an image to the part you want, freely or to a set shape.",
    category: "images",
    input: "file",
    accepts: IMAGE_TYPES,
    outputs: ["image/jpeg", "image/png", "image/webp"],
    continueIn: [
      { slug: "image-compressor", label: "Compress it" },
      { slug: "image-resizer", label: "Resize it" },
    ],
    related: ["rotate-image", "image-resizer", "image-converter"],
    featured: false,
    rank: 39,
    keywords: ["crop", "cut", "trim", "square", "aspect ratio", "profile picture", "frame", "image", "photo"],
    updatedAt: "2026-12-06",
    about:
      "Keep only the part of a photo you want. Drag the frame and its corners, or type exact pixel values, and lock a shape such as square for a profile picture or 16:9 for a video thumbnail. The image is saved in its own format at full quality.",
    steps: ["Open an image.", "Drag the frame, or pick a shape and type the size.", "Press Crop and download."],
    specs: [
      ["Shapes", "Free, 1:1, 4:3, 3:2, 16:9, 3:4, 9:16"],
      ["Precision", "Exact pixels, typed or moved with the arrow keys"],
      ["Output", "Same format as the original, or PNG"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Does cropping lower the quality?", a: "No. The pixels you keep are unchanged; JPEG and WebP images are saved again at high quality." },
    ],
  },
  {
    slug: "rotate-image",
    name: "Rotate Image",
    short: "Turn an image a quarter turn, or mirror it, and save it.",
    category: "images",
    input: "file",
    accepts: IMAGE_TYPES,
    outputs: ["image/jpeg", "image/png", "image/webp"],
    continueIn: [
      { slug: "crop-image", label: "Crop it" },
      { slug: "image-compressor", label: "Compress it" },
    ],
    related: ["crop-image", "image-resizer", "rotate-pdf"],
    featured: false,
    rank: 40,
    keywords: ["rotate", "turn", "flip", "mirror", "upside down", "sideways", "orientation", "image", "photo"],
    updatedAt: "2026-12-06",
    about:
      "Fix a photo that shows sideways or upside down, or mirror a selfie. Turn it left or right, flip it horizontally or vertically, see the result straight away, and download it at full size in its own format.",
    steps: ["Open an image.", "Turn or flip it until it looks right.", "Press Download."],
    specs: [
      ["Turns", "90° left or right, 180°"],
      ["Flips", "Mirror (left to right) and upside down"],
      ["Output", "Full size, same format as the original, or PNG"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Why does my photo look turned in one app but not another?", a: "Phones often save photos sideways with a note saying how to turn them, and not every app reads that note. Saving it here writes the pixels the right way round, so it looks the same everywhere." },
    ],
  },
  {
    slug: "protect-pdf",
    seo: {
      title: "Protect PDF with a password online free",
      description: "Put a password on a PDF with AES-256 encryption, and block printing, copying or editing if you like. Free, and the file and password stay on your device.",
    },
    name: "Protect PDF",
    short: "Put a password on a PDF, and choose whether it can be printed, copied or changed.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [],
    related: ["unlock-pdf", "watermark-pdf", "sign-pdf"],
    featured: false,
    rank: 41,
    keywords: ["password", "protect", "encrypt", "lock", "secure", "aes", "permissions", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "Protect PDF encrypts a document so it only opens with the password you choose. You can also stop people from printing it, copying its text or changing it. The file is encrypted with AES-256 inside your browser, so neither the document nor the password is ever sent anywhere.",
    steps: ["Open the PDF.", "Type the password twice and choose what readers may do.", "Press Protect and download."],
    specs: [
      ["Encryption", "AES-256, the strongest the PDF format offers"],
      ["Limits", "Printing, copying, changing"],
      ["Opens in", "Every current PDF reader"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "What if I forget the password?", a: "The file can't be opened without it: that is the point of the encryption. Nobody can recover it for you, so keep the password somewhere safe." },
      { q: "Are the printing and copying limits watertight?", a: "Readers that follow the PDF rules respect them, but some programs ignore them. The password to open the file is the real protection; the limits are a polite request." },
    ],
  },
  {
    slug: "unlock-pdf",
    seo: {
      title: "Unlock PDF online free: remove the password",
      description: "Remove the password from a PDF you can open, and lift its print and copy limits, to get a copy that opens straight away. Free and private.",
    },
    name: "Unlock PDF",
    short: "Remove the password from a PDF you can open, and lift its print and copy limits.",
    category: "pdf",
    input: "file",
    accepts: [],
    outputs: ["application/pdf"],
    continueIn: [
      { slug: "edit-pdf", label: "Edit it" },
      { slug: "merge-pdf", label: "Merge it with other PDFs" },
    ],
    related: ["protect-pdf", "compress-pdf", "edit-pdf"],
    featured: false,
    rank: 42,
    keywords: ["unlock", "remove password", "decrypt", "unprotect", "permissions", "print", "copy", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "Unlock PDF saves a copy of a protected document without its password, so it opens straight away and can be printed, copied, merged or edited. You need to know the password: this tool removes a lock you hold the key to, it doesn't guess passwords.",
    steps: ["Open the PDF.", "Type its password if it asks for one.", "Download the unlocked copy."],
    specs: [
      ["Removes", "The password to open, and the print, copy and edit limits"],
      ["Needs", "The password, if the file asks for one"],
      ["Pages", "Unchanged"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Can it open a PDF if I lost the password?", a: "No. It only removes a password you know. Breaking into someone else's document isn't something we help with." },
      { q: "My file opens without a password but won't print. Will this help?", a: "Yes. Files with only printing or copying limits are unlocked straight away, without asking for anything." },
    ],
  },
  {
    slug: "ocr-pdf",
    seo: {
      title: "OCR PDF online free: make scans searchable",
      description: "Turn a scanned PDF into a searchable one: its words become text you can find, select and copy, in French or English. Free and done on your device.",
    },
    name: "OCR PDF",
    short: "Make a scanned PDF searchable: its words become text you can find, select and copy.",
    category: "pdf",
    input: "file",
    accepts: ["application/pdf"],
    outputs: ["application/pdf", "text/plain"],
    continueIn: [
      { slug: "compress-pdf", label: "Compress it" },
      { slug: "pdf-to-text", label: "Get its text" },
    ],
    related: ["image-to-text", "pdf-to-text", "jpg-to-pdf"],
    featured: true,
    rank: 43,
    keywords: ["ocr", "scan", "scanned", "searchable", "recognize", "text recognition", "read", "copy text", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "A scanned document is only pictures of pages: you can't search it or copy a sentence out of it. OCR PDF reads the words on each page and lays them, invisibly, under the picture. The pages look exactly the same, but now you can search, select and copy their text. The reading happens on your device, in French or English.",
    steps: ["Open the scanned PDF.", "Choose the language of the text.", "Press Make it searchable, then download the PDF and, if you like, its text."],
    specs: [
      ["Languages", "French, English, or both"],
      ["Pages", "Look unchanged; pages that already have text are skipped"],
      ["First use", "Downloads the reader (about 5 MB) from this site, then works offline"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "How accurate is it?", a: "Clean, straight scans at normal print size read very well. Handwriting, tiny print, blurry photos and unusual fonts give more mistakes, so check anything important." },
      { q: "Why is it slow?", a: "Reading a page takes a few seconds, because your own device does all of the work. A 20-page scan takes about a minute on a recent computer." },
    ],
  },
  {
    slug: "image-to-text",
    name: "Image to Text",
    short: "Read the text in a photo or screenshot (OCR), ready to copy.",
    category: "images",
    input: "file",
    accepts: IMAGE_TYPES,
    outputs: ["text/plain"],
    continueIn: [
      { slug: "word-counter", label: "Count its words" },
      { slug: "case-converter", label: "Change its case" },
    ],
    related: ["ocr-pdf", "pdf-to-text", "crop-image"],
    featured: false,
    rank: 44,
    keywords: ["ocr", "image to text", "photo to text", "screenshot", "extract text", "read", "scan", "copy"],
    updatedAt: "2026-12-06",
    about:
      "Image to Text finds the words in a picture, such as a photo of a page, a screenshot or a scanned receipt, and turns them into text you can copy, search or edit. It reads French and English, and the picture never leaves your device.",
    steps: ["Open the picture.", "Choose the language of the text.", "Press Read the text, then copy or download it."],
    specs: [
      ["Languages", "French, English, or both"],
      ["Pictures", "JPEG, PNG, WebP, GIF, AVIF, BMP"],
      ["First use", "Downloads the reader (about 5 MB) from this site, then works offline"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "How do I get the best result?", a: "Crop the picture to the text, keep it straight, and make sure it is sharp and well lit. Text at least 20 pixels high reads best." },
    ],
  },
  {
    slug: "word-to-pdf",
    seo: {
      title: "Word to PDF online free: convert DOCX files",
      description: "Convert a Word document (.docx) to PDF with its layout, pictures and tables, and check the preview first. Free, no sign-up, and nothing is uploaded.",
    },
    name: "Word to PDF",
    short: "Turn a Word document (.docx) into a PDF, with its layout, pictures and tables.",
    category: "pdf",
    input: "file",
    accepts: [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    outputs: ["application/pdf"],
    continueIn: [],
    related: ["excel-to-pdf", "merge-pdf", "compress-pdf"],
    featured: false,
    rank: 45,
    keywords: ["word to pdf", "docx", "doc", "convert", "office", "document", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "Word to PDF lays out a .docx document in your browser, page by page, with its headings, pictures, tables, headers and footers. Check the preview, then save it as a PDF with your browser's own print window, which keeps the text sharp and selectable.",
    steps: ["Open the .docx file.", "Check the preview.", "Press Save as PDF and choose Save as PDF in the window that opens."],
    specs: [
      ["Opens", ".docx (Word 2007 and later)"],
      ["Keeps", "Text styles, pictures, tables, headers and footers, page size"],
      ["Output", "A PDF with real, selectable text"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Will it look exactly as in Word?", a: "Very close for most letters, reports and CVs. Complex layouts, such as text boxes, unusual fonts or drawings, can shift a little, so look at the preview first." },
      { q: "Does it open old .doc files?", a: "No, only .docx. Open the .doc in Word, LibreOffice or Google Docs and save it as .docx first." },
    ],
  },
  {
    slug: "excel-to-pdf",
    seo: {
      title: "Excel to PDF online free: convert XLSX spreadsheets",
      description: "Convert the sheets of an Excel file (.xlsx) into clean PDF tables, in portrait or landscape, with the header row on every page. Free and private.",
    },
    name: "Excel to PDF",
    short: "Print the sheets of an Excel file (.xlsx) as clean, readable PDF tables.",
    category: "pdf",
    input: "file",
    accepts: [".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    outputs: ["application/pdf"],
    continueIn: [],
    related: ["word-to-pdf", "csv-json", "merge-pdf"],
    featured: false,
    rank: 46,
    keywords: ["excel to pdf", "xlsx", "spreadsheet", "sheet", "table", "convert", "office", "pdf"],
    updatedAt: "2026-12-06",
    about:
      "Excel to PDF reads the values of each sheet of an .xlsx file and sets them out as tidy tables, repeating the header row on every page. Pick the sheets and the page direction, check the preview, then save it as a PDF with your browser's print window.",
    steps: ["Open the .xlsx file.", "Choose the sheets and portrait or landscape.", "Press Save as PDF and choose Save as PDF in the window that opens."],
    specs: [
      ["Opens", ".xlsx (Excel 2007 and later)"],
      ["Keeps", "Values, dates and the order of rows and columns"],
      ["Leaves out", "Colours, charts and cell formatting"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Are formulas worked out?", a: "The PDF shows the last result Excel saved for each formula, the same number you see when you open the file." },
    ],
  },
  {
    slug: "compress-video",
    name: "Compress Video",
    short: "Make a video file smaller to send or share, choosing quality and size.",
    category: "media",
    input: "file",
    accepts: ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", ".mp4", ".mov", ".webm", ".mkv", ".m4v"],
    outputs: ["video/mp4"],
    continueIn: [
      { slug: "trim-video", label: "Trim it" },
      { slug: "video-to-gif", label: "Make a GIF" },
    ],
    related: ["trim-video", "video-to-mp3", "image-compressor"],
    featured: true,
    rank: 47,
    keywords: ["compress video", "reduce", "smaller", "shrink", "mp4", "mov", "size", "whatsapp", "email"],
    updatedAt: "2026-12-06",
    about:
      "Compress Video re-encodes a video at a lower size and bit rate, using your device's own video encoder, so a long phone video becomes small enough for an email or a chat. Choose how small, and download an MP4 that plays everywhere.",
    steps: ["Open the video.", "Choose the quality and the largest size.", "Press Compress and download the MP4."],
    specs: [
      ["Opens", "MP4, MOV, WebM, MKV"],
      ["Saves", "MP4 (H.264 and AAC)"],
      ["Speed", "Uses your device's video hardware where it can"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Which browsers can do it?", a: "Recent Chrome, Edge, Safari and Firefox, which can encode video themselves. If yours can't, the tool says so before you start." },
      { q: "How small can it get?", a: "It depends on the video. As a guide, one minute of phone video at the Small setting is around 10 MB." },
    ],
  },
  {
    slug: "trim-video",
    name: "Trim Video",
    short: "Cut the start and end off a video and keep only the part you want.",
    category: "media",
    input: "file",
    accepts: ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", ".mp4", ".mov", ".webm", ".mkv", ".m4v"],
    outputs: ["video/mp4"],
    continueIn: [
      { slug: "compress-video", label: "Compress it" },
      { slug: "video-to-gif", label: "Make a GIF" },
    ],
    related: ["compress-video", "video-to-gif", "video-to-mp3"],
    featured: false,
    rank: 48,
    keywords: ["trim", "cut", "clip", "shorten", "split", "video", "mp4", "start", "end"],
    updatedAt: "2026-12-06",
    about:
      "Trim Video keeps the part of a video between two moments you choose. Play it, set the start and the end, and download the clip as an MP4. Everything happens in your browser, so even a long video never has to be uploaded.",
    steps: ["Open the video.", "Set the start and the end, by playing it or typing the times.", "Press Trim and download the clip."],
    specs: [
      ["Opens", "MP4, MOV, WebM, MKV"],
      ["Saves", "MP4"],
      ["Precision", "To a tenth of a second"],
    ],
    faq: [PRIVACY_FAQ],
  },
  {
    slug: "video-to-gif",
    name: "Video to GIF",
    short: "Turn a short part of a video into an animated GIF.",
    category: "media",
    input: "file",
    accepts: ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", ".mp4", ".mov", ".webm", ".mkv", ".m4v"],
    outputs: ["image/gif"],
    continueIn: [],
    related: ["trim-video", "compress-video", "image-converter"],
    featured: false,
    rank: 49,
    keywords: ["gif", "video to gif", "animated", "animation", "meme", "loop", "convert", "mp4 to gif"],
    updatedAt: "2026-12-06",
    about:
      "Video to GIF makes an animated GIF from a few seconds of video: choose the start, the length, the width and the frame rate, and see the GIF before you download it. GIFs grow fast, so a short, small clip works best.",
    steps: ["Open the video.", "Choose the start, the length, the width and the frame rate.", "Press Make GIF, check it, and download it."],
    specs: [
      ["Length", "Up to 15 seconds"],
      ["Width", "240 to 720 pixels"],
      ["Frame rate", "5 to 20 frames a second"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Why is my GIF so large?", a: "A GIF stores every frame as a separate picture with at most 256 colours. Make it shorter, narrower or with fewer frames a second to shrink it." },
    ],
  },
  {
    slug: "video-to-mp3",
    name: "Video to MP3",
    short: "Take the sound out of a video and save it as an MP3.",
    category: "media",
    input: "file",
    accepts: ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", ".mp4", ".mov", ".webm", ".mkv", ".m4v"],
    outputs: ["audio/mpeg"],
    continueIn: [],
    related: ["audio-converter", "trim-video", "compress-video"],
    featured: false,
    rank: 50,
    keywords: ["mp3", "extract audio", "video to audio", "sound", "music", "soundtrack", "convert", "mp4 to mp3"],
    updatedAt: "2026-12-06",
    about:
      "Video to MP3 keeps only the soundtrack of a video, such as a talk, a song or an interview, and saves it as an MP3 file that plays on any phone, computer or car stereo.",
    steps: ["Open the video.", "Choose the quality.", "Press Extract the MP3."],
    specs: [
      ["Opens", "MP4, MOV, WebM, MKV"],
      ["Saves", "MP3, 128 to 320 kbit/s"],
    ],
    faq: [PRIVACY_FAQ],
  },
  {
    slug: "audio-converter",
    seo: {
      title: "Convert audio to MP3, WAV, M4A or Ogg online, free",
      description: "Change an audio file's format to MP3, WAV, M4A (AAC) or Ogg and make it smaller. Free, no sign-up, and your recordings are never uploaded.",
    },
    name: "Audio Converter",
    short: "Convert audio between MP3, WAV, M4A (AAC), Ogg and others, and make it smaller.",
    category: "media",
    input: "file",
    accepts: ["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/flac", "audio/webm", ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".flac"],
    outputs: ["audio/mpeg", "audio/wav", "audio/mp4", "audio/ogg"],
    continueIn: [],
    related: ["video-to-mp3", "compress-video", "trim-video"],
    featured: false,
    rank: 51,
    keywords: ["audio converter", "mp3", "wav", "m4a", "aac", "ogg", "opus", "flac", "convert", "compress audio"],
    updatedAt: "2026-12-06",
    about:
      "Audio Converter changes a sound file to the format you need: MP3 to play anywhere, WAV for editing, M4A for Apple devices, or Ogg for the web. Choose the quality to trade size for sound, and cut the start or end if you like.",
    steps: ["Open the audio file.", "Choose the format and the quality.", "Press Convert and download."],
    specs: [
      ["Opens", "MP3, WAV, M4A, AAC, Ogg, Opus, FLAC"],
      ["Saves", "MP3, WAV, M4A (AAC), Ogg (Opus)"],
      ["Quality", "64 to 320 kbit/s"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Does converting improve the sound?", a: "No. Converting can keep the sound as it is or make the file smaller, but it can't bring back detail an earlier compression removed." },
    ],
  },
  {
    slug: "video-editor",
    seo: {
      title: "Free online video editor: cut, add text and music",
      description: "Put clips and photos together, cut them, add titles and music, and export an MP4 for TikTok, Reels or YouTube. Free, no watermark, nothing uploaded.",
    },
    name: "Video Editor",
    short: "Put clips and photos together, cut them, add text and music, and export an MP4.",
    category: "media",
    input: "files",
    accepts: ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "image/jpeg", "image/png", "image/webp", ".mp4", ".mov", ".webm", ".mkv", ".m4v", ".jpg", ".jpeg", ".png", ".webp"],
    outputs: ["video/mp4"],
    continueIn: [{ slug: "compress-video", label: "Compress it" }],
    related: ["trim-video", "compress-video", "video-to-gif"],
    featured: false,
    rank: 52,
    keywords: ["video editor", "edit video", "montage", "cut", "split", "merge videos", "join clips", "add text", "subtitles", "music", "slideshow", "tiktok", "reels", "shorts", "vertical video", "no watermark"],
    updatedAt: "2026-12-12",
    about:
      "Video Editor lays your clips and photos on a timeline so you can make one video out of them. Cut a clip in two, shorten it, change the order, fade in and out, write titles over the picture and add a song underneath. Pick a vertical, square or wide frame, then export an MP4 with no watermark. Your files stay in your browser the whole time.",
    steps: [
      "Drop your videos and photos. They line up on the timeline in the order you added them.",
      "Click a clip to shorten it, cut it at the playhead, move it or fade it. Add text and music from the toolbar.",
      "Choose the frame shape and the quality, then press Export as MP4.",
    ],
    specs: [
      ["Opens", "MP4, MOV, WebM, MKV, JPG, PNG, WebP, and MP3, M4A, WAV for music"],
      ["Saves", "MP4 (H.264 or the best your browser has, AAC sound)"],
      ["Frames", "16:9, 9:16, 1:1, 4:5 in 720p or 1080p, 30 frames a second"],
      ["Length", "Up to 15 minutes"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Is there a watermark?", a: "No. The video you export is yours, with nothing added." },
      { q: "Can I make a vertical video for TikTok, Reels or Shorts?", a: "Yes. Choose Vertical 9:16 as the frame shape. A wide clip then shows whole with bands above and below, or fills the frame if you choose Fill the frame in the clip settings." },
      { q: "Is my project saved?", a: "Not yet. The editor keeps your work while the tab is open, so export before you close it." },
      { q: "Which browsers can export?", a: "Recent Chrome, Edge and Safari, and Firefox from version 130, which can encode video themselves. A computer exports faster than a phone, and a long 1080p video can take a few minutes." },
    ],
  },
  {
    slug: "remove-watermark",
    seo: {
      title: "Remove a watermark, logo or date from a photo, free",
      description: "Finds the watermark, date stamp or text on your photo by itself and fills it in from what surrounds it, without lowering the quality. Free, nothing uploaded.",
    },
    name: "Remove Watermark",
    short: "Find and erase a watermark, a date stamp, a logo or text on a photo, without lowering its quality.",
    category: "images",
    input: "file",
    accepts: IMAGE_TYPES,
    outputs: ["image/jpeg", "image/png", "image/webp"],
    continueIn: [
      { slug: "image-compressor", label: "Compress it" },
      { slug: "crop-image", label: "Crop it" },
    ],
    related: ["crop-image", "remove-metadata", "remove-video-watermark"],
    featured: false,
    rank: 53,
    keywords: ["remove watermark", "watermark remover", "erase", "remove logo", "remove text", "remove date", "date stamp", "automatic", "detect watermark", "object remover", "inpaint", "clean photo", "retouch"],
    updatedAt: "2026-12-12",
    about:
      "Remove Watermark looks for marks laid over your photo, such as a watermark, the date a camera printed in the corner, a line of text or a small logo, and outlines them stroke by stroke. Check them, press Remove, and only those pixels are rebuilt from the texture around them. The rest of the photo is left exactly as it was: same size, same colour profile, same camera details. You can also mark things by hand, repeat as often as you like and undo any step. It all happens in your browser.",
    steps: [
      "Open the photo. Marks it finds are shown in red.",
      "Check them: erase what should stay, and add anything missed with the brush, a click or a box.",
      "Press Remove the marked area, check the result, then download the photo.",
    ],
    specs: [
      ["Opens", "JPEG, PNG, WebP, GIF, AVIF, BMP, up to 40 megapixels"],
      ["Finds", "Text, dates and small logos laid over the photo"],
      ["Saves", "The same format at best quality, or PNG with no loss at all; colour profile and camera details kept"],
      ["Works best on", "Small marks over sky, grass, walls and other even areas"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Can I remove the watermark from any photo?", a: "Only from photos you own or have permission to edit. A watermark usually shows who holds the rights to a picture, and removing it to use their work can break copyright law." },
      { q: "Does it lower the quality of my photo?", a: "Only the marked pixels change. Saved as PNG, every other pixel is exactly the same as before. Saved as JPEG, the photo is written again at the highest quality, which no eye can tell apart, and its colour profile and camera details are put back." },
      { q: "How does it find the watermark by itself?", a: "It looks for thin strokes that stand out from the photo, then tries to read them. A place is kept only if letters or digits can be read there, so leaves, grass or window frames are not taken for a mark. The reading happens on your device: the first time, its files (a few MB) come from this site." },
      { q: "What if it finds the wrong thing, or nothing?", a: "The marks it finds are only a suggestion, shown in red. Erase the parts that should stay, and mark anything it missed with the brush, by clicking on it, or with a box. Logos with no text are harder to find by themselves: a click on them usually selects them." },
      { q: "Why is the result blurry or wrong in places?", a: "The tool invents what was under the mark from what is around it. It works very well on even areas, less well over faces, detailed objects or a mark that covers most of the picture. Undo, mark a smaller area, and remove it in a few steps." },
    ],
  },
  {
    slug: "remove-video-watermark",
    seo: {
      title: "Remove a logo or watermark from a video online, free",
      description: "Draw a box over a logo, a watermark or a date on your video, fill it from around it or blur it, and save an MP4. Free, nothing uploaded.",
    },
    name: "Remove Video Watermark",
    short: "Hide a logo, a watermark or a date that stays in one place on a video, and save it as an MP4.",
    category: "media",
    input: "file",
    accepts: ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", ".mp4", ".mov", ".webm", ".mkv", ".m4v"],
    outputs: ["video/mp4"],
    continueIn: [{ slug: "compress-video", label: "Compress it" }],
    related: ["video-editor", "trim-video", "remove-watermark"],
    featured: false,
    rank: 54,
    keywords: ["remove watermark from video", "video watermark remover", "remove logo", "delogo", "blur logo", "hide text", "remove date", "video", "mp4"],
    updatedAt: "2026-12-12",
    about:
      "Remove Video Watermark hides a mark that stays in the same place for the whole video, such as a channel logo, a date or a line of text. Draw a box over it, choose to fill it from around it or to blur it, check the preview at different moments, and save an MP4 with the sound unchanged. The video is processed in your browser and never uploaded.",
    steps: [
      "Open the video.",
      "Draw a box over the watermark, and check a few moments to see that it stays inside.",
      "Choose Fill from around it or Blur, then press Remove and download the MP4.",
    ],
    specs: [
      ["Opens", "MP4, MOV, WebM, MKV"],
      ["Saves", "MP4, same size and frame rate, sound unchanged"],
      ["Marks", "As many boxes as you need, for marks that don't move"],
    ],
    faq: [
      PRIVACY_FAQ,
      { q: "Can it follow a watermark that moves?", a: "No. It hides what is inside the boxes on every frame, so it suits logos and dates that stay in one place. For a mark that moves, use Blur with a box that covers its whole path." },
      { q: "Can I remove the watermark from any video?", a: "Only from videos you own or have permission to edit. A watermark usually shows who holds the rights, and removing it to reuse their work can break copyright law." },
      { q: "How long does it take?", a: "Every frame is redrawn and encoded again in your browser, so expect roughly the length of the video on a recent computer, longer on a phone." },
    ],
  },
];
// ---------- lookups ----------

const bySlug = new Map(TOOLS.map((t) => [t.slug, t]));

export function getTool(slug: string) {
  return bySlug.get(slug);
}

export function getCategory(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function toolsIn(category: CategorySlug) {
  return TOOLS.filter((t) => t.category === category).sort(byRank);
}

export function byRank(a: Tool, b: Tool) {
  return a.rank - b.rank || a.name.localeCompare(b.name);
}

/** Categories that have at least one tool, in display order. */
export function activeCategories() {
  return CATEGORIES.filter((c) => TOOLS.some((t) => t.category === c.slug));
}

/**
 * A hub with one or two tools only repeats those tools' own pages, so search engines
 * see thin content. Such hubs stay open to visitors but out of the index and sitemap.
 */
export const MIN_INDEXED_TOOLS = 3;
export function indexedCategories() {
  return activeCategories().filter((c) => toolsIn(c.slug).length >= MIN_INDEXED_TOOLS);
}

export function featuredTools() {
  return TOOLS.filter((t) => t.featured).sort(byRank);
}

export function toolHref(slug: string) {
  return `/tools/${slug}/`;
}

export function categoryHref(slug: string) {
  return `/${slug}/`;
}

/** Fails loudly in dev and build if a link in the registry points nowhere. */
export function validateRegistry() {
  const errors: string[] = [];
  const slugs = new Set<string>();
  for (const t of TOOLS) {
    if (slugs.has(t.slug)) errors.push(`duplicate slug ${t.slug}`);
    slugs.add(t.slug);
    if (!getCategory(t.category)) errors.push(`${t.slug}: unknown category ${t.category}`);
  }
  for (const t of TOOLS) {
    for (const r of t.related) if (!slugs.has(r)) errors.push(`${t.slug}: related ${r} missing`);
    for (const c of t.continueIn) if (!slugs.has(c.slug)) errors.push(`${t.slug}: continueIn ${c.slug} missing`);
  }
  return errors;
}
