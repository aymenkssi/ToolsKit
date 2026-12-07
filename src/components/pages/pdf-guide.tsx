// Indexable guide on the PDF hub: what each group of tools is for, in the words people search with.
import Link from "@/components/ui/link";
import { Accordion } from "@/components/ui/display";
import { getTool, toolHref } from "@/lib/registry";

type Tr = (key: string, vars?: Record<string, string | number>) => string;

const groups = (tr: Tr) => [
  {
    id: "edit",
    title: tr("Edit a PDF online"),
    body: tr("Change the existing text of a PDF, add new text, images, shapes or highlights, then download the edited file. Bold and italic are kept when you retype a line."),
    links: ["edit-pdf", "sign-pdf", "watermark-pdf", "add-page-numbers"],
  },
  {
    id: "organize",
    title: tr("Merge, split and organize pages"),
    body: tr("Combine several PDFs into one, cut a long document into parts, reorder, rotate or delete pages, all by dragging thumbnails."),
    links: ["merge-pdf", "split-pdf", "organize-pdf", "rotate-pdf", "delete-pdf-pages"],
  },
  {
    id: "compress",
    title: tr("Compress a PDF"),
    body: tr("Make a heavy PDF small enough for email or an online form, and see the size before and after."),
    links: ["compress-pdf"],
  },
  {
    id: "convert",
    title: tr("Convert to and from PDF"),
    body: tr("Turn PDF pages into JPG images, photos into a PDF, Word and Excel files into PDF, or pull the text out of a PDF. Scanned documents become searchable with OCR."),
    links: ["pdf-to-jpg", "jpg-to-pdf", "word-to-pdf", "excel-to-pdf", "pdf-to-text", "ocr-pdf"],
  },
  {
    id: "secure",
    title: tr("Protect or unlock a PDF"),
    body: tr("Add a password to a PDF before you share it, or remove the password from a file you can already open."),
    links: ["protect-pdf", "unlock-pdf"],
  },
];

export function pdfFaq(tr: Tr) {
  return [
    { q: tr("Are these PDF tools really free?"), a: tr("Yes. Every PDF tool is free, with no sign-up, no watermark added to your files and no daily limit.") },
    { q: tr("Are my PDF files uploaded to a server?"), a: tr("No. The PDF is opened and changed by your own browser, on your device. Nothing is sent to Atelino, which is why it also works on confidential documents.") },
    { q: tr("Can I edit the existing text of a PDF?"), a: tr("Yes. Open Edit PDF, click a line of text and type. The editor keeps the font size, colour, bold and italic of the line you change.") },
    { q: tr("Do the tools work on a phone?"), a: tr("Yes. They work in any recent browser on Android, iPhone, Windows, Mac and Linux, with nothing to install.") },
    { q: tr("Is there a file size limit?"), a: tr("There is no fixed limit. Since the work happens on your device, very large files depend on its memory; a few hundred pages is fine on most computers.") },
  ];
}

export function PdfGuide({ tr }: { tr: Tr }) {
  return (
    <section aria-labelledby="guide" className="flex max-w-3xl flex-col gap-6">
      <h2 id="guide" className="text-xl">{tr("Everything you can do with a PDF, in your browser")}</h2>
      {groups(tr).map((g) => (
        <div key={g.id}>
          <h3 className="text-lg font-semibold">{g.title}</h3>
          <p className="mt-1 text-secondary">{g.body}</p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {g.links.map((slug) => (
              <Link key={slug} href={toolHref(slug)} className="font-semibold text-accent underline">{tr(getTool(slug)!.name)}</Link>
            ))}
          </p>
        </div>
      ))}
      <h2 className="text-xl">{tr("Questions about the PDF tools")}</h2>
      <Accordion items={pdfFaq(tr)} />
    </section>
  );
}
