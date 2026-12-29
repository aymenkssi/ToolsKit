import type { Metadata } from "next";
import { ExternalLink, HeartHandshake } from "lucide-react";
import Link from "@/components/ui/link";
import { buttonClass } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";
import { DONATION_URL } from "@/lib/links";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return pageMeta({
    title: tr("Support Atelino"),
    description: tr("Atelino is free, with no account. If its tools save you time, you can help keep it running with a donation of any amount through PayPal."),
    path: "/support/",
  });
}

export default async function SupportPage() {
  const tr = await getT();
  return (
    <div className="flex max-w-2xl flex-col gap-4 text-secondary">
      <h1 className="flex items-center gap-2 text-2xl text-text">
        <HeartHandshake className="size-7 text-accent" aria-hidden="true" />
        {tr("Support Atelino with a donation")}
      </h1>
      <p>{tr("Every tool on Atelino is free, with no account and no limit, and it stays that way. The site is built and run by one independent developer, and paid for by ads and donations.")}</p>
      <p>{tr("If a tool saved you time or a subscription, you can help pay for the server and for new tools with a donation, of any amount you like.")}</p>
      <div className="my-2 flex flex-col items-start gap-2">
        <a href={DONATION_URL} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg")}>
          <HeartHandshake className="size-5" aria-hidden="true" />
          {tr("Donate with PayPal")}
          <ExternalLink className="size-4" aria-hidden="true" />
          <span className="sr-only">{tr("(opens PayPal in a new tab)")}</span>
        </a>
        <p className="text-sm text-muted">{tr("The donation is made on PayPal's website, under its own privacy policy. Atelino receives no payment details, and a donation unlocks nothing: everything is already free.")}</p>
      </div>
      <h2 className="mt-2 text-lg text-text">{tr("Other ways to help")}</h2>
      <ul className="list-disc pl-5">
        <li>{tr("Share Atelino with someone who needs to edit, merge or compress a PDF.")}</li>
        <li>
          {tr("Suggest a missing tool or report a problem:")}{" "}
          <Link href="/contact/" className="font-semibold text-accent underline">{tr("contact page")}</Link>.
        </li>
      </ul>
    </div>
  );
}
