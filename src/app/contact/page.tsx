import type { Metadata } from "next";
import { ContactForm } from "@/components/pages/contact-form";

export const metadata: Metadata = { title: "Contact and tool requests" };

export default function ContactPage() {
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">Contact and tool requests</h1>
        <p className="mt-2 text-secondary">Found a bug, or need a tool that isn&apos;t here yet? Tell us. Requests decide what gets built next.</p>
      </header>
      <ContactForm />
    </div>
  );
}
