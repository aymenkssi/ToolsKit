import Link from "@/components/ui/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-4 text-secondary">
      <h1 className="text-2xl text-text">About Atelino</h1>
      <p>Atelino is a set of small tools for the files and text you deal with every day: PDFs, photos, JSON and more.</p>
      <p>Every tool runs inside your browser. Your files are read by the page on your own device, processed there, and handed back to you as a download. They are never sent to a server, so there is nothing for us to keep, leak or sell.</p>
      <p>There is no account, no trial and no limit. A tool that runs on your device costs us almost nothing to serve, so every tool here is free, and a tool that is free today stays free. Once you have opened a tool, it keeps working when you are offline.</p>
      <p>Missing a tool? <Link className="font-semibold text-accent underline" href="/contact/">Tell us</Link>. Requests decide what we build next.</p>
    </div>
  );
}
