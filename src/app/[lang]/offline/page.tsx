import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("You're offline"), robots: { index: false } };
}

export default async function Offline() {
  const tr = await getT();
  return (
    <div className="flex max-w-xl flex-col items-start gap-4">
      <WifiOff className="size-8 text-muted" aria-hidden="true" />
      <h1 className="text-2xl">{tr("You're offline")}</h1>
      <p className="text-secondary">
        {tr("This page wasn't saved on this device yet. Every tool you have opened, and every page Atelino saved when you first visited, still works without a connection.")}</p>
      <LinkButton href="/" variant="primary">{tr("Go to the home page")}</LinkButton>
    </div>
  );
}
