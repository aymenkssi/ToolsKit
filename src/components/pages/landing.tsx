import { msg } from "@/lib/i18n";
import { Download, FileUp, Settings2 } from "lucide-react";
import { Accordion, Card } from "@/components/ui/display";
import { LinkButton } from "@/components/ui/button";
import { toolHref } from "@/lib/registry";
import { getT } from "@/lib/i18n/server";

// The pitch below the tools on the home page. Copy follows replica/brand.md (plain, warm, exact)
// and replica/launch/landing.md. Every claim here must be true of the build today.

const STEPS = [
  { icon: FileUp, title: msg("Open your file"), body: msg("Drop it on the page or pick it from your device. The page reads it right here.") },
  { icon: Settings2, title: msg("Pick what you need"), body: msg("Merge, shrink, convert or tidy. You see the result, and its size, before you save.") },
  { icon: Download, title: msg("Save the result"), body: msg("It downloads straight to your device. Nothing was sent anywhere on the way.") },
];

const DIFFERENT = [
  {
    title: msg("Free means free"),
    body: msg("No account, no trial that turns into a bill, no cap on files or downloads, and no ads. There is nothing to cancel because there is nothing to sign up for."),
  },
  {
    title: msg("Your files never leave"),
    body: msg("Every tool runs inside your browser. The page is locked so it can't contact any other website, and no tool has a way to send a file to ours."),
  },
  {
    title: msg("Works with the Wi-Fi off"),
    body: msg("After your first visit every tool is saved on your device. Turn off the connection and try it: that is the easiest proof that nothing is uploaded."),
  },
  {
    title: msg("Says what it really does"),
    body: msg("Compress PDF tells you the new size before you download and won't hand you a bigger file. Remove Metadata lists what it found, location included, before it takes it out."),
  },
];

const FAQ = [
  {
    q: msg("Is it really free? What's the catch?"),
    a: msg("There isn't one. The tools run on your device, so we have no servers processing files and almost nothing to pay for. If that ever changes, the tools you have today stay free."),
  },
  {
    q: msg("How can I check that my files aren't uploaded?"),
    a: msg("Load a tool, turn off your Wi-Fi, then use it. It still works, because the work happens on your device. If you know your browser's developer tools, the Network tab shows no request carrying your file."),
  },
  {
    q: msg("Is there a limit on file size or how many files I can use?"),
    a: msg("We don't set one. Your device's memory is the real limit, so very large files can be slow on an older phone."),
  },
  {
    q: msg("Do I need to install anything?"),
    a: msg("No. It works in any up-to-date browser. If you like, your browser can add it to your home screen or dock so it opens like an app."),
  },
  {
    q: msg("Can it fill in and sign forms, or redact text?"),
    a: msg("Not yet. Both are next, and redaction will remove the text from the file, not just cover it. Tell us which you need first through the contact page."),
  },
];

export async function Landing() {
  const tr = await getT();
  return (
    <>
      <section aria-labelledby="problem" className="grid gap-4 lg:grid-cols-[1fr_1fr] lg:gap-10">
        <h2 id="problem" className="text-xl">
          {tr("Most “free” file tools are free until you need them.")}</h2>
        <div className="flex flex-col gap-3 text-secondary">
          <p>
            {tr("You come to merge one PDF. Then it's a sign-up, a daily limit, or a free trial that quietly becomes a yearly charge, and getting a refund turns into a week of emails.")}</p>
          <p>{tr("And your file went to a server you know nothing about, with a promise that it will be deleted later.")}</p>
        </div>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="mb-4 text-xl">{tr("How it works")}</h2>
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full p-5">
                <s.icon className="size-5 text-accent" aria-hidden="true" />
                <p className="mt-3 font-semibold">
                  {i + 1}. {tr(s.title)}
                </p>
                <p className="mt-1 text-sm text-secondary">{tr(s.body)}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="different">
        <h2 id="different" className="mb-4 text-xl">{tr("What's different here")}</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {DIFFERENT.map((d) => (
            <li key={d.title}>
              <Card className="h-full p-5">
                <p className="font-semibold">{tr(d.title)}</p>
                <p className="mt-1 text-sm text-secondary">{tr(d.body)}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="price" id="pricing">
        <h2 id="price" className="mb-4 text-xl">{tr("Price")}</h2>
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-3xl font-extrabold tracking-tight">{tr("Free")}</p>
            <p className="mt-1 text-sm text-secondary">{tr("Every tool, every file, as often as you like. No account and no card.")}</p>
          </div>
          <ul className="grid gap-1 text-sm text-secondary">
            <li>{tr("No trial, so nothing renews")}</li>
            <li>{tr("No cap on files or downloads")}</li>
            <li>{tr("No ads and no tracking")}</li>
          </ul>
        </Card>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq" className="mb-4 text-xl">{tr("Questions")}</h2>
        <Accordion items={FAQ.map((f) => ({ q: tr(f.q), a: tr(f.a) }))} />
      </section>

      <section aria-labelledby="cta" className="flex flex-col items-start gap-3 rounded-lg bg-surface-2 p-6">
        <h2 id="cta" className="text-xl">{tr("Got a file to sort out?")}</h2>
        <p className="text-secondary">{tr("Start with the tool people use most. It takes a few seconds.")}</p>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={toolHref("merge-pdf")}>{tr("Merge PDFs now")}</LinkButton>
          <LinkButton href="/all-tools/" variant="secondary">{tr("See every tool")}</LinkButton>
        </div>
      </section>
    </>
  );
}
