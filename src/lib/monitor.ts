import "server-only";
import { prisma } from "@/lib/db";
import { getPlan } from "@/lib/plans";
import { emailEnabled, sendEmail } from "@/lib/email";

// Number of consecutive failures before an incident is opened.
const FAILURE_THRESHOLD = 2;
const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export interface CheckResult {
  ok: boolean;
  statusCode: number | null;
  responseMs: number;
  error: string | null;
}

type MonitorRow = {
  id: string;
  url: string;
  method: string;
  expectedStatus: number;
  timeoutMs: number;
};

/** Perform a single HTTP check against a monitor's URL. */
export async function checkOnce(m: MonitorRow): Promise<CheckResult> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), m.timeoutMs);
  try {
    const res = await fetch(m.url, {
      method: m.method === "HEAD" ? "HEAD" : "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "Statusbeat/1.0 (+uptime monitor)" },
    });
    const responseMs = Date.now() - start;
    const ok = res.status === m.expectedStatus || (m.expectedStatus === 200 && res.ok);
    return { ok, statusCode: res.status, responseMs, error: ok ? null : `Unexpected status ${res.status}` };
  } catch (err) {
    const responseMs = Date.now() - start;
    const error = err instanceof Error && err.name === "AbortError" ? "Timeout" : "Request failed";
    return { ok: false, statusCode: null, responseMs, error };
  } finally {
    clearTimeout(timer);
  }
}

/** Run a check for one monitor id, persist the result and handle incidents. */
export async function runCheck(monitorId: string): Promise<CheckResult | null> {
  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
    include: { project: { include: { user: true } } },
  });
  if (!monitor || monitor.paused) return null;

  const result = await checkOnce(monitor);

  await prisma.check.create({
    data: {
      monitorId: monitor.id,
      ok: result.ok,
      statusCode: result.statusCode,
      responseMs: result.responseMs,
      error: result.error,
    },
  });

  const newStreak = result.ok ? 0 : monitor.failingStreak + 1;
  const newStatus = result.ok ? "UP" : newStreak >= FAILURE_THRESHOLD ? "DOWN" : monitor.currentStatus === "DOWN" ? "DOWN" : "UP";

  await prisma.monitor.update({
    where: { id: monitor.id },
    data: {
      currentStatus: newStatus,
      failingStreak: newStreak,
      lastCheckedAt: new Date(),
      lastResponseMs: result.responseMs,
    },
  });

  // Incident transitions.
  const wasDown = monitor.currentStatus === "DOWN";
  const isDown = newStatus === "DOWN";
  if (isDown && !wasDown) {
    await openIncident(monitor.id, monitor.projectId, monitor.name, monitor.project.user.email, monitor.project.user.plan);
  } else if (!isDown && wasDown) {
    await resolveIncident(monitor.id, monitor.name, monitor.project.user.email, monitor.project.user.plan);
  }

  return result;
}

async function openIncident(monitorId: string, projectId: string, name: string, email: string, plan: string) {
  const existing = await prisma.incident.findFirst({
    where: { monitorId, status: "ONGOING", auto: true },
  });
  if (existing) return;
  await prisma.incident.create({
    data: {
      projectId,
      monitorId,
      title: `${name} is down`,
      status: "ONGOING",
      auto: true,
      updates: { create: { status: "INVESTIGATING", body: `Automated monitoring detected that ${name} is not responding as expected.` } },
    },
  });
  if (getPlan(plan).alerts && emailEnabled()) {
    sendEmail({
      to: email,
      subject: `🔴 ${name} is down`,
      html: `<p><strong>${name}</strong> appears to be down.</p><p><a href="${appUrl}/dashboard">Open dashboard →</a></p>`,
    }).catch(() => {});
  }
}

async function resolveIncident(monitorId: string, name: string, email: string, plan: string) {
  const ongoing = await prisma.incident.findFirst({
    where: { monitorId, status: "ONGOING", auto: true },
  });
  if (!ongoing) return;
  await prisma.incident.update({
    where: { id: ongoing.id },
    data: {
      status: "RESOLVED",
      resolvedAt: new Date(),
      updates: { create: { status: "RESOLVED", body: `${name} is responding normally again.` } },
    },
  });
  if (getPlan(plan).alerts && emailEnabled()) {
    sendEmail({
      to: email,
      subject: `🟢 ${name} is back up`,
      html: `<p><strong>${name}</strong> is operational again.</p>`,
    }).catch(() => {});
  }
}

/** Run all monitors that are due for a check. Returns how many ran. */
export async function runDueChecks(): Promise<{ ran: number }> {
  const monitors = await prisma.monitor.findMany({ where: { paused: false } });
  const now = Date.now();
  const due = monitors.filter((m) => {
    if (!m.lastCheckedAt) return true;
    return now - new Date(m.lastCheckedAt).getTime() >= m.intervalSeconds * 1000;
  });

  // Run with limited concurrency.
  const CONCURRENCY = 8;
  let ran = 0;
  for (let i = 0; i < due.length; i += CONCURRENCY) {
    const batch = due.slice(i, i + CONCURRENCY);
    await Promise.all(batch.map((m) => runCheck(m.id).then(() => { ran++; }).catch(() => {})));
  }
  return { ran };
}
