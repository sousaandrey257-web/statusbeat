// Monitor status presentation metadata.

export type MonitorStatus = "UP" | "DOWN" | "PAUSED" | "UNKNOWN";

export interface StatusMeta {
  id: MonitorStatus;
  label: string;
  color: string;
  bg: string;
  text: string;
}

export const MONITOR_STATUS: Record<MonitorStatus, StatusMeta> = {
  UP: { id: "UP", label: "Operational", color: "#10b981", bg: "bg-emerald-100", text: "text-emerald-700" },
  DOWN: { id: "DOWN", label: "Down", color: "#ef4444", bg: "bg-red-100", text: "text-red-700" },
  PAUSED: { id: "PAUSED", label: "Paused", color: "#94a3b8", bg: "bg-slate-100", text: "text-slate-600" },
  UNKNOWN: { id: "UNKNOWN", label: "Pending", color: "#cbd5e1", bg: "bg-slate-100", text: "text-slate-500" },
};

export function getMonitorStatus(id: string): StatusMeta {
  return MONITOR_STATUS[(id as MonitorStatus)] ?? MONITOR_STATUS.UNKNOWN;
}

/** Overall page status from a set of monitor statuses. */
export function overallStatus(statuses: string[]): { label: string; color: string } {
  if (statuses.length === 0) return { label: "No monitors yet", color: "#94a3b8" };
  if (statuses.some((s) => s === "DOWN")) return { label: "Some systems are down", color: "#ef4444" };
  if (statuses.every((s) => s === "UP")) return { label: "All systems operational", color: "#10b981" };
  return { label: "Partial data", color: "#f59e0b" };
}
