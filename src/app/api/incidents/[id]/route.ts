import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getOwnedProject } from "@/lib/owner";

const schema = z.object({
  // Add a status update to the incident timeline.
  update: z
    .object({
      status: z.enum(["INVESTIGATING", "IDENTIFIED", "MONITORING", "RESOLVED"]),
      body: z.string().min(1).max(3000),
    })
    .optional(),
  // Resolve the incident.
  resolve: z.boolean().optional(),
});

async function ownedIncident(id: string) {
  const incident = await prisma.incident.findUnique({ where: { id } });
  if (!incident) return null;
  const project = await getOwnedProject(incident.projectId);
  if (!project) return null;
  return incident;
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const incident = await ownedIncident(id);
  if (!incident) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });

  if (parsed.data.update) {
    await prisma.incidentUpdate.create({
      data: { incidentId: id, status: parsed.data.update.status, body: parsed.data.update.body },
    });
  }

  const resolve = parsed.data.resolve || parsed.data.update?.status === "RESOLVED";
  if (resolve) {
    await prisma.incident.update({
      where: { id },
      data: { status: "RESOLVED", resolvedAt: new Date() },
    });
  }

  const updated = await prisma.incident.findUnique({ where: { id }, include: { updates: { orderBy: { createdAt: "asc" } } } });
  return NextResponse.json({ incident: updated });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const incident = await ownedIncident(id);
  if (!incident) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.incident.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
