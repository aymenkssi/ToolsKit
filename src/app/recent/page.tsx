import type { Metadata } from "next";
import { RecentList } from "@/components/pages/tool-list";

export const metadata: Metadata = { title: "Recent" };

export default function RecentPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl">Recent</h1>
        <p className="mt-2 text-secondary">Tools you opened lately, newest first. Kept in this browser only.</p>
      </header>
      <RecentList />
    </div>
  );
}
