import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getOwnedMonitor } from "@/lib/owner";
import { getPlan } from "@/lib/plans";

const schema = z.object({
  name: z.string().min(1).max(80).optional(),
  url: z.string().url().max(500).optional(),
  method: z.enum(["GET", "HEAD"]).optional(),
  intervalSeconds: z.number().int().min(60).max(86400).optional(),
  expectedStatus: z.number().int().min(100).max(599).optional(),
  paused: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const monitor = await getOwnedMonitor(id);
  if (!monitor) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });

  const d = { ...parsed.data };
  if (d.intervalSeconds) {
    const plan = getPlan(monitor.project.user?.plan);
    d.intervalSeconds = Math.max(plan.minIntervalSeconds, d.intervalSeconds);
  }
  // Pausing/unpausing also reflects in currentStatus.
  const currentStatus =
    d.paused === true ? "PAUSED" : d.paused === false ? "UNKNOWN" : undefined;

  const updated = await prisma.monitor.update({
    where: { id },
    data: { ...d, ...(currentStatus ? { currentStatus, failingStreak: 0 } : {}) },
  });
  return NextResponse.json({ monitor: updated });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const monitor = await getOwnedMonitor(id);
  if (!monitor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.monitor.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
