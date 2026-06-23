import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getOwnedProject } from "@/lib/owner";

const schema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(1).max(160),
  body: z.string().max(3000).default(""),
  monitorId: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });

  const project = await getOwnedProject(parsed.data.projectId);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const incident = await prisma.incident.create({
    data: {
      projectId: project.id,
      monitorId: parsed.data.monitorId || null,
      title: parsed.data.title,
      status: "ONGOING",
      auto: false,
      updates: { create: { status: "INVESTIGATING", body: parsed.data.body || "We are investigating this issue." } },
    },
    include: { updates: true },
  });
  return NextResponse.json({ incident });
}
