import type { Metadata } from "next";
import { AllTools } from "@/components/pages/all-tools";
import { TOOLS } from "@/lib/registry";
import { getT } from "@/lib/i18n/server";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return pageMeta({
    title: tr("All tools"),
    description: tr("Every free Atelino tool on one page: {n} tools for PDFs, images, data, code, text and passwords, all running in your browser.", { n: TOOLS.length }),
    path: "/all-tools/",
  });
}

export default async function AllToolsPage() {
  const tr = await getT();
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl">{tr("All Atelino tools: PDF, images, text and more")}</h1>
        <p className="mt-2 text-secondary">{tr("{n} tools, grouped by what they work on.", { n: TOOLS.length })}</p>
      </header>
      <AllTools />
    </div>
  );
}
