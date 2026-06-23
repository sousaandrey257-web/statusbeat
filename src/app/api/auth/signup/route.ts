import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { slugify, shortSuffix } from "@/lib/utils";

const schema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
  name: z.string().max(120).optional(),
  company: z.string().max(120).optional(),
});

async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base) || "status";
  let slug = root;
  while (await prisma.project.findUnique({ where: { slug } })) slug = `${root}-${shortSuffix()}`;
  return slug;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input." }, { status: 400 });
  }
  const { email, password, name, company } = parsed.data;

  if (await prisma.user.findUnique({ where: { email: email.toLowerCase() } })) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: { email: email.toLowerCase(), name: name || null, passwordHash },
  });

  const pageName = company || "My Status Page";
  await prisma.project.create({
    data: {
      userId: user.id,
      name: pageName,
      slug: await uniqueSlug(pageName),
      description: "Current status of our services.",
    },
  });

  await createSession(user.id);
  return NextResponse.json({ ok: true });
}
