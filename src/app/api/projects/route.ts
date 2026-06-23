import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import { slugify, shortSuffix } from "@/lib/utils";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { monitors: true } } },
  });
  return NextResponse.json({ projects });
}

const schema = z.object({ name: z.string().min(1).max(80) });

async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base) || "status";
  let slug = root;
  while (await prisma.project.findUnique({ where: { slug } })) slug = `${root}-${shortSuffix()}`;
  return slug;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const plan = getPlan(user.plan);
  const count = await prisma.project.count({ where: { userId: user.id } });
  if (count >= plan.maxProjects) {
    return NextResponse.json({ error: `Your plan allows up to ${plan.maxProjects} status page(s).` }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Name is required." }, { status: 400 });

  const project = await prisma.project.create({
    data: { userId: user.id, name: parsed.data.name, slug: await uniqueSlug(parsed.data.name) },
  });
  return NextResponse.json({ project });
}
