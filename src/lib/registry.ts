// The tool registry: one source of truth for nav, hubs, search and tool pages.
// Metadata only. Workbench code lives in src/tools/ and is loaded per page.
// Every string here is ToolsKit's own copy.

import type { CategoryColor } from "@/components/ui/display";

export type CategorySlug = CategoryColor;
export type InputKind = "file" | "files" | "text" | "none";
export type TextSniffer = "json" | "jwt" | "url" | "csv";

export interface Category {
  slug: CategorySlug;
  name: string;
  title: string; // hub H1
  description: string;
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
}

export const CATEGORIES: Category[] = [
  { slug: "pdf", name: "PDF", title: "PDF tools", description: "Combine, shrink and rearrange PDFs without sending them anywhere." },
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
  { slug: "media", name: "Media", title: "Audio and video tools", description: "Trim and convert audio and video files." },
];

const PRIVACY_FAQ = {
  q: "Do my files leave my computer?",
  a: "No. This tool runs inside your browser tab. The page makes no network request with your data, and you can check that yourself in your browser's developer tools.",
};

export const TOOLS: Tool[] = [
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    short: "Join several PDFs into one file, in the order you choose.",
    category: "pdf",
    input: "files",
    accepts: ["application/pdf"],
    outputs: ["application/pdf"],
    continueIn: [],
    related: ["image-compressor", "json-formatter"],
    featured: true,
    rank: 1,
    keywords: ["combine", "join", "append", "concatenate", "pdf"],
    updatedAt: "2026-12-06",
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
    accepts: ["image/jpeg", "image/png", "image/webp"],
    outputs: ["image/jpeg", "image/webp", "image/png"],
    continueIn: [],
    related: ["merge-pdf"],
    featured: true,
    rank: 2,
    keywords: ["compress", "shrink", "reduce", "optimize", "smaller", "jpeg", "webp", "photo"],
    updatedAt: "2026-12-06",
    about:
      "Image Compressor re-encodes a photo at the quality and size you pick, and shows the new file size and a preview as you adjust. Nothing is uploaded: your browser does the encoding.",
    steps: [
      "Add a JPEG, PNG or WebP image, or try the sample.",
      "Pick a format, a quality and, if you want, a maximum width.",
      "Compare the sizes, then download the smaller file.",
    ],
    specs: [
      ["Input", "JPEG, PNG, WebP"],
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
    continueIn: [],
    related: ["merge-pdf"],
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
