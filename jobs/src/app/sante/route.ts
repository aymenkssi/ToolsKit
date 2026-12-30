import { db } from "@/lib/db.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await (await db()).command({ ping: 1 });
    return new Response("ok");
  } catch {
    return new Response("base de données injoignable", { status: 503 });
  }
}
