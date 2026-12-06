import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-4 text-secondary">
      <h1 className="text-2xl text-text">Privacy</h1>
      <p className="text-sm text-muted">Draft. Have it reviewed before launch, and keep it true to what the site actually does.</p>
      <h2 className="mt-2 text-lg text-text">Your files</h2>
      <p>Files and text you open in a tool are processed by your browser on your device. They are not uploaded, stored or logged. The site&apos;s security policy only allows network requests back to this site.</p>
      <h2 className="mt-2 text-lg text-text">What your browser keeps</h2>
      <p>Your saved tools, your recent tools and your theme are stored in your browser&apos;s local storage. You can clear them from Settings at any time.</p>
      <h2 className="mt-2 text-lg text-text">Statistics</h2>
      <p>Plainbench collects no usage statistics and sets no tracking cookies.</p>
      <h2 className="mt-2 text-lg text-text">Contact form</h2>
      <p>If you write to us, your name, email and message are sent to us by email so we can reply. They are not added to any list.</p>
    </div>
  );
}
