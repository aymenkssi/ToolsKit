import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-4 text-secondary">
      <h1 className="text-2xl text-text">Terms of use</h1>
      <p className="text-sm text-muted">Draft. Have it reviewed by a lawyer before launch.</p>
      <p>Plainbench is provided as it is, without warranty. You are responsible for the files you open and for checking the results before you rely on them, especially for legal, financial or security work.</p>
      <p>Your files remain yours. Because they never leave your device, we have no access to them.</p>
    </div>
  );
}
