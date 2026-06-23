import "server-only";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** Returns the project if it exists AND belongs to the current user, else null. */
export async function getOwnedProject(projectId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project || project.userId !== user.id) return null;
  return project;
}

/** Returns the monitor (with its project) if owned by the current user, else null. */
export async function getOwnedMonitor(monitorId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
    include: { project: { include: { user: true } } },
  });
  if (!monitor || monitor.project.userId !== user.id) return null;
  return monitor;
}
