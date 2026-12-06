import type { Metadata } from "next";
import { AllTools } from "@/components/pages/all-tools";
import { TOOLS } from "@/lib/registry";
import { alternates, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("All tools"), description: tr("Every Atelino tool on one page."), alternates: await alternates("/all-tools/") };
}

export default async function AllToolsPage() {
  const tr = await getT();
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl">{tr("All tools")}</h1>
        <p className="mt-2 text-secondary">{tr("{n} tools, grouped by what they work on.", { n: TOOLS.length })}</p>
      </header>
      <AllTools />
    </div>
  );
}
