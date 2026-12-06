import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "You're offline", robots: { index: false } };

export default function Offline() {
  return (
    <div className="flex max-w-xl flex-col items-start gap-4">
      <WifiOff className="size-8 text-muted" aria-hidden="true" />
      <h1 className="text-2xl">You&apos;re offline</h1>
      <p className="text-secondary">
        This page wasn&apos;t saved on this device yet. Every tool you have opened, and every page Plainbench saved when you first visited,
        still works without a connection.
      </p>
      <LinkButton href="/" variant="primary">Go to the home page</LinkButton>
    </div>
  );
}
