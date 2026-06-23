import { NextResponse } from "next/server";
import { getOwnedMonitor } from "@/lib/owner";
import { runCheck } from "@/lib/monitor";

// Manual "Check now" trigger for a single monitor (owner only).
export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const monitor = await getOwnedMonitor(id);
  if (!monitor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (monitor.paused) return NextResponse.json({ error: "Monitor is paused." }, { status: 400 });

  const result = await runCheck(id);
  return NextResponse.json({ ok: true, result });
}
