import type { Metadata } from "next";
import { ContactForm } from "@/components/pages/contact-form";
import { getT } from "@/lib/i18n/server";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return pageMeta({ title: tr("Contact and tool requests"), description: tr("Suggest a new tool, report a problem or ask a question. Your message goes to the person who runs Atelino."), path: "/contact/" });
}

export default async function ContactPage() {
  const tr = await getT();
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">{tr("Contact and tool requests")}</h1>
        <p className="mt-2 text-secondary">{tr("Found a bug, or need a tool that isn't here yet? Tell us. Requests decide what gets built next.")}</p>
      </header>
      <ContactForm />
    </div>
  );
}
