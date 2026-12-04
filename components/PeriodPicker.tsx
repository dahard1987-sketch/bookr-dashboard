"use client";
import { Chip, Input, Select } from "./ui";
import { PERIODS, Period, addDays, monthLabel, termLabel, termOf, todayKst, ymd } from "@/lib/bookr";

export type PeriodState = { period: Period; month: string; term: string; from: string; to: string };

/** 기간 선택: 최근 7일, 최근 30일, 월별, 학기별, 전체, 직접 지정 */
export function PeriodPicker({ value, onChange, months, terms }: {
  value: PeriodState; onChange: (v: Partial<PeriodState>) => void; months: string[]; terms: string[];
}) {
  const { period, month, term, from, to } = value;
  return (
    <div className="flex min-h-[26px] flex-wrap items-center gap-1.5">
      {PERIODS.map((p) => (
        <Chip key={p.value} selected={period === p.value}
          onClick={() => {
            if (p.value === "custom" && !from) { const t = todayKst(); onChange({ period: p.value, from: addDays(t, -13), to: t }); }
            else onChange({ period: p.value });
          }}>
          {p.label}
        </Chip>
      ))}
      {period === "month" && (
        <Select value={month} onChange={(e) => onChange({ month: e.target.value })} className="!h-[26px] w-auto !py-0 !text-xs" aria-label="월">
          {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </Select>
      )}
      {period === "term" && (
        <Select value={term} onChange={(e) => onChange({ term: e.target.value })} className="!h-[26px] w-auto !py-0 !text-xs" aria-label="학기">
          {terms.map((t) => <option key={t} value={t}>{termLabel(t)}{t === termOf(todayKst()) ? " (진행 중)" : ""}</option>)}
        </Select>
      )}
      {period === "custom" && (
        <span className="flex items-center gap-1.5">
          <Input type="date" value={from} max={ymd(new Date())} onChange={(e) => onChange({ from: e.target.value })} className="!h-[26px] w-[140px] !py-0 !text-xs" aria-label="시작일" />
          <span className="text-foreground-muted">-</span>
          <Input type="date" value={to} max={ymd(new Date())} onChange={(e) => onChange({ to: e.target.value })} className="!h-[26px] w-[140px] !py-0 !text-xs" aria-label="종료일" />
        </span>
      )}
    </div>
  );
}

/** 기간 표시 문구 */
export function periodLabel(v: PeriodState, range: [string, string] | null) {
  return v.period === "month" ? monthLabel(v.month) : v.period === "term" ? termLabel(v.term)
    : range ? `${range[0]} - ${range[1]}` : "전체 기간";
}
