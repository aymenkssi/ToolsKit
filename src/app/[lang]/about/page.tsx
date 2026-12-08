import Link from "@/components/ui/link";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return pageMeta({ title: tr("About"), description: tr("Why Atelino is free with no catch, who runs it, and how its tools work on your device without uploading your files."), path: "/about/" });
}

export default async function AboutPage() {
  const tr = await getT();
  return (
    <div className="flex max-w-2xl flex-col gap-4 text-secondary">
      <h1 className="text-2xl text-text">{tr("About Atelino: free file tools that work in your browser")}</h1>
      <p>{tr("Atelino is a set of small tools for the files and text you deal with every day: PDFs, photos, JSON and more.")}</p>
      <p>{tr("Every tool runs inside your browser. Your files are read by the page on your own device, processed there, and handed back to you as a download. They are never sent to a server, so there is nothing for us to keep, leak or sell.")}</p>
      <p>{tr("There is no account, no trial and no limit. A tool that runs on your device costs us almost nothing to serve, so every tool here is free, and a tool that is free today stays free. Once you have opened a tool, it keeps working when you are offline.")}</p>
      <p>{tr("Atelino is free and has no ads. If you'd like to help keep it that way,")}{" "}<Link className="font-semibold text-accent underline" href="/support/">{tr("you can make a donation")}</Link>.</p>
      <p>{tr("Missing a tool?")}{" "}<Link className="font-semibold text-accent underline" href="/contact/">{tr("Tell us")}</Link>{tr(". Requests decide what we build next.")}</p>
    </div>
  );
}
