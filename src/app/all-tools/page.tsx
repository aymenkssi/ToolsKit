import type { Metadata } from "next";
import { AllTools } from "@/components/pages/all-tools";
import { TOOLS } from "@/lib/registry";

export const metadata: Metadata = { title: "All tools", description: "Every Plainbench tool on one page." };

export default function AllToolsPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl">All tools</h1>
        <p className="mt-2 text-secondary">{TOOLS.length} tools, grouped by what they work on.</p>
      </header>
      <AllTools />
    </div>
  );
}
