"use client";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Download, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { Button, Card, CardHeader, Chip, EmptyState, Input, PageContainer, Select, Table, Tabs } from "@/components/ui";
import { LevelBadge, LevelBar, LevelLegend } from "@/components/levels";
import { BarChart } from "@/components/BarChart";
import { StudentPanel } from "./StudentPanel";
import { UpdateButton } from "./UpdateButton";
import {
  BData, BRead, Period, PERIODS, Summary, addDays, dailyCounts, downloadCsv, fmtMinutes, inRange, kstDateTime,
  listMonths, listTerms, mdLabel, monthLabel, monthlyCounts, parseYmd, periodRange, readDate, shortDate, summarize,
  termLabel, termOf, todayKst, ymd,
} from "@/lib/bookr";

const NO_CLASS = "(반 없음)";
type SortKey = "name" | "class" | "done" | "perWeek" | "perMonth" | "atLeast" | "doneAll" | "level" | "maxLevel" | "minutes" | "idle";
type View = "students" | "campus";

/** 조회 조건은 이 브라우저에만 기억 */
function useStored<T>(key: string, init: T) {
  // 데이터를 받은 뒤에만 그려지는 화면이라 처음부터 바로 읽어도 됨
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem(key); if (s) return JSON.parse(s) as T; } catch {}
    return init;
  });
  const set = (x: T) => { setV(x); try { localStorage.setItem(key, JSON.stringify(x)); } catch {} };
  return [v, set] as const;
}

export default function ReadingPage() {
  return <Shell page="독서 기록">{(d, reload, pw) => <Reading data={d} reload={reload} pw={pw} />}</Shell>;
}

function Reading({ data, reload, pw }: { data: BData; reload: () => Promise<void>; pw: string }) {
  const [month, setMonth] = useStored("bookr.month", "");
  const [term, setTerm] = useStored("bookr.term", "");
  const [view, setView] = useStored<View>("bookr.view", "students");
  const [threshold, setThreshold] = useStored("bookr.threshold", 3);
  const [klass, setKlass] = useStored("bookr.class", "");
  const [storedPeriod, setPeriod] = useStored<Period>("bookr.period", "term");
  const period: Period = PERIODS.some((p) => p.value === storedPeriod) ? storedPeriod : "term";
  const [from, setFrom] = useStored("bookr.from", "");
  const [to, setTo] = useStored("bookr.to", "");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "done", desc: true });
  const [open, setOpen] = useState<Summary | null>(null);

  const first = useMemo(() => {
    let f = todayKst();
    for (const r of data.reads) { const d = readDate(r); if (d && d < f) f = d; }
    return f;
  }, [data]);
  const months = useMemo(() => listMonths(first), [first]);
  const terms = useMemo(() => listTerms(first), [first]);
  const curMonth = months.includes(month) ? month : months[0];
  const curTerm = terms.includes(term) ? term : terms[0];

  const range = periodRange(period, { from, to, month: curMonth, term: curTerm });
  // 월평균은 한 달보다 긴 기간에서만 의미가 있음
  const showMonthly = period !== "7d" && period !== "month";
  const rk = `${range?.[0]}|${range?.[1]}|${threshold}`;
  const classes = useMemo(() => {
    const s = new Set(data.students.map((x) => x.class_name ?? NO_CLASS));
    return [...s].sort((a, b) => (a === NO_CLASS ? 1 : b === NO_CLASS ? -1 : a.localeCompare(b, "ko")));
  }, [data]);

  // 전체 학생 요약 (캠퍼스 반별 비교에도 씀)
  const allRows = useMemo(() => summarize(data.students, data.reads, range, threshold), [data, rk]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => allRows.filter((r) => !klass || (r.student.class_name ?? NO_CLASS) === klass), [allRows, klass]);
  const ids = useMemo(() => new Set(rows.map((r) => r.student.bookr_id)), [rows]);
  const reads = useMemo(() => data.reads.filter((r) => ids.has(r.bookr_id)), [data, ids]);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    const list = rows.filter((r) => !k || r.student.name.toLowerCase().includes(k));
    const val = (r: Summary): string | number => {
      switch (sort.key) {
        case "name": return r.student.name;
        case "class": return r.student.class_name ?? "";
        case "level": return r.mainLevel ?? 0;
        case "maxLevel": return r.maxLevel ?? 0;
        case "idle": return r.idleDays ?? 99999;
        default: return r[sort.key];
      }
    };
    return list.sort((a, b) => {
      const x = val(a), y = val(b);
      const c = typeof x === "number" ? x - (y as number) : String(x).localeCompare(String(y), "ko");
      return sort.desc ? -c : c;
    });
  }, [rows, q, sort]);

  const rangeLabel = period === "month" ? monthLabel(curMonth) : period === "term" ? termLabel(curTerm)
    : range ? `${range[0]} - ${range[1]}` : "전체 기간";

  const exportCsv = () =>
    downloadCsv(`독서기록_${klass || "전체"}_${range ? range.join("_") : "전체"}.csv`,
      ["학생", "반", "기간 완료", "주당 평균", "월평균", `L${threshold} 이상`, "주 레벨", "최고 레벨", "며칠째 안 읽음", "읽은 시간(분)", "전체 완료", "중복 제외",
        ...Array.from({ length: 9 }, (_, i) => `L${i + 1}`), "레벨 미확인", "마지막으로 읽은 날"],
      shown.map((r) => [r.student.name, r.student.class_name, r.done, +r.perWeek.toFixed(1), +r.perMonth.toFixed(1), r.atLeast, r.mainLevel, r.maxLevel, r.idleDays,
        r.minutes, r.doneAll, r.unique, ...r.levels.slice(1), r.levels[0], r.lastActive]));

  const th = (key: SortKey, label: string, right?: boolean, cls?: string) => (
    <th className={clsx(right && "!text-right", cls)}>
      <button onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : !["name", "class", "idle"].includes(key) })}
        className={clsx("inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground", sort.key === key && "text-foreground")}>
        {label}
        {sort.key === key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
      </button>
    </th>
  );

  return (
    <>
      <div className="border-b bg-background">
        <PageContainer className="flex flex-col gap-3 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={klass} onChange={(e) => setKlass(e.target.value)} className="w-auto min-w-[200px]" aria-label="반">
              <option value="">전체 반</option>
              {classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select value={threshold} onChange={(e) => setThreshold(+e.target.value)} className="w-auto" aria-label="기준 레벨">
              {Array.from({ length: 9 }, (_, i) => <option key={i} value={i + 1}>L{i + 1} 이상</option>)}
            </Select>
            {view === "students" && (
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="학생 이름" className="w-44 pl-8" aria-label="학생 검색" />
              </div>
            )}
            <div className="ml-auto flex items-center gap-2">
              {data.lastRun && <span className="tabular hidden text-xs text-foreground-lighter sm:inline">수집 {kstDateTime(data.lastRun)}</span>}
              <UpdateButton pw={pw} lastRun={data.lastRun} onDone={reload} />
              {view === "students" && <Button onClick={exportCsv} disabled={!shown.length}><Download />CSV</Button>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIODS.map((p) => (
              <Chip key={p.value} selected={period === p.value}
                onClick={() => { setPeriod(p.value); if (p.value === "custom" && !from) { const t = todayKst(); setFrom(addDays(t, -13)); setTo(t); } }}>
                {p.label}
              </Chip>
            ))}
            {period === "month" && (
              <Select value={curMonth} onChange={(e) => setMonth(e.target.value)} className="h-[26px] w-auto py-0 text-xs" aria-label="월">
                {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
              </Select>
            )}
            {period === "term" && (
              <Select value={curTerm} onChange={(e) => setTerm(e.target.value)} className="h-[26px] w-auto py-0 text-xs" aria-label="학기">
                {terms.map((t) => <option key={t} value={t}>{termLabel(t)}{t === termOf(todayKst()) ? " (진행 중)" : ""}</option>)}
              </Select>
            )}
            {period === "custom" && (
              <span className="flex items-center gap-1.5">
                <Input type="date" value={from} max={ymd(new Date())} onChange={(e) => setFrom(e.target.value)} className="h-[26px] w-[140px] text-xs" aria-label="시작일" />
                <span className="text-foreground-muted">-</span>
                <Input type="date" value={to} max={ymd(new Date())} onChange={(e) => setTo(e.target.value)} className="h-[26px] w-[140px] text-xs" aria-label="종료일" />
              </span>
            )}
          </div>
          <Tabs value={view} onChange={setView} className="-mb-px border-0"
            items={[{ value: "students", label: "학생", count: rows.length }, { value: "campus", label: "캠퍼스" }]} />
        </PageContainer>
      </div>

      <PageContainer className="flex flex-col gap-6 py-6">
        {!data.students.length ? (
          <EmptyState title="아직 올라온 기록이 없습니다" description="PC의 BOOKR 수집 프로그램(3_실행.bat)을 한 번 실행하면 여기에 나타납니다." />
        ) : view === "students" ? (
          <Card>
            <Table className="[&_tbody_tr]:cursor-pointer">
              <thead>
                <tr>
                  {th("name", "학생")}
                  {!klass && th("class", "반", false, "hidden lg:table-cell")}
                  {th("done", "기간 완료", true)}
                  {th("perWeek", "주당", true)}
                  {showMonthly && th("perMonth", "월평균", true)}
                  {th("atLeast", `L${threshold} 이상`, true)}
                  {th("level", "주 레벨")}
                  {th("maxLevel", "최고 레벨")}
                  <th className="hidden 2xl:table-cell">레벨 분포</th>
                  {th("idle", "안 읽은 지", true)}
                  {th("minutes", "읽은 시간", true, "hidden md:table-cell")}
                  {th("doneAll", "전체 완료", true, "hidden md:table-cell")}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.student.bookr_id} onClick={() => setOpen(r)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpen(r)}>
                    <td className="whitespace-nowrap text-foreground">{r.student.name}</td>
                    {!klass && <td className="hidden whitespace-nowrap text-foreground-light lg:table-cell">{r.student.class_name ?? "-"}</td>}
                    <td className="tabular text-right text-foreground">{r.done}</td>
                    <td className="tabular text-right text-foreground-light">{r.perWeek ? r.perWeek.toFixed(1) : "0"}</td>
                    {showMonthly && <td className="tabular text-right text-foreground-light">{r.perMonth ? r.perMonth.toFixed(1) : "0"}</td>}
                    <td className="tabular text-right text-foreground">{r.atLeast || <span className="text-foreground-muted">0</span>}</td>
                    <td><LevelBadge level={r.mainLevel} /></td>
                    <td><LevelBadge level={r.maxLevel} /></td>
                    <td className="hidden min-w-[140px] 2xl:table-cell"><LevelBar levels={r.levels} /></td>
                    <td className="tabular whitespace-nowrap text-right" title={r.lastActive ? `마지막으로 읽은 날 ${mdLabel(r.lastActive)}` : undefined}>
                      <Idle days={r.idleDays} />
                    </td>
                    <td className="tabular hidden whitespace-nowrap text-right text-foreground-light md:table-cell">{r.minutes ? fmtMinutes(r.minutes) : "-"}</td>
                    <td className="tabular hidden text-right text-foreground-light md:table-cell">{r.doneAll}</td>
                  </tr>
                ))}
                {!shown.length && (
                  <tr><td colSpan={12} className="py-10 text-center text-foreground-lighter">조건에 맞는 학생이 없습니다</td></tr>
                )}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Campus rows={rows} allRows={allRows} reads={reads} range={range} rangeLabel={rangeLabel} period={period} showMonthly={showMonthly}
            threshold={threshold} onClass={(c) => { setKlass(c); setView("students"); }} />
        )}
      </PageContainer>

      {open && (
        <StudentPanel summary={open} covers={data.covers} reads={data.reads.filter((r) => r.bookr_id === open.student.bookr_id)}
          range={range} rangeLabel={rangeLabel} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function Idle({ days }: { days: number | null }) {
  if (days === null) return <span className="text-foreground-muted">기록 없음</span>;
  if (days === 0) return <span className="text-foreground-light">오늘 읽음</span>;
  return <span className={days >= 14 ? "text-destructive-600" : days >= 7 ? "text-warning-600" : "text-foreground-light"}>{days}일</span>;
}

/* ───────── 캠퍼스 탭: 합계, 날짜별 그래프, 반별 비교 ───────── */

function Campus({ rows, allRows, reads, range, rangeLabel, period, showMonthly, threshold, onClass }: {
  rows: Summary[]; allRows: Summary[]; reads: BRead[]; range: [string, string] | null; rangeLabel: string;
  period: Period; showMonthly: boolean; threshold: number; onClass: (c: string) => void;
}) {
  const perMonth = rows.length ? rows.reduce((a, r) => a + r.perMonth, 0) / rows.length : 0;
  const total = rows.reduce((a, r) => a + r.done, 0);
  const readers = rows.filter((r) => r.done > 0).length;
  const minutes = rows.reduce((a, r) => a + r.minutes, 0);
  const atLeastTotal = rows.reduce((a, r) => a + r.atLeast, 0);
  const levelSum = rows.reduce((a, r) => a.map((v, i) => v + r.levels[i]), Array(10).fill(0) as number[]);

  const prevRange: [string, string] | null = range && period !== "all"
    ? (() => { const len = Math.round((+parseYmd(range[1]) - +parseYmd(range[0])) / 864e5) + 1; return [addDays(range[0], -len), addDays(range[0], -1)]; })()
    : null;
  const prevDone = prevRange ? reads.filter((r) => r.status === "completed" && inRange(readDate(r), prevRange)).length : null;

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

  const byClass = useMemo(() => {
    const m = new Map<string, Summary[]>();
    for (const r of allRows) { const c = r.student.class_name ?? NO_CLASS; (m.get(c) ?? m.set(c, []).get(c)!).push(r); }
    return [...m.entries()].map(([c, rs]) => {
      const done = rs.reduce((a, r) => a + r.done, 0);
      return {
        c, n: rs.length, done, readers: rs.filter((r) => r.done > 0).length,
        avg: rs.length ? done / rs.length : 0, atLeast: rs.reduce((a, r) => a + r.atLeast, 0),
        idle: rs.filter((r) => r.idleDays === null || r.idleDays >= 14).length,
        levels: rs.reduce((a, r) => a.map((v, i) => v + r.levels[i]), Array(10).fill(0) as number[]),
      };
    }).sort((a, b) => b.avg - a.avg);
  }, [allRows]);

  return (
    <>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4">
        <Kpi label="완료 권수" value={total.toLocaleString()} sub={prevDone !== null ? <Delta now={total} prev={prevDone} /> : rangeLabel} />
        <Kpi label="읽은 학생" value={`${readers}`} unit={`/ ${rows.length}명`}
          sub={rows.length ? `${Math.round((readers / rows.length) * 100)}%${showMonthly ? `, 1인 월평균 ${perMonth.toFixed(1)}권` : ""}` : ""} />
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
        <CardHeader title="반별 비교" description={`${rangeLabel}, 1인 평균 순`} />
        <Table className="[&_tbody_tr]:cursor-pointer">
          <thead>
            <tr>
              <th>반</th><th className="!text-right">학생</th><th className="!text-right">완료</th><th className="!text-right">1인 평균</th>
              <th className="!text-right">{`L${threshold} 이상`}</th><th className="!text-right">읽은 학생</th><th className="!text-right">2주 이상 안 읽음</th>
              <th className="hidden md:table-cell">레벨 분포</th>
            </tr>
          </thead>
          <tbody>
            {byClass.map((x) => (
              <tr key={x.c} onClick={() => onClass(x.c)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onClass(x.c)}>
                <td className="whitespace-nowrap text-foreground">{x.c}</td>
                <td className="tabular text-right text-foreground-light">{x.n}</td>
                <td className="tabular text-right text-foreground">{x.done}</td>
                <td className="tabular text-right text-foreground">{x.avg.toFixed(1)}</td>
                <td className="tabular text-right text-foreground-light">{x.atLeast}</td>
                <td className="tabular text-right text-foreground-light">{x.readers}</td>
                <td className={clsx("tabular text-right", x.idle ? "text-destructive-600" : "text-foreground-muted")}>{x.idle}</td>
                <td className="hidden min-w-[140px] md:table-cell"><LevelBar levels={x.levels} /></td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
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
