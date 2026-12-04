"use client";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Download, RefreshCw, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { Button, Card, CardHeader, Chip, EmptyState, Input, PageContainer, Select, Table } from "@/components/ui";
import { LevelBadge, LevelBar, LevelLegend } from "@/components/levels";
import { BarChart } from "@/components/BarChart";
import { StudentPanel } from "./StudentPanel";
import {
  BData, Period, PERIODS, Summary, addDays, dailyCounts, downloadCsv, fmtMinutes, inRange, kstDateTime,
  mdLabel, monthlyCounts, parseYmd, periodRange, readDate, shortDate, summarize, todayKst, ymd,
} from "@/lib/bookr";

const NO_CLASS = "(반 없음)";
type SortKey = "name" | "class" | "done" | "atLeast" | "doneAll" | "level" | "maxLevel" | "minutes" | "last";

/** 조회 조건은 이 브라우저에만 기억 */
function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(init);
  useEffect(() => {
    try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {}
  }, [key]);
  const set = (x: T) => { setV(x); try { localStorage.setItem(key, JSON.stringify(x)); } catch {} };
  return [v, set] as const;
}

export default function ReadingPage() {
  return <Shell page="독서 기록">{(d, reload) => <Reading data={d} reload={reload} />}</Shell>;
}

function Reading({ data, reload }: { data: BData; reload: () => Promise<void> }) {
  const [loading, setLoading] = useState(false);
  const [threshold, setThreshold] = useStored("bookr.threshold", 3);
  const [klass, setKlass] = useStored("bookr.class", "");
  const [period, setPeriod] = useStored<Period>("bookr.period", "30d");
  const [from, setFrom] = useStored("bookr.from", "");
  const [to, setTo] = useStored("bookr.to", "");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "done", desc: true });
  const [open, setOpen] = useState<Summary | null>(null);

  const load = async () => { setLoading(true); await reload().catch(() => {}); setLoading(false); };

  const range = periodRange(period, from, to);
  const classes = useMemo(() => {
    const s = new Set((data?.students ?? []).map((x) => x.class_name ?? NO_CLASS));
    return [...s].sort((a, b) => (a === NO_CLASS ? 1 : b === NO_CLASS ? -1 : a.localeCompare(b, "ko")));
  }, [data]);

  const students = useMemo(
    () => (data?.students ?? []).filter((s) => !klass || (s.class_name ?? NO_CLASS) === klass),
    [data, klass],
  );
  const ids = useMemo(() => new Set(students.map((s) => s.bookr_id)), [students]);
  const reads = useMemo(() => (data?.reads ?? []).filter((r) => ids.has(r.bookr_id)), [data, ids]);
  const rows = useMemo(() => summarize(students, reads, range, threshold), [students, reads, range?.[0], range?.[1], threshold]); // eslint-disable-line react-hooks/exhaustive-deps

  // 같은 길이의 직전 기간
  const prevRange: [string, string] | null = range && period !== "all"
    ? (() => { const len = Math.round((+parseYmd(range[1]) - +parseYmd(range[0])) / 864e5) + 1; return [addDays(range[0], -len), addDays(range[0], -1)]; })()
    : null;
  const prevDone = useMemo(
    () => (prevRange ? reads.filter((r) => r.status === "completed" && inRange(readDate(r), prevRange)).length : null),
    [reads, prevRange?.[0], prevRange?.[1]], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const total = rows.reduce((a, r) => a + r.done, 0);
  const readers = rows.filter((r) => r.done > 0).length;
  const minutes = rows.reduce((a, r) => a + r.minutes, 0);
  const atLeastTotal = rows.reduce((a, r) => a + r.atLeast, 0);
  const levelSum = rows.reduce((a, r) => a.map((v, i) => v + r.levels[i]), Array(10).fill(0) as number[]);

  const chart = useMemo(() => {
    if (!reads.length) return [];
    const span = range ?? (() => {
      const dates = reads.map(readDate).filter(Boolean) as string[];
      return [dates.reduce((a, b) => (a < b ? a : b)), todayKst()] as [string, string];
    })();
    const days = Math.round((+parseYmd(span[1]) - +parseYmd(span[0])) / 864e5) + 1;
    if (days <= 62) return dailyCounts(reads, span).map((d) => ({ key: d.date, label: shortDate(d.date), tip: mdLabel(d.date), n: d.n }));
    return monthlyCounts(reads.filter((r) => inRange(readDate(r), span)))
      .map((m) => ({ key: m.month, label: `${+m.month.slice(5)}월`, tip: `${m.month.slice(0, 4)}년 ${+m.month.slice(5)}월`, n: m.n }));
  }, [reads, range?.[0], range?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    const list = rows.filter((r) => !k || r.student.name.toLowerCase().includes(k));
    const val = (r: Summary): string | number => {
      switch (sort.key) {
        case "name": return r.student.name;
        case "class": return r.student.class_name ?? "";
        case "level": return r.mainLevel ?? 0;
        case "maxLevel": return r.maxLevel ?? 0;
        case "last": return r.last ?? "";
        default: return r[sort.key];
      }
    };
    return list.sort((a, b) => {
      const x = val(a), y = val(b);
      const c = typeof x === "number" ? x - (y as number) : String(x).localeCompare(String(y), "ko");
      return sort.desc ? -c : c;
    });
  }, [rows, q, sort]);

  const rangeLabel = range ? `${range[0]} - ${range[1]}` : "전체 기간";

  const exportCsv = () =>
    downloadCsv(`독서기록_${klass || "전체"}_${range ? range.join("_") : "전체"}.csv`,
      ["학생", "반", "기간 완료", `L${threshold} 이상`, "중복 제외", "전체 완료", "주 레벨", "최고 레벨", ...Array.from({ length: 9 }, (_, i) => `L${i + 1}`), "레벨 미확인", "읽은 시간(분)", "마지막 완료"],
      shown.map((r) => [r.student.name, r.student.class_name, r.done, r.atLeast, r.unique, r.doneAll, r.mainLevel, r.maxLevel, ...r.levels.slice(1), r.levels[0], r.minutes, r.last]));

  const th = (key: SortKey, label: string, right?: boolean) => (
    <th className={right ? "!text-right" : undefined}>
      <button onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : key !== "name" && key !== "class" })}
        className={clsx("inline-flex items-center gap-1 hover:text-foreground", sort.key === key && "text-foreground")}>
        {label}
        {sort.key === key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
      </button>
    </th>
  );

  return (
    <>
      <div className="border-b bg-background">
        <PageContainer className="flex flex-col gap-3 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={klass} onChange={(e) => setKlass(e.target.value)} className="w-auto min-w-[200px]" aria-label="반">
              <option value="">전체 반</option>
              {classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select value={threshold} onChange={(e) => setThreshold(+e.target.value)} className="w-auto" aria-label="기준 레벨">
              {Array.from({ length: 9 }, (_, i) => <option key={i} value={i + 1}>L{i + 1} 이상</option>)}
            </Select>
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="학생 이름" className="w-44 pl-8" aria-label="학생 검색" />
            </div>
            <div className="ml-auto flex items-center gap-2">
              {data?.lastRun && <span className="tabular hidden text-xs text-foreground-lighter sm:inline">수집 {kstDateTime(data.lastRun)}</span>}
              <Button onClick={load} loading={loading} aria-label="새로고침"><RefreshCw /></Button>
              <Button onClick={exportCsv} disabled={!shown.length}><Download />CSV</Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIODS.map((p) => (
              <Chip key={p.value} selected={period === p.value}
                onClick={() => { setPeriod(p.value); if (p.value === "custom" && !from) { const t = todayKst(); setFrom(addDays(t, -13)); setTo(t); } }}>
                {p.label}
              </Chip>
            ))}
            {period === "custom" && (
              <span className="flex items-center gap-1.5">
                <Input type="date" value={from} max={ymd(new Date())} onChange={(e) => setFrom(e.target.value)} className="h-[26px] w-[140px] text-xs" aria-label="시작일" />
                <span className="text-foreground-muted">-</span>
                <Input type="date" value={to} max={ymd(new Date())} onChange={(e) => setTo(e.target.value)} className="h-[26px] w-[140px] text-xs" aria-label="종료일" />
              </span>
            )}
          </div>
        </PageContainer>
      </div>

      <PageContainer className="flex flex-col gap-6 py-6">
        {!data.students.length ? (
          <EmptyState title="아직 올라온 기록이 없습니다" description="PC의 BOOKR 수집 프로그램(3_실행.bat)을 한 번 실행하면 여기에 나타납니다." />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4">
              <Kpi label="완료 권수" value={total.toLocaleString()}
                sub={prevDone !== null ? <Delta now={total} prev={prevDone} /> : rangeLabel} />
              <Kpi label="읽은 학생" value={`${readers}`} unit={`/ ${rows.length}명`} sub={rows.length ? `${Math.round((readers / rows.length) * 100)}%` : ""} />
              <Kpi label={`L${threshold} 이상 완료`} value={atLeastTotal.toLocaleString()} unit="권"
                sub={total ? `전체의 ${Math.round((atLeastTotal / total) * 100)}%, 1인 평균 ${(total / Math.max(1, rows.length)).toFixed(1)}권` : ""} />
              <Kpi label="읽은 시간" value={fmtMinutes(minutes)} sub={readers ? `1인 ${fmtMinutes(Math.round(minutes / readers))}` : ""} />
            </div>

            <Card>
              <CardHeader title={chart.length > 0 && chart[0].key.length === 7 ? "월별 완료 권수" : "날짜별 완료 권수"} description={rangeLabel}
                action={<LevelBar levels={levelSum} className="hidden w-48 sm:flex" />} />
              <div className="px-5 pb-4 pt-5">
                <BarChart data={chart} />
                <LevelLegend levels={levelSum} className="mt-4" />
              </div>
            </Card>

            <Card>
              <Table className="[&_tbody_tr]:cursor-pointer">
                <thead>
                  <tr>
                    {th("name", "학생")}
                    {!klass && th("class", "반")}
                    {th("done", "기간 완료", true)}
                    {th("atLeast", `L${threshold} 이상`, true)}
                    {th("doneAll", "전체 완료", true)}
                    {th("level", "주 레벨")}
                    {th("maxLevel", "최고 레벨")}
                    <th className="hidden md:table-cell">레벨 분포</th>
                    {th("minutes", "읽은 시간", true)}
                    {th("last", "마지막 완료")}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.student.bookr_id} onClick={() => setOpen(r)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpen(r)}>
                      <td className="whitespace-nowrap text-foreground">{r.student.name}</td>
                      {!klass && <td className="whitespace-nowrap text-foreground-light">{r.student.class_name ?? "-"}</td>}
                      <td className="tabular text-right text-foreground">{r.done}</td>
                      <td className="tabular text-right text-foreground">{r.atLeast || <span className="text-foreground-muted">0</span>}</td>
                      <td className="tabular text-right text-foreground-light">{r.doneAll}</td>
                      <td><LevelBadge level={r.mainLevel} /></td>
                      <td><LevelBadge level={r.maxLevel} /></td>
                      <td className="hidden min-w-[160px] md:table-cell"><LevelBar levels={r.levels} /></td>
                      <td className="tabular whitespace-nowrap text-right text-foreground-light">{r.minutes ? fmtMinutes(r.minutes) : "-"}</td>
                      <td className="tabular whitespace-nowrap text-foreground-light">{r.last ? mdLabel(r.last) : "-"}</td>
                    </tr>
                  ))}
                  {!shown.length && (
                    <tr><td colSpan={10} className="py-10 text-center text-foreground-lighter">조건에 맞는 학생이 없습니다</td></tr>
                  )}
                </tbody>
              </Table>
            </Card>
          </>
        )}
      </PageContainer>

      {open && data && (
        <StudentPanel summary={open} covers={data.covers} reads={data.reads.filter((r) => r.bookr_id === open.student.bookr_id)}
          range={range} rangeLabel={rangeLabel} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function Kpi({ label, value, unit, sub }: { label: string; value: string; unit?: string; sub?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 bg-surface-100 px-5 py-4">
      <span className="text-xs text-foreground-lighter">{label}</span>
      <span className="flex items-baseline gap-1">
        <span className="tabular text-2xl text-foreground">{value}</span>
        {unit && <span className="text-sm text-foreground-lighter">{unit}</span>}
      </span>
      <span className="text-xs text-foreground-lighter">{sub}</span>
    </div>
  );
}

function Delta({ now, prev }: { now: number; prev: number }) {
  const d = now - prev;
  if (!prev && !now) return <>직전 기간과 같음</>;
  return (
    <span className={d > 0 ? "text-success-600" : d < 0 ? "text-destructive-600" : undefined}>
      직전 기간 {prev.toLocaleString()}권, {d > 0 ? "+" : ""}{d.toLocaleString()}
    </span>
  );
}
