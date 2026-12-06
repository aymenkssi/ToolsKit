import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { Showcase } from "./showcase";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getT();
  return { title: tr("Design system"), robots: { index: false } };
}

export default function DesignPage() {
  return <Showcase />;
}
