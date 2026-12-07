"use client";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { Card, CardHeader, EmptyState, Input, PageContainer, Select, Table, Tabs } from "@/components/ui";
import { BarChart } from "@/components/BarChart";
import { PeriodPicker, PeriodState, periodLabel } from "@/components/PeriodPicker";
import { headerWheelX, useStored } from "@/lib/hooks";
import { BData, Period, PERIODS, addDays, listMonths, listTerms, mdLabel, parseYmd, periodRange, shortDate, todayKst, inRange } from "@/lib/bookr";
import { EAct, EData, ESummary, SKILLS, SkillKey, accuracy, classLabel, isUnsorted, loadElt, skillOf, summarizeElt } from "@/lib/elt";
import { EltStudentPanel } from "./EltStudentPanel";
import { Idle, Score, pct } from "@/components/eltBits";

type SortKey = "name" | "class" | "level" | "count" | "lessons" | "perWeek" | "score" | SkillKey | "idle" | "all";

export default function EltPage() {
  return <Shell page="ELT Skills">{(d, _reload, pw) => <EltLoader bookr={d} pw={pw} />}</Shell>;
}

function EltLoader({ bookr, pw }: { bookr: BData; pw: string }) {
  const [data, setData] = useState<EData | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    loadElt(pw).then((d) => (d ? setData(d) : setError("데이터를 불러오지 못했습니다"))).catch((e) => setError(String(e.message ?? e)));
  }, [pw]);
  if (error) return <PageContainer className="py-10"><EmptyState title="ELT Skills 기록을 불러오지 못했습니다" description={error} /></PageContainer>;
  if (!data) return <PageContainer className="py-10 text-sm text-foreground-lighter">불러오는 중</PageContainer>;
  return <Elt data={data} bookr={bookr} />;
}

function Elt({ data, bookr }: { data: EData; bookr: BData }) {
  const [view, setView] = useStored<"students" | "campus">("elt.view", "students");
  const [campus, setCampus] = useStored("elt.campus", "");
  const [storedClass, setKlass] = useStored("elt.class", "");
  const [hideUnsorted, setHideUnsorted] = useStored("elt.hideUnsorted", true);
  const [storedPeriod, setPeriod] = useStored<Period>("elt.period", "term");
  const period: Period = PERIODS.some((p) => p.value === storedPeriod) ? storedPeriod : "term";
  const [month, setMonth] = useStored("elt.month", "");
  const [term, setTerm] = useStored("elt.term", "");
  const [from, setFrom] = useStored("elt.from", "");
  const [to, setTo] = useStored("elt.to", "");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "count", desc: true });
  const [openId, setOpenId] = useState<number | null>(null);

  const bookrName = useMemo(() => new Map(bookr.students.map((s) => [s.bookr_id, s.name])), [bookr]);
  const nameOf = (s: ESummary["student"]) => (s.bookr_id && bookrName.get(s.bookr_id)) || `${s.first_name} ${s.last_name}`.trim();

  const first = useMemo(() => data.acts.reduce((f, a) => (a.date < f ? a.date : f), todayKst()), [data]);
  const months = useMemo(() => listMonths(first), [first]);
  const terms = useMemo(() => listTerms(first), [first]);
  const pstate: PeriodState = { period, month: months.includes(month) ? month : months[0], term: terms.includes(term) ? term : terms[0], from, to };
  const range = periodRange(period, pstate);
  const rangeLabel = periodLabel(pstate, range);

  const campuses = useMemo(() => [...new Set(data.students.map((s) => s.campus))].sort((a, b) => a.localeCompare(b, "ko")), [data]);
  const classes = useMemo(() => [...new Set(data.students.filter((s) => (!campus || s.campus === campus) && !(hideUnsorted && isUnsorted(s.class_name)))
    .map((s) => `${s.campus}|${s.class_name ?? ""}`))].sort((a, b) => {
      const [ca, na] = a.split("|"), [cb, nb] = b.split("|");
      return ca !== cb ? ca.localeCompare(cb, "ko") : isUnsorted(na) ? 1 : isUnsorted(nb) ? -1 : na.localeCompare(nb, "ko");
    }), [data, campus, hideUnsorted]);
  const klass = classes.includes(storedClass) ? storedClass : "";

  const students = useMemo(() => data.students.filter((s) =>
    (!campus || s.campus === campus) && (!klass || `${s.campus}|${s.class_name ?? ""}` === klass) && !(hideUnsorted && isUnsorted(s.class_name))),
    [data, campus, klass, hideUnsorted]);
  const rows = useMemo(() => summarizeElt(students, data.acts, range), [students, data, range?.[0], range?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const ids = useMemo(() => new Set(students.map((s) => s.elt_id)), [students]);
  const acts = useMemo(() => data.acts.filter((a) => ids.has(a.elt_id)), [data, ids]);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    const list = rows.filter((r) => !k || nameOf(r.student).toLowerCase().includes(k) || `${r.student.first_name} ${r.student.last_name}`.toLowerCase().includes(k));
    const val = (r: ESummary): string | number => {
      switch (sort.key) {
        case "name": return nameOf(r.student);
        case "class": return r.student.class_name ?? "";
        case "level": return r.student.level ?? "";
        case "score": return r.score ?? -1;
        case "idle": return r.idleDays ?? 99999;
        case "all": return r.allCount;
        case "count": case "lessons": case "perWeek": return r[sort.key];
        default: return r.skills[sort.key] ?? -1;
      }
    };
    return list.sort((a, b) => {
      const x = val(a), y = val(b);
      const c = typeof x === "number" ? x - (y as number) : String(x).localeCompare(String(y), "ko");
      return sort.desc ? -c : c;
    });
  }, [rows, q, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = openId === null ? null : data.students.find((s) => s.elt_id === openId) ?? null;
  const multiCampus = !campus && campuses.length > 1;

  const th = (key: SortKey, label: string, right?: boolean, cls?: string) => (
    <th className={clsx(right && "!text-right", cls)}>
      <button onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : !["name", "class", "level", "idle"].includes(key) })}
        className={clsx("inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground", sort.key === key && "text-foreground")}>
        {label}{sort.key === key && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
      </button>
    </th>
  );

  const setP = (v: Partial<PeriodState>) => {
    if (v.period !== undefined) setPeriod(v.period);
    if (v.month !== undefined) setMonth(v.month);
    if (v.term !== undefined) setTerm(v.term);
    if (v.from !== undefined) setFrom(v.from);
    if (v.to !== undefined) setTo(v.to);
  };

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
              {classes.map((c) => <option key={c} value={c}>{multiCampus ? `${c.split("|")[0]} ` : ""}{classLabel(c.split("|")[1])}</option>)}
            </Select>
            <label className="flex h-[34px] cursor-pointer select-none items-center gap-2 px-1 text-sm text-foreground-light">
              <input type="checkbox" checked={hideUnsorted} onChange={(e) => setHideUnsorted(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--brand))]" />
              반 미배정 계정 숨기기
            </label>
            {view === "students" && (
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="학생 이름" className="w-44 pl-8" aria-label="학생 검색" />
              </div>
            )}
          </div>
          <PeriodPicker value={pstate} months={months} terms={terms} onChange={setP} />
          <Tabs value={view} onChange={setView} className="-mb-px border-0"
            items={[{ value: "students", label: "학생", count: rows.length }, { value: "campus", label: "전체 통계" }]} />
        </PageContainer>
      </div>

      <PageContainer className="flex flex-col gap-6 py-6">
        {!data.students.length ? (
          <EmptyState title="아직 올라온 기록이 없습니다" description="다음 수집 때 ELT Skills 기록이 들어옵니다." />
        ) : view === "students" ? (
          <Card>
            <Table className="[&_tbody_tr]:cursor-pointer">
              <thead ref={headerWheelX}>
                <tr>
                  {th("name", "학생")}
                  {!klass && th("class", "반", false, "hidden lg:table-cell")}
                  {th("level", "레벨")}
                  {th("count", "활동", true)}
                  {th("lessons", "레슨", true)}
                  {th("perWeek", "주당", true)}
                  {th("score", "정답률", true)}
                  {SKILLS.slice(0, 4).map((k) => <Fragment key={k.key}>{th(k.key, k.label, true, "hidden xl:table-cell")}</Fragment>)}
                  {th("idle", "안 한 지", true)}
                  {th("all", "전체 활동", true, "hidden md:table-cell")}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.student.elt_id} onClick={() => setOpenId(r.student.elt_id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpenId(r.student.elt_id)}>
                    <td className="max-w-[200px] truncate whitespace-nowrap text-foreground" title={`${r.student.first_name} ${r.student.last_name}`}>{nameOf(r.student)}</td>
                    {!klass && <td className="hidden max-w-[220px] truncate whitespace-nowrap text-foreground-light lg:table-cell">{multiCampus ? `${r.student.campus} ` : ""}{classLabel(r.student.class_name)}</td>}
                    <td className="whitespace-nowrap text-foreground-light">{r.student.level?.replace("ELT Skills", "").trim() || "-"}</td>
                    <td className="tabular text-right text-foreground">{r.count}</td>
                    <td className="tabular text-right text-foreground-light">{r.lessons}</td>
                    <td className="tabular text-right text-foreground-light">{r.perWeek ? r.perWeek.toFixed(1) : "0"}</td>
                    <td className="tabular text-right"><Score v={r.score} /></td>
                    {SKILLS.slice(0, 4).map((k) => <td key={k.key} className="tabular hidden text-right text-foreground-light xl:table-cell">{pct(r.skills[k.key])}</td>)}
                    <td className="tabular whitespace-nowrap text-right" title={r.last ? `마지막 활동 ${mdLabel(r.last)}` : undefined}><Idle days={r.idleDays} /></td>
                    <td className="tabular hidden text-right text-foreground-light md:table-cell">{r.allCount}</td>
                  </tr>
                ))}
                {!shown.length && <tr><td colSpan={14} className="py-10 text-center text-foreground-lighter">조건에 맞는 학생이 없습니다</td></tr>}
              </tbody>
            </Table>
          </Card>
        ) : (
          <CampusStats rows={rows} acts={acts} range={range} rangeLabel={rangeLabel} multiCampus={multiCampus}
            onClass={(c) => { setKlass(c); setView("students"); }} />
        )}
      </PageContainer>

      {open && (
        <EltStudentPanel student={open} name={nameOf(open)} acts={data.acts.filter((a) => a.elt_id === open.elt_id)}
          initial={pstate} months={months} terms={terms} onClose={() => setOpenId(null)} />
      )}
    </>
  );
}

function CampusStats({ rows, acts, range, rangeLabel, multiCampus, onClass }: {
  rows: ESummary[]; acts: EAct[]; range: [string, string] | null; rangeLabel: string; multiCampus: boolean; onClass: (c: string) => void;
}) {
  const inR = acts.filter((a) => inRange(a.date, range));
  const total = inR.length;
  const active = rows.filter((r) => r.count > 0).length;
  const chart = useMemo(() => {
    if (!inR.length) return [];
    const span = range ?? [inR.reduce((f, a) => (a.date < f ? a.date : f), todayKst()), todayKst()] as [string, string];
    const n = Math.round((+parseYmd(span[1]) - +parseYmd(span[0])) / 864e5) + 1;
    const m = new Map<string, number>();
    if (n <= 62) {
      for (const a of inR) m.set(a.date, (m.get(a.date) ?? 0) + 1);
      const out = [];
      for (let d = span[0]; d <= span[1] && d <= todayKst(); d = addDays(d, 1)) out.push({ key: d, label: shortDate(d), tip: mdLabel(d), n: m.get(d) ?? 0 });
      return out;
    }
    for (const a of inR) m.set(a.date.slice(0, 7), (m.get(a.date.slice(0, 7)) ?? 0) + 1);
    return [...m.entries()].sort().map(([k, v]) => ({ key: k, label: `${+k.slice(5)}월`, tip: `${k.slice(0, 4)}년 ${+k.slice(5)}월`, n: v }));
  }, [inR.length, range?.[0], range?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const byClass = useMemo(() => {
    const m = new Map<string, ESummary[]>();
    for (const r of rows) { const k = `${r.student.campus}|${r.student.class_name ?? ""}`; (m.get(k) ?? m.set(k, []).get(k)!).push(r); }
    return [...m.entries()].map(([k, rs]) => {
      const ids = new Set(rs.map((r) => r.student.elt_id));
      const ca = inR.filter((a) => ids.has(a.elt_id));
      return {
        k, n: rs.length, count: ca.length, avg: rs.length ? ca.length / rs.length : 0, score: accuracy(ca),
        skills: Object.fromEntries(SKILLS.slice(0, 4).map((s) => [s.key, accuracy(ca.filter((a) => skillOf(a.skill) === s.key))])) as Record<SkillKey, number | null>,
        idle: rs.filter((r) => r.idleDays === null || r.idleDays >= 14).length,
      };
    }).sort((a, b) => b.avg - a.avg);
  }, [rows, inR]);

  return (
    <>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4">
        <Kpi label="활동 수" value={total.toLocaleString()} sub={rangeLabel} />
        <Kpi label="활동한 학생" value={`${active}`} unit={`/ ${rows.length}명`} sub={rows.length ? `${Math.round((active / rows.length) * 100)}%` : ""} />
        <Kpi label="1인 평균 활동" value={rows.length ? (total / rows.length).toFixed(1) : "0"} unit="개" sub={active ? `활동한 학생만 ${(total / active).toFixed(1)}개` : ""} />
        <Kpi label="정답률" value={pct(accuracy(inR))} sub={SKILLS.slice(0, 4).map((s) => `${s.label} ${pct(accuracy(inR.filter((a) => skillOf(a.skill) === s.key)))}`).join(", ")} />
      </div>
      <Card>
        <CardHeader title={chart.length && chart[0].key.length === 7 ? "월별 활동 수" : "날짜별 활동 수"} description={rangeLabel} />
        <div className="px-5 pb-4 pt-5"><BarChart data={chart} /></div>
      </Card>
      <Card>
        <CardHeader title="반별 비교" description={`${rangeLabel}, 1인 평균 순`} />
        <Table className="[&_tbody_tr]:cursor-pointer">
          <thead ref={headerWheelX}>
            <tr>
              <th>반</th><th className="!text-right">학생</th><th className="!text-right">활동</th><th className="!text-right">1인 평균</th>
              <th className="!text-right">정답률</th>
              {SKILLS.slice(0, 4).map((s) => <th key={s.key} className="hidden !text-right lg:table-cell">{s.label}</th>)}
              <th className="!text-right">2주 이상 안 함</th>
            </tr>
          </thead>
          <tbody>
            {byClass.map((x) => (
              <tr key={x.k} onClick={() => onClass(x.k)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onClass(x.k)}>
                <td className="max-w-[240px] truncate whitespace-nowrap text-foreground">{multiCampus ? `${x.k.split("|")[0]} ` : ""}{classLabel(x.k.split("|")[1])}</td>
                <td className="tabular text-right text-foreground-light">{x.n}</td>
                <td className="tabular text-right text-foreground">{x.count}</td>
                <td className="tabular text-right text-foreground">{x.avg.toFixed(1)}</td>
                <td className="tabular text-right"><Score v={x.score} /></td>
                {SKILLS.slice(0, 4).map((s) => <td key={s.key} className="tabular hidden text-right text-foreground-light lg:table-cell">{pct(x.skills[s.key])}</td>)}
                <td className={clsx("tabular text-right", x.idle ? "text-destructive-600" : "text-foreground-muted")}>{x.idle}</td>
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
