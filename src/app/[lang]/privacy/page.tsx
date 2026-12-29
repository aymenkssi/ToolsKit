import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return pageMeta({ title: tr("Privacy"), description: tr("What Atelino collects and why: your files stay on your device, visits are counted anonymously, and ads from Google ask for your consent."), path: "/privacy/" });
}

export default async function PrivacyPage() {
  const tr = await getT();
  return (
    <div className="flex max-w-2xl flex-col gap-4 text-secondary">
      <h1 className="text-2xl text-text">{tr("Privacy policy: your files never leave your device")}</h1>
      <p className="text-sm text-muted">{tr("Last updated 29 December 2026.")}</p>
      <h2 className="mt-2 text-lg text-text">{tr("Your files")}</h2>
      <p>{tr("Files and text you open in a tool are processed by your browser on your device. They are not uploaded, stored or logged, and no tool sends them anywhere.")}</p>
      <h2 className="mt-2 text-lg text-text">{tr("What your browser keeps")}</h2>
      <p>{tr("Your saved tools, your recent tools and your theme are stored in your browser's local storage. You can clear them from Settings at any time.")}</p>
      <p>{tr("When you send a result from one tool to the next, the file is kept in your browser's own database until the next tool opens it, then deleted. Anything left there is deleted after an hour. The site's pages and scripts are also saved by your browser so the tools work offline; no file you open is saved this way.")}</p>
      <h2 className="mt-2 text-lg text-text">{tr("Statistics")}</h2>
      <p>{tr("Atelino counts how many times each page is viewed and each tool is used, per day, with the page's language, whether it was a computer, phone or tablet, and the visitor's country. The country is worked out from your IP address the moment the page is counted, using the DB-IP database on our own server; the address itself is never stored or sent anywhere. That is all: no cookie, no IP address, no identifier, nothing about your files, and nothing that links one visit to another. Counts are kept in our database, hosted by MongoDB.")}</p>
      <p>{tr("You can switch the counting off for this browser in Settings. It is also off when your browser sends “Do Not Track” or “Global Privacy Control”.")}</p>
      <h2 className="mt-2 text-lg text-text">{tr("Advertising")}</h2>
      <p>{tr("Atelino shows ads served by Google AdSense, which pay for the site. Google and its partners may use cookies or similar technologies to show ads, measure them and limit fraud, and, only if you agree, to personalise them. Visitors in the European Economic Area, the United Kingdom and Switzerland are asked for their choice before such cookies are used, and can change it later from the privacy link shown at the bottom of the page.")}</p>
      <p>{tr("The ads are loaded from Google's servers. The files you open in a tool are never sent to Google, or to anyone else.")}{" "}<a className="font-semibold text-accent underline" href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer" target="_blank">{tr("How Google uses information from sites that show its ads")}</a>.</p>
      <h2 className="mt-2 text-lg text-text">{tr("Contact form")}</h2>
      <p>{tr("If you write to us, your name, email and message are sent to us by email so we can reply. They are not added to any list.")}</p>
      <h2 className="mt-2 text-lg text-text">{tr("Who handles data for us")}</h2>
      <ul className="list-disc pl-5">
        <li>{tr("Our hosting provider serves the site. Like every web server, it sees your IP address and the pages you ask for, and keeps short-lived logs to run and protect the service. It never receives your files.")}</li>
        <li>{tr("Brevo delivers contact form messages to us by email. It handles only what you type into that form.")}</li>
        <li>{tr("PayPal handles donations, if you choose to make one from the Support page. The donation happens on PayPal's website, under its own privacy policy; Atelino receives no payment details.")}</li>
        <li>{tr("Google shows the ads described above, under its own privacy policy. It never receives your files.")}</li>
        <li>{tr("MongoDB stores the site's settings and the anonymous daily counts described above. It never receives your files or anything that identifies you.")}</li>
      </ul>
    </div>
  );
}
