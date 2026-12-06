import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-4 text-secondary">
      <h1 className="text-2xl text-text">Privacy</h1>
      <p className="text-sm text-muted">Last updated 6 December 2026.</p>
      <h2 className="mt-2 text-lg text-text">Your files</h2>
      <p>Files and text you open in a tool are processed by your browser on your device. They are not uploaded, stored or logged. The site&apos;s security policy only allows network requests back to this site.</p>
      <h2 className="mt-2 text-lg text-text">What your browser keeps</h2>
      <p>Your saved tools, your recent tools and your theme are stored in your browser&apos;s local storage. You can clear them from Settings at any time.</p>
      <p>When you send a result from one tool to the next, the file is kept in your browser&apos;s own database until the next tool opens it, then deleted. Anything left there is deleted after an hour. The site&apos;s pages and scripts are also saved by your browser so the tools work offline; no file you open is saved this way.</p>
      <h2 className="mt-2 text-lg text-text">Statistics</h2>
      <p>Plainbench collects no usage statistics and sets no tracking cookies.</p>
      <h2 className="mt-2 text-lg text-text">Contact form</h2>
      <p>If you write to us, your name, email and message are sent to us by email so we can reply. They are not added to any list.</p>
      <h2 className="mt-2 text-lg text-text">Who handles data for us</h2>
      <ul className="list-disc pl-5">
        <li>Our hosting provider serves the site. Like every web server, it sees your IP address and the pages you ask for, and keeps short-lived logs to run and protect the service. It never receives your files.</li>
        <li>Brevo delivers contact form messages to us by email. It handles only what you type into that form.</li>
      </ul>
    </div>
  );
}
