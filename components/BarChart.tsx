"use client";
import { useEffect, useRef, useState } from "react";

type Bar = { key: string; label: string; tip: string; n: number };

/** 세로 막대 그래프 (HTML). 칸이 좁으면 라벨을 건너뛰어 표시 */
export function BarChart({ data, height = 160 }: { data: Bar[]; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!data.length) return <div className="flex h-40 items-center justify-center text-sm text-foreground-lighter">기록 없음</div>;

  const max = Math.max(1, ...data.map((d) => d.n));
  const step = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(w / 44))));
  const ticks = [max, Math.round(max / 2)].filter((v, i, a) => v > 0 && a.indexOf(v) === i);
  const h = hover !== null ? data[hover] : null;

  return (
    <div ref={ref} className="relative">
      <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height }}>
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 border-t border-dashed border-border-muted" style={{ top: `${(1 - t / max) * 100}%` }}>
            <span className="tabular absolute -top-2 right-0 pl-1 text-[11px] leading-none text-foreground-muted">{t}</span>
          </div>
        ))}
      </div>
      <div className="relative flex items-end gap-[2px] pr-6" style={{ height }} onMouseLeave={() => setHover(null)}>
        {data.map((d, i) => (
          <div key={d.key} className="flex h-full min-w-0 flex-1 items-end" onMouseEnter={() => setHover(i)}>
            <div className={`w-full rounded-t-[3px] transition-colors ${hover === i ? "bg-brand-hover" : "bg-brand"}`}
              style={{ height: d.n ? `${Math.max(2, (d.n / max) * 100)}%` : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[2px] pr-6">
        {data.map((d, i) => (
          <span key={d.key} className="tabular min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[11px] text-foreground-lighter">
            {i % step === 0 ? d.label : ""}
          </span>
        ))}
      </div>
      <p className="tabular mt-2 h-4 text-xs text-foreground-light">{h ? `${h.tip} ${h.n}권` : ""}</p>
    </div>
  );
}
