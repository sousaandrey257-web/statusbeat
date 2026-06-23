import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { dailyUptime, uptimePercent } from "@/lib/uptime";
import { getMonitorStatus, overallStatus } from "@/lib/statuses";
import { UptimeBar } from "@/components/UptimeBar";
import { formatDateTime, duration } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = await prisma.project.findUnique({ where: { slug } });
  if (!project) return { title: "Not found" };
  return { title: `${project.name} — Status`, description: project.description ?? `Status of ${project.name}.` };
}

export default async function StatusPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await prisma.project.findUnique({
    where: { slug },
    include: { monitors: { orderBy: { createdAt: "asc" } } },
  });
  if (!project) notFound();

  const accent = project.accentColor;
  const buckets = await Promise.all(project.monitors.map((m) => dailyUptime(m.id, 90)));
  const overall = overallStatus(project.monitors.filter((m) => !m.paused).map((m) => m.currentStatus));

  const incidents = await prisma.incident.findMany({
    where: { projectId: project.id },
    orderBy: { startedAt: "desc" },
    take: 15,
    include: { updates: { orderBy: { createdAt: "asc" } }, monitor: true },
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-3xl px-5 py-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg text-base font-bold text-white" style={{ backgroundColor: accent }}>
              {project.name.charAt(0).toUpperCase()}
            </span>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{project.name}</h1>
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-xl border p-4" style={{ borderColor: `${overall.color}40`, backgroundColor: `${overall.color}10` }}>
            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: overall.color }} />
            <span className="text-base font-semibold" style={{ color: overall.color }}>{overall.label}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 py-8">
        {/* Monitors */}
        <section className="rounded-2xl border border-slate-200 bg-white">
          {project.monitors.length === 0 ? (
            <div className="p-6 text-center text-slate-500">No monitors yet.</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {project.monitors.map((m, i) => {
                const s = getMonitorStatus(m.paused ? "PAUSED" : m.currentStatus);
                const pct = uptimePercent(buckets[i]);
                return (
                  <li key={m.id} className="p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                        <span className="font-semibold text-slate-900">{m.name}</span>
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        {m.lastResponseMs != null && !m.paused && (
                          <span className="text-slate-400">{m.lastResponseMs} ms</span>
                        )}
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>{s.label}</span>
                      </div>
                    </div>
                    <div className="mt-3">
                      <UptimeBar buckets={buckets[i]} />
                      <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
                        <span>90 days ago</span>
                        <span>{pct === null ? "No data yet" : `${pct}% uptime`}</span>
                        <span>Today</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Incidents */}
        <section className="mt-10">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Incident history</h2>
          {incidents.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
              No incidents reported. 🎉
            </div>
          ) : (
            <ul className="space-y-5">
              {incidents.map((inc) => {
                const resolved = inc.status === "RESOLVED";
                return (
                  <li key={inc.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-semibold text-slate-900">{inc.title}</h3>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${resolved ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                        {resolved ? "Resolved" : "Ongoing"}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {formatDateTime(inc.startedAt)}
                      {resolved && inc.resolvedAt ? ` · lasted ${duration(inc.startedAt, inc.resolvedAt)}` : ""}
                    </div>
                    {inc.updates.length > 0 && (
                      <ul className="mt-4 space-y-3 border-l-2 border-slate-100 pl-4">
                        {inc.updates.map((u) => (
                          <li key={u.id}>
                            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{u.status.replace("_", " ")}</div>
                            <p className="text-sm text-slate-700">{u.body}</p>
                            <div className="text-xs text-slate-400">{formatDateTime(u.createdAt)}</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <footer className="py-10 text-center text-xs text-slate-400">
          Powered by Statusbeat
        </footer>
      </main>
    </div>
  );
}
