"use client";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { Button, Card, CardHeader, EmptyState, Input, PageContainer, Select, Table, Tabs } from "@/components/ui";
import { LevelBadge, LevelBar, LevelLegend } from "@/components/levels";
import { BarChart } from "@/components/BarChart";
import { StudentPanel } from "./StudentPanel";
import { UpdateButton } from "./UpdateButton";
import { PeriodPicker, PeriodState } from "@/components/PeriodPicker";
import {
  BData, BRead, Period, PERIODS, Summary, addDays, dailyCounts, fmtMinutes, inRange, kstDateTime,
  listMonths, listTerms, mdLabel, monthLabel, monthlyCounts, parseYmd, periodRange, readDate, shortDate, summarize, dropRereads,
  termLabel, termOf, todayKst, ymd,
} from "@/lib/bookr";

const NO_CLASS = "(반 없음)";
/** 반 구분 키: 캠퍼스마다 같은 반 이름이 있을 수 있어서 캠퍼스를 붙임 */
const classKey = (s: { campus: string; class_name: string | null }) => `${s.campus}|${s.class_name ?? NO_CLASS}`;
const classText = (k: string) => k.split("|")[1];
type SortKey = "name" | "class" | "done" | "perWeek" | "perMonth" | "perBook" | "atLeast" | "doneAll" | "level" | "maxLevel" | "minutes" | "idle";
type View = "students" | "campus";

/** 표 제목 줄 위에서 휠을 굴리면 표가 가로로 스크롤 (본문에서는 평소처럼 세로 스크롤) */
function headerWheelX(el: HTMLTableSectionElement | null) {
  if (!el || el.dataset.wheelX) return;
  el.dataset.wheelX = "1";
  el.addEventListener("wheel", (e) => {
    const box = el.closest(".overflow-x-auto") as HTMLElement | null;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!d) return;
    e.preventDefault();
    box.scrollLeft += d;
  }, { passive: false });
}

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
  const [noReread, setNoReread] = useStored("bookr.noReread", true);
  // 체크하면 같은 책을 다시 완료한 기록은 빼고 셈 (처음 완료한 기록만)
  const allReads = useMemo(() => (noReread ? dropRereads(data.reads) : data.reads), [data, noReread]);
  const [campus, setCampus] = useStored("bookr.campus", "");
  const [storedClass, setKlass] = useStored("bookr.class2", "");
  const [storedPeriod, setPeriod] = useStored<Period>("bookr.period", "term");
  const period: Period = PERIODS.some((p) => p.value === storedPeriod) ? storedPeriod : "term";
  const [from, setFrom] = useStored("bookr.from", "");
  const [to, setTo] = useStored("bookr.to", "");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "done", desc: true });
  const [openId, setOpenId] = useState<number | null>(null);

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
    const s = new Set(data.students.filter((x) => !campus || x.campus === campus).map(classKey));
    return [...s].sort((a, b) => {
      const [ca, na] = a.split("|"), [cb, nb] = b.split("|");
      return ca !== cb ? ca.localeCompare(cb, "ko") : na === NO_CLASS ? 1 : nb === NO_CLASS ? -1 : na.localeCompare(nb, "ko");
    });
  }, [data, campus]);
  const campuses = useMemo(() => [...new Set(data.students.map((x) => x.campus))].sort((a, b) => a.localeCompare(b, "ko")), [data]);
  const klass = classes.includes(storedClass) ? storedClass : "";

  // 전체 학생 요약 (캠퍼스 반별 비교에도 씀)
  const allRows = useMemo(() => summarize(data.students, allReads, range, threshold), [data, allReads, rk]); // eslint-disable-line react-hooks/exhaustive-deps
  const campusRows = useMemo(() => allRows.filter((r) => !campus || r.student.campus === campus), [allRows, campus]);
  const rows = useMemo(() => campusRows.filter((r) => !klass || classKey(r.student) === klass), [campusRows, klass]);
  const ids = useMemo(() => new Set(rows.map((r) => r.student.bookr_id)), [rows]);
  const reads = useMemo(() => allReads.filter((r) => ids.has(r.bookr_id)), [allReads, ids]);

  const open = openId === null ? null : allRows.find((r) => r.student.bookr_id === openId) ?? null;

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
        case "perBook": return r.perBook ?? -1;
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

  const th = (key: SortKey, label: string, right?: boolean, cls?: string) => (
    <th className={clsx(right && "!text-right", cls)}>
      <button onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : !["name", "class", "idle"].includes(key) })}
        className={clsx("inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground", sort.key === key && "text-foreground")}>
        {label}
        {sort.key === key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
      </button>
    </th>
  );

  const pstate: PeriodState = { period, month: curMonth, term: curTerm, from, to };
  const picker = (
    <PeriodPicker value={pstate} months={months} terms={terms}
      onChange={(v) => {
        if (v.period !== undefined) setPeriod(v.period);
        if (v.month !== undefined) setMonth(v.month);
        if (v.term !== undefined) setTerm(v.term);
        if (v.from !== undefined) setFrom(v.from);
        if (v.to !== undefined) setTo(v.to);
      }} />
  );

  return (
    <>
      <div className="border-b bg-background">
        <PageContainer className="flex flex-col gap-3 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {campuses.length > 1 && (
              <Select value={campus} onChange={(e) => { setCampus(e.target.value); setKlass(""); }} className="w-auto" aria-label="캠퍼스">
                <option value="">전체 캠퍼스</option>
                {campuses.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            )}
            <Select value={klass} onChange={(e) => setKlass(e.target.value)} className="w-auto min-w-[200px]" aria-label="반">
              <option value="">전체 반</option>
              {classes.map((c) => <option key={c} value={c}>{!campus && campuses.length > 1 ? `${c.split("|")[0]} ` : ""}{classText(c)}</option>)}
            </Select>
            <Select value={threshold} onChange={(e) => setThreshold(+e.target.value)} className="w-auto" aria-label="기준 레벨">
              {Array.from({ length: 9 }, (_, i) => <option key={i} value={i + 1}>L{i + 1} 이상</option>)}
            </Select>
            <label className="flex h-[34px] cursor-pointer select-none items-center gap-2 px-1 text-sm text-foreground-light">
              <input type="checkbox" checked={noReread} onChange={(e) => setNoReread(e.target.checked)}
                className="h-4 w-4 accent-[rgb(var(--brand))]" />
              중복으로 읽은 책 제외
            </label>
            {view === "students" && (
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="학생 이름" className="w-44 pl-8" aria-label="학생 검색" />
              </div>
            )}
          </div>
          {/* 수집 시각과 업데이트 버튼은 기간 줄 오른쪽에: 위 줄이 넘쳐서 줄이 바뀌거나 들썩이지 않게 */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            {picker}
            <div className="ml-auto flex items-center gap-2">
              {data.lastRun && <span className="tabular hidden text-xs text-foreground-lighter sm:inline">수집 {kstDateTime(data.lastRun)}</span>}
              <UpdateButton pw={pw} lastRun={data.lastRun} onDone={reload} />
            </div>
          </div>
          <Tabs value={view} onChange={setView} className="-mb-px border-0"
            items={[{ value: "students", label: "학생", count: rows.length }, { value: "campus", label: "전체 통계" }]} />
        </PageContainer>
      </div>

      <PageContainer className="flex flex-col gap-6 py-6">
        {!data.students.length ? (
          <EmptyState title="아직 올라온 기록이 없습니다" description="PC의 BOOKR 수집 프로그램(3_실행.bat)을 한 번 실행하면 여기에 나타납니다." />
        ) : view === "students" ? (
          <Card>
            <Table className="[&_tbody_tr]:cursor-pointer">
              <thead ref={headerWheelX}>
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
                  {th("perBook", "권당 시간", true)}
                  {th("minutes", "읽은 시간", true, "hidden 2xl:table-cell")}
                  {th("doneAll", "전체 완료", true, "hidden md:table-cell")}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.student.bookr_id} onClick={() => setOpenId(r.student.bookr_id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpenId(r.student.bookr_id)}>
                    <td className="max-w-[200px] truncate whitespace-nowrap text-foreground" title={r.student.name}>{r.student.name}</td>
                    {!klass && <td className="hidden max-w-[240px] truncate whitespace-nowrap text-foreground-light lg:table-cell"
                      title={r.student.class_name ?? undefined}>{!campus && campuses.length > 1 ? `${r.student.campus} ` : ""}{r.student.class_name ?? "-"}</td>}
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
                    <td className="tabular whitespace-nowrap text-right text-foreground-light">{r.perBook !== null ? `${r.perBook.toFixed(1)}분` : "-"}</td>
                    <td className="tabular hidden whitespace-nowrap text-right text-foreground-light 2xl:table-cell">{r.minutes ? fmtMinutes(r.minutes) : "-"}</td>
                    <td className="tabular hidden text-right text-foreground-light md:table-cell">{r.doneAll}</td>
                  </tr>
                ))}
                {!shown.length && (
                  <tr><td colSpan={13} className="py-10 text-center text-foreground-lighter">조건에 맞는 학생이 없습니다</td></tr>
                )}
              </tbody>
            </Table>
          </Card>
        ) : (
          <Campus rows={rows} allRows={campusRows} reads={reads} range={range} rangeLabel={rangeLabel} period={period} showMonthly={showMonthly}
            threshold={threshold} onClass={(c) => { setKlass(c); setView("students"); }} />
        )}
      </PageContainer>

      {open && (
        <StudentPanel student={open.student} covers={data.covers} reads={allReads.filter((r) => r.bookr_id === open.student.bookr_id)}
          initial={pstate} months={months} terms={terms} threshold={threshold} onClose={() => setOpenId(null)} />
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
    for (const r of allRows) { const c = classKey(r.student); (m.get(c) ?? m.set(c, []).get(c)!).push(r); }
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
          <thead ref={headerWheelX}>
            <tr>
              <th>반</th><th className="!text-right">학생</th><th className="!text-right">완료</th><th className="!text-right">1인 평균</th>
              <th className="!text-right">{`L${threshold} 이상`}</th><th className="!text-right">읽은 학생</th><th className="!text-right">2주 이상 안 읽음</th>
              <th className="hidden md:table-cell">레벨 분포</th>
            </tr>
          </thead>
          <tbody>
            {byClass.map((x) => (
              <tr key={x.c} onClick={() => onClass(x.c)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onClass(x.c)}>
                <td className="whitespace-nowrap text-foreground">{classText(x.c)}</td>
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
