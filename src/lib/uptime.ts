import "server-only";
import { prisma } from "@/lib/db";

export interface DayBucket {
  date: string; // YYYY-MM-DD
  total: number;
  ok: number;
  ratio: number | null; // null = no data
}

/** Per-day uptime buckets for the last `days` days (oldest first). */
export async function dailyUptime(monitorId: string, days = 90): Promise<DayBucket[]> {
  const since = new Date(Date.now() - (days - 1) * 86_400_000);
  since.setUTCHours(0, 0, 0, 0);
  const checks = await prisma.check.findMany({
    where: { monitorId, createdAt: { gte: since } },
    select: { ok: true, createdAt: true },
  });

  const map = new Map<string, { total: number; ok: number }>();
  for (const c of checks) {
    const key = c.createdAt.toISOString().slice(0, 10);
    const b = map.get(key) ?? { total: 0, ok: 0 };
    b.total += 1;
    if (c.ok) b.ok += 1;
    map.set(key, b);
  }

  const out: DayBucket[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    const b = map.get(d);
    out.push({ date: d, total: b?.total ?? 0, ok: b?.ok ?? 0, ratio: b ? b.ok / b.total : null });
  }
  return out;
}

/** Overall uptime percentage over a window. */
export function uptimePercent(buckets: DayBucket[]): number | null {
  let total = 0;
  let ok = 0;
  for (const b of buckets) {
    total += b.total;
    ok += b.ok;
  }
  if (total === 0) return null;
  return Math.round((ok / total) * 10000) / 100;
}
