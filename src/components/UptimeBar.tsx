import type { DayBucket } from "@/lib/uptime";

function color(b: DayBucket): string {
  if (b.ratio === null) return "#e2e8f0"; // no data
  if (b.ratio >= 0.999) return "#10b981";
  if (b.ratio >= 0.95) return "#f59e0b";
  return "#ef4444";
}

function title(b: DayBucket): string {
  if (b.ratio === null) return `${b.date} · no data`;
  return `${b.date} · ${(b.ratio * 100).toFixed(2)}% (${b.ok}/${b.total})`;
}

export function UptimeBar({ buckets }: { buckets: DayBucket[] }) {
  return (
    <div className="flex items-end gap-[2px]" style={{ height: 34 }}>
      {buckets.map((b) => (
        <div
          key={b.date}
          title={title(b)}
          className="flex-1 rounded-[2px]"
          style={{ height: "100%", backgroundColor: color(b), minWidth: 2 }}
        />
      ))}
    </div>
  );
}
