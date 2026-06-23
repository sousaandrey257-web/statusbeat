import { NextResponse } from "next/server";
import { runDueChecks } from "@/lib/monitor";

export const runtime = "nodejs";
export const maxDuration = 60;

// Monitoring tick. Call from a scheduler (e.g. Vercel Cron) every minute:
//   GET /api/cron/check?key=<CRON_SECRET>
// Also accepts `Authorization: Bearer <CRON_SECRET>`.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = new URL(req.url);
  const provided =
    url.searchParams.get("key") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";

  if (!secret || provided !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ran } = await runDueChecks();
  return NextResponse.json({ ok: true, ran });
}
