import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return pageMeta({ title: tr("Terms"), description: tr("Atelino's terms of use in plain language: the tools come without warranty, and your files stay yours because they never leave your device."), path: "/terms/" });
}

export default async function TermsPage() {
  const tr = await getT();
  return (
    <div className="flex max-w-2xl flex-col gap-4 text-secondary">
      <h1 className="text-2xl text-text">{tr("Terms of use")}</h1>
      <p className="text-sm text-muted">{tr("Draft. Have it reviewed by a lawyer before launch.")}</p>
      <p>{tr("These terms of use apply to every tool and page of Atelino.")}</p>
      <p>{tr("Atelino is provided as it is, without warranty. You are responsible for the files you open and for checking the results before you rely on them, especially for legal, financial or security work.")}</p>
      <p>{tr("Your files remain yours. Because they never leave your device, we have no access to them.")}</p>
    </div>
  );
}
