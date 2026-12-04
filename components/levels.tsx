import clsx from "clsx";
import { levelColor, levelText } from "@/lib/bookr";

export function LevelBadge({ level }: { level: number | null }) {
  if (!level) return <span className="text-foreground-muted">-</span>;
  return (
    <span className="tabular inline-flex h-5 min-w-[28px] items-center justify-center rounded px-1.5 text-[11px] font-medium"
      style={{ background: levelColor(level), color: levelText(level) }}>
      L{level}
    </span>
  );
}

/** 레벨 분포 막대. levels = [미확인, L1..L9] */
export function LevelBar({ levels, className }: { levels: number[]; className?: string }) {
  const total = levels.reduce((a, b) => a + b, 0);
  if (!total) return <div className={clsx("h-2 rounded-full bg-surface-300", className)} />;
  const parts = [...levels.slice(1).map((n, i) => ({ lv: i + 1, n })), { lv: 0, n: levels[0] }].filter((p) => p.n > 0);
  return (
    <div className={clsx("flex h-2 gap-px overflow-hidden rounded-full", className)}
      title={parts.map((p) => `${p.lv ? `L${p.lv}` : "미확인"} ${p.n}권`).join(", ")}>
      {parts.map((p) => (
        <span key={p.lv} style={{ flexGrow: p.n, background: levelColor(p.lv || null) }} />
      ))}
    </div>
  );
}

export function LevelLegend({ levels, className }: { levels: number[]; className?: string }) {
  const total = levels.reduce((a, b) => a + b, 0);
  if (!total) return null;
  return (
    <ul className={clsx("flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-foreground-light", className)}>
      {levels.slice(1).map((n, i) => n > 0 && (
        <li key={i} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: levelColor(i + 1) }} />
          L{i + 1}
          <span className="tabular text-foreground-lighter">{n}권 ({Math.round((n / total) * 100)}%)</span>
        </li>
      ))}
      {levels[0] > 0 && (
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: levelColor(null) }} />
          미확인 <span className="tabular text-foreground-lighter">{levels[0]}권</span>
        </li>
      )}
    </ul>
  );
}
