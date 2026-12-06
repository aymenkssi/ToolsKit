import type { Metadata } from "next";
import { ContactForm } from "@/components/pages/contact-form";
import { alternates, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Contact and tool requests"), alternates: await alternates("/contact/") };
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
