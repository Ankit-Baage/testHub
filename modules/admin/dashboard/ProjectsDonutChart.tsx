import type { ProjectStatusSlice } from "@/lib/data/dashboard";

const COLORS: Record<ProjectStatusSlice["status"], { stroke: string; dot: string; text: string; soft: string }> = {
  COMPLETED: { stroke: "#10b981", dot: "bg-emerald-500", text: "text-emerald-700", soft: "bg-emerald-50" },
  IN_PROGRESS: { stroke: "#f59e0b", dot: "bg-amber-500", text: "text-amber-700", soft: "bg-amber-50" },
  NOT_STARTED: { stroke: "#94a3b8", dot: "bg-slate-400", text: "text-slate-600", soft: "bg-slate-100" },
};

export function ProjectsDonutChart({
  slices,
  total,
}: {
  slices: ProjectStatusSlice[];
  total: number;
}) {
  const size = 180;
  const stroke = 22;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(total, 0);

  let offset = 0;
  const segments = slices.map((slice) => {
    const length = safeTotal > 0 ? (slice.count / safeTotal) * circumference : (slice.status === "NOT_STARTED" ? circumference : 0);
    const segment = { ...slice, length, offset, color: COLORS[slice.status] };
    offset += length;
    return segment;
  });

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-8">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
          {safeTotal > 0 ? (
            segments.map((segment) =>
              segment.length > 0 ? (
                <circle
                  key={segment.status}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={segment.color.stroke}
                  strokeWidth={stroke}
                  strokeDasharray={`${segment.length} ${circumference - segment.length}`}
                  strokeDashoffset={-segment.offset}
                  strokeLinecap="butt"
                >
                  <title>{`${segment.label}: ${segment.count}`}</title>
                </circle>
              ) : null,
            )
          ) : (
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#cbd5e1" strokeWidth={stroke} />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold tabular-nums text-ink">{total}</span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Projects</span>
        </div>
      </div>

      <div className="w-full min-w-0 flex-1 space-y-3">
        {slices.map((slice) => {
          const color = COLORS[slice.status];
          const pct = safeTotal > 0 ? Math.round((slice.count / safeTotal) * 100) : 0;
          return (
            <div key={slice.status} className="flex items-center gap-3">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color.dot}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-ink">{slice.label}</span>
                  <span className="text-sm font-semibold tabular-nums text-ink">
                    {slice.count} <span className="font-normal text-muted">({pct}%)</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${color.dot}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
