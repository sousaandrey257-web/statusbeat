import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getOwnedProject } from "@/lib/owner";
import { getPlan } from "@/lib/plans";

const schema = z.object({
  projectId: z.string().min(1),
  name: z.string().min(1).max(80),
  url: z.string().url().max(500),
  method: z.enum(["GET", "HEAD"]).default("GET"),
  intervalSeconds: z.number().int().min(60).max(86400).default(300),
  expectedStatus: z.number().int().min(100).max(599).default(200),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input." }, { status: 400 });
  }
  const data = parsed.data;

  const project = await getOwnedProject(data.projectId);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const plan = getPlan(user.plan);
  const count = await prisma.monitor.count({ where: { projectId: data.projectId } });
  if (count >= plan.maxMonitors) {
    return NextResponse.json({ error: `Your plan allows up to ${plan.maxMonitors} monitors.` }, { status: 403 });
  }
  const interval = Math.max(plan.minIntervalSeconds, data.intervalSeconds);

  const monitor = await prisma.monitor.create({
    data: {
      projectId: data.projectId,
      name: data.name,
      url: data.url,
      method: data.method,
      intervalSeconds: interval,
      expectedStatus: data.expectedStatus,
    },
  });
  return NextResponse.json({ monitor });
}
