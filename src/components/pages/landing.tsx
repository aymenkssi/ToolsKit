import { Download, FileUp, Settings2 } from "lucide-react";
import { Accordion, Card } from "@/components/ui/display";
import { LinkButton } from "@/components/ui/button";
import { toolHref } from "@/lib/registry";

// The pitch below the tools on the home page. Copy follows replica/brand.md (plain, warm, exact)
// and replica/launch/landing.md. Every claim here must be true of the build today.

const STEPS = [
  { icon: FileUp, title: "Open your file", body: "Drop it on the page or pick it from your device. The page reads it right here." },
  { icon: Settings2, title: "Pick what you need", body: "Merge, shrink, convert or tidy. You see the result, and its size, before you save." },
  { icon: Download, title: "Save the result", body: "It downloads straight to your device. Nothing was sent anywhere on the way." },
];

const DIFFERENT = [
  {
    title: "Free means free",
    body: "No account, no trial that turns into a bill, no cap on files or downloads, and no ads. There is nothing to cancel because there is nothing to sign up for.",
  },
  {
    title: "Your files never leave",
    body: "Every tool runs inside your browser. The page is locked so it can't contact any other website, and no tool has a way to send a file to ours.",
  },
  {
    title: "Works with the Wi-Fi off",
    body: "After your first visit every tool is saved on your device. Turn off the connection and try it: that is the easiest proof that nothing is uploaded.",
  },
  {
    title: "Says what it really does",
    body: "Compress PDF tells you the new size before you download and won't hand you a bigger file. Remove Metadata lists what it found, location included, before it takes it out.",
  },
];

const FAQ = [
  {
    q: "Is it really free? What's the catch?",
    a: "There isn't one. The tools run on your device, so we have no servers processing files and almost nothing to pay for. If that ever changes, the tools you have today stay free.",
  },
  {
    q: "How can I check that my files aren't uploaded?",
    a: "Load a tool, turn off your Wi-Fi, then use it. It still works, because the work happens on your device. If you know your browser's developer tools, the Network tab shows no request carrying your file.",
  },
  {
    q: "Is there a limit on file size or how many files I can use?",
    a: "We don't set one. Your device's memory is the real limit, so very large files can be slow on an older phone.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. It works in any up-to-date browser. If you like, your browser can add it to your home screen or dock so it opens like an app.",
  },
  {
    q: "Can it fill in and sign forms, or redact text?",
    a: "Not yet. Both are next, and redaction will remove the text from the file, not just cover it. Tell us which you need first through the contact page.",
  },
];

export function Landing() {
  return (
    <>
      <section aria-labelledby="problem" className="grid gap-4 lg:grid-cols-[1fr_1fr] lg:gap-10">
        <h2 id="problem" className="text-xl">
          Most &ldquo;free&rdquo; file tools are free until you need them.
        </h2>
        <div className="flex flex-col gap-3 text-secondary">
          <p>
            You come to merge one PDF. Then it&apos;s a sign-up, a daily limit, or a free trial that quietly becomes a yearly charge, and
            getting a refund turns into a week of emails.
          </p>
          <p>And your file went to a server you know nothing about, with a promise that it will be deleted later.</p>
        </div>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="mb-4 text-xl">How it works</h2>
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full p-5">
                <s.icon className="size-5 text-accent" aria-hidden="true" />
                <p className="mt-3 font-semibold">
                  {i + 1}. {s.title}
                </p>
                <p className="mt-1 text-sm text-secondary">{s.body}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="different">
        <h2 id="different" className="mb-4 text-xl">What&apos;s different here</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {DIFFERENT.map((d) => (
            <li key={d.title}>
              <Card className="h-full p-5">
                <p className="font-semibold">{d.title}</p>
                <p className="mt-1 text-sm text-secondary">{d.body}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="price" id="pricing">
        <h2 id="price" className="mb-4 text-xl">Price</h2>
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-3xl font-extrabold tracking-tight">Free</p>
            <p className="mt-1 text-sm text-secondary">Every tool, every file, as often as you like. No account and no card.</p>
          </div>
          <ul className="grid gap-1 text-sm text-secondary">
            <li>No trial, so nothing renews</li>
            <li>No cap on files or downloads</li>
            <li>No ads and no tracking</li>
          </ul>
        </Card>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq" className="mb-4 text-xl">Questions</h2>
        <Accordion items={FAQ} />
      </section>

      <section aria-labelledby="cta" className="flex flex-col items-start gap-3 rounded-lg bg-surface-2 p-6">
        <h2 id="cta" className="text-xl">Got a file to sort out?</h2>
        <p className="text-secondary">Start with the tool people use most. It takes a few seconds.</p>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={toolHref("merge-pdf")}>Merge PDFs now</LinkButton>
          <LinkButton href="/all-tools/" variant="secondary">See every tool</LinkButton>
        </div>
      </section>
    </>
  );
}
