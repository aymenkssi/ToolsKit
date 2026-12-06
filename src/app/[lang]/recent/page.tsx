import type { Metadata } from "next";
import { RecentList } from "@/components/pages/tool-list";
import { getT } from "@/lib/i18n/server";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return pageMeta({ title: tr("Recent"), description: tr("The tools you opened lately, kept on this device."), path: "/recent/", noindex: true });
}

export default async function RecentPage() {
  const tr = await getT();
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl">{tr("Recent")}</h1>
        <p className="mt-2 text-secondary">{tr("Tools you opened lately, newest first. Kept in this browser only.")}</p>
      </header>
      <RecentList />
    </div>
  );
}
