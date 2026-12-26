type Props = {
  value: number;
  max?: number;
  tone?: "brand" | "success" | "danger" | "warning";
  className?: string;
  label?: string;
};

const tones = {
  brand: "from-brand to-accent",
  success: "from-emerald-500 to-teal-500",
  danger: "from-rose-500 to-red-600",
  warning: "from-amber-500 to-orange-500",
};

export function Progress({ value, max = 100, tone = "brand", className = "", label }: Props) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div
      className={`ui-progress ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Progress"}
    >
      <div
        className={`ui-progress-bar bg-gradient-to-r ${tones[tone]}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
