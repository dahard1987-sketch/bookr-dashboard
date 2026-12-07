"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chip } from "./ui";
import { useStored } from "@/lib/hooks";
import { addDays, parseYmd, todayKst, ymd } from "@/lib/bookr";

export type Grain = "day" | "week" | "month";
const GRAINS: { value: Grain; label: string }[] = [
  { value: "day", label: "일별" },
  { value: "week", label: "주별" },
  { value: "month", label: "월별" },
];
const DAY = ["일", "월", "화", "수", "목", "금", "토"];

/** 날짜 목록(한 건에 날짜 하나)을 일별, 주별(월요일 시작), 월별로 묶음. 빈 칸도 0으로 채움 */
function bucket(dates: string[], span: [string, string], grain: Grain) {
  const keyOf = (d: string) => {
    if (grain === "day") return d;
    if (grain === "month") return d.slice(0, 7);
    const x = parseYmd(d);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return ymd(x);
  };
  const m = new Map<string, number>();
  for (const d of dates) if (d >= span[0] && d <= span[1]) m.set(keyOf(d), (m.get(keyOf(d)) ?? 0) + 1);
  const out: { key: string; label: string; tip: string; n: number }[] = [];
  const seen = new Set<string>();
  for (let d = span[0]; d <= span[1]; d = addDays(d, 1)) {
    const k = keyOf(d);
    if (seen.has(k)) continue;
    seen.add(k);
    const x = parseYmd(grain === "month" ? `${k}-01` : k);
    const label = grain === "month" ? `${x.getMonth() + 1}월` : `${x.getMonth() + 1}/${x.getDate()}`;
    const e = parseYmd(addDays(k, 6));
    const tip = grain === "month" ? `${x.getFullYear()}년 ${x.getMonth() + 1}월`
      : grain === "week" ? `${x.getMonth() + 1}월 ${x.getDate()}일-${e.getMonth() + 1}월 ${e.getDate()}일`
      : `${x.getMonth() + 1}월 ${x.getDate()}일 (${DAY[x.getDay()]})`;
    out.push({ key: k, label, tip, n: m.get(k) ?? 0 });
  }
  return out;
}

const niceMax = (v: number) => {
  if (v <= 4) return Math.max(1, v);
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((f) => f * p).find((x) => x >= v) ?? v;
};

/** 꺾은선 그래프 + 일별/주별/월별 선택. range가 없으면 첫 기록부터 오늘까지 */
export function TrendChart({ dates, range, storageKey, unit = "건", height = 180 }: {
  dates: string[]; range: [string, string] | null; storageKey: string; unit?: string; height?: number;
}) {
  const today = todayKst();
  const span: [string, string] | null = useMemo(() => {
    if (range) return [range[0], range[1] > today ? today : range[1]];
    if (!dates.length) return null;
    return [dates.reduce((a, b) => (a < b ? a : b)), today];
  }, [range?.[0], range?.[1], dates, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = span ? Math.round((+parseYmd(span[1]) - +parseYmd(span[0])) / 864e5) + 1 : 0;
  const auto: Grain = days <= 31 ? "day" : days <= 120 ? "week" : "month";
  const [stored, setStored] = useStored<Grain | "">(storageKey, "");
  const grain: Grain = stored || auto;
  const data = useMemo(() => (span ? bucket(dates, span, grain) : []), [dates, span?.[0], span?.[1], grain]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const padL = 4, padR = 34, padT = 8, padB = 22;
  const iw = Math.max(10, w - padL - padR), ih = height - padT - padB;
  const max = niceMax(Math.max(0, ...data.map((d) => d.n)));
  const x = (i: number) => padL + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => padT + ih - (v / max) * ih;
  const path = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.n).toFixed(1)}`).join("");
  const area = data.length ? `${path}L${x(data.length - 1).toFixed(1)},${padT + ih}L${x(0).toFixed(1)},${padT + ih}Z` : "";
  const step = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(iw / 48))));
  const h = hover !== null ? data[hover] : null;
  const total = data.reduce((a, d) => a + d.n, 0);

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!data.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left - padL;
    const i = data.length <= 1 ? 0 : Math.round((px / iw) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {GRAINS.map((g) => <Chip key={g.value} selected={grain === g.value} onClick={() => setStored(g.value)}>{g.label}</Chip>)}
        <span className="tabular ml-auto text-xs text-foreground-light">합계 {total.toLocaleString()}{unit}</span>
      </div>
      <div ref={ref} className="relative">
        {!data.length ? (
          <div className="flex items-center justify-center text-sm text-foreground-lighter" style={{ height }}>기록 없음</div>
        ) : (
          <svg width={w} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)} className="block">
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={padL} x2={padL + iw} y1={y(max * f)} y2={y(max * f)} stroke="rgb(var(--border-muted))" strokeDasharray={f ? "3 3" : undefined} />
                <text x={w - 2} y={y(max * f) + 4} textAnchor="end" fontSize="11" fill="rgb(var(--foreground-muted))" className="tabular">{Math.round(max * f)}</text>
              </g>
            ))}
            <path d={area} fill="rgb(var(--brand))" opacity="0.08" />
            <path d={path} fill="none" stroke="rgb(var(--brand))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {data.length <= 40 && data.map((d, i) => <circle key={d.key} cx={x(i)} cy={y(d.n)} r={hover === i ? 4 : 2.5} fill="rgb(var(--brand))" />)}
            {hover !== null && data.length > 40 && <circle cx={x(hover)} cy={y(data[hover].n)} r={4} fill="rgb(var(--brand))" />}
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + ih} stroke="rgb(var(--border-strong))" />}
            {data.map((d, i) => (i % step === 0 || i === data.length - 1) && (i === data.length - 1 ? (data.length - 1) % step === 0 || data.length - 1 - Math.floor((data.length - 1) / step) * step >= step / 2 : true) ? (
              <text key={d.key} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} fontSize="11" fill="rgb(var(--foreground-lighter))" className="tabular">{d.label}</text>
            ) : null)}
          </svg>
        )}
        {h && hover !== null && (
          <div className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border bg-background-alternative px-2.5 py-1.5 text-xs shadow-overlay"
            style={{ left: Math.min(Math.max(x(hover), 70), w - 70), top: Math.max(0, y(h.n) - 48), transform: "translateX(-50%)" }}>
            <span className="text-foreground-light">{h.tip}</span> <span className="tabular font-medium text-foreground">{h.n.toLocaleString()}{unit}</span>
          </div>
        )}
      </div>
      {grain === "day" && span && <Weekdays dates={dates} span={span} unit={unit} />}
    </div>
  );
}

/** 일별 보기에서 요일별 합계와 평균 */
function Weekdays({ dates, span, unit }: { dates: string[]; span: [string, string]; unit: string }) {
  const rows = useMemo(() => {
    const total = Array(7).fill(0), count = Array(7).fill(0);
    for (let d = span[0]; d <= span[1]; d = addDays(d, 1)) count[parseYmd(d).getDay()]++;
    for (const d of dates) if (d >= span[0] && d <= span[1]) total[parseYmd(d).getDay()]++;
    return [1, 2, 3, 4, 5, 6, 0].map((i) => ({ day: DAY[i], total: total[i], avg: count[i] ? total[i] / count[i] : 0 }));
  }, [dates, span]);
  const max = Math.max(...rows.map((r) => r.avg));
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="mt-5 border-t pt-4">
      <div className="mb-2 flex items-center text-xs text-foreground-light">
        <span>요일별 하루 평균</span>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {rows.map((r, i) => (
          <div key={r.day} className="relative flex flex-col items-center gap-1" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="tabular text-xs text-foreground-light">{r.avg ? r.avg.toFixed(1) : "0"}</span>
            <div className="flex h-16 w-full items-end justify-center">
              <div className={`w-full max-w-[36px] rounded-t-sm ${max && r.avg === max ? "bg-brand" : "bg-brand/35"}`}
                style={{ height: max ? `${Math.max(2, (r.avg / max) * 100)}%` : "2px" }} />
            </div>
            <span className={`text-xs ${max && r.avg === max ? "font-medium text-foreground" : "text-foreground-lighter"}`}>{r.day}</span>
            {hover === i && (
              <div className="pointer-events-none absolute -top-9 z-10 whitespace-nowrap rounded-md border bg-background-alternative px-2.5 py-1.5 text-xs shadow-overlay">
                <span className="text-foreground-light">{r.day}요일 합계</span> <span className="tabular font-medium text-foreground">{r.total.toLocaleString()}{unit}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
