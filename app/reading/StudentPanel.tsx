"use client";
import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { BarChart } from "@/components/BarChart";
import { LevelBadge, LevelLegend } from "@/components/levels";
import { Badge, Button, SidePanel, Tabs } from "@/components/ui";
import {
  BRead, Summary, downloadCsv, fmtMinutes, inRange, isDone, kstDateTime, mdLabel, monthlyCounts, readDate,
} from "@/lib/bookr";

export function StudentPanel({ summary, reads, range, rangeLabel, onClose }: {
  summary: Summary; reads: BRead[]; range: [string, string] | null; rangeLabel: string; onClose: () => void;
}) {
  const [scope, setScope] = useState<"range" | "all">(range ? "range" : "all");
  const s = summary.student;

  const allLevels = useMemo(() => {
    const lv = Array(10).fill(0) as number[];
    for (const r of reads) if (isDone(r)) lv[r.level ?? 0]++;
    return lv;
  }, [reads]);
  const uniqueAll = useMemo(() => new Set(reads.filter(isDone).map((r) => r.title.toLowerCase())).size, [reads]);
  const months = useMemo(
    () => monthlyCounts(reads).slice(-12).map((m) => ({ key: m.month, label: `${+m.month.slice(5)}월`, tip: `${m.month.slice(0, 4)}년 ${+m.month.slice(5)}월`, n: m.n })),
    [reads],
  );
  const list = useMemo(
    () => reads
      .filter((r) => scope === "all" || inRange(readDate(r), range))
      .sort((a, b) => ((b.completed_at ?? b.first_open ?? "") > (a.completed_at ?? a.first_open ?? "") ? 1 : -1)),
    [reads, scope, range],
  );

  const exportCsv = () =>
    downloadCsv(`${s.name}_독서기록.csv`, ["날짜", "책", "레벨", "상태", "처음 연 시각", "완료 시각", "읽은 시간(분)", "읽은 횟수", "완료한 문제"],
      list.map((r) => [readDate(r), r.title, r.level, r.status === "completed" ? "완료" : "시작만",
        r.first_open ? kstDateTime(r.first_open) : null, r.completed_at ? kstDateTime(r.completed_at) : null, r.minutes, r.reading_count, r.exercises]));

  return (
    <SidePanel open wide onClose={onClose} title={s.name} description={s.class_name ?? undefined}
      footer={<Button onClick={exportCsv} disabled={!list.length}><Download />책 목록 CSV</Button>}>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        <Stat label="기간 완료" value={summary.done} sub={range ? rangeLabel : "전체 기간"} />
        <Stat label="전체 완료" value={summary.doneAll} sub={`중복 제외 ${uniqueAll}권`} />
        <Stat label="기간 읽은 시간" value={fmtMinutes(summary.minutes)} />
        <div className="flex flex-col gap-1 bg-surface-100 px-4 py-3">
          <span className="text-xs text-foreground-lighter">주 레벨</span>
          <span className="pt-1"><LevelBadge level={summary.mainLevel} /></span>
        </div>
      </div>

      <section className="mt-6">
        <h3 className="mb-3 text-sm text-foreground">월별 완료</h3>
        <BarChart data={months} height={120} />
      </section>

      <section className="mt-4">
        <h3 className="mb-2 text-sm text-foreground">레벨 분포 (전체)</h3>
        <LevelLegend levels={allLevels} />
      </section>

      <section className="mt-6">
        <Tabs value={scope} onChange={setScope}
          items={[
            ...(range ? [{ value: "range" as const, label: "기간 내 책", count: reads.filter((r) => inRange(readDate(r), range)).length }] : []),
            { value: "all" as const, label: "전체 책", count: reads.length },
          ]} />
        <ul className="divide-y">
          {list.map((r, i) => (
            <li key={i} className="flex items-center gap-3 py-2.5">
              <span className="tabular w-16 shrink-0 text-xs text-foreground-lighter">{readDate(r) ? mdLabel(readDate(r)!) : "-"}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={r.title}>{r.title}</span>
              {r.status !== "completed" && <Badge>시작만</Badge>}
              <span className="tabular w-12 shrink-0 text-right text-xs text-foreground-lighter">{r.minutes ? `${r.minutes}분` : ""}</span>
              <span className="w-9 shrink-0 text-right"><LevelBadge level={r.level} /></span>
            </li>
          ))}
          {!list.length && <li className="py-8 text-center text-sm text-foreground-lighter">이 기간에 읽은 책이 없습니다</li>}
        </ul>
      </section>
    </SidePanel>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="flex flex-col gap-1 bg-surface-100 px-4 py-3">
      <span className="text-xs text-foreground-lighter">{label}</span>
      <span className="tabular text-lg text-foreground">{value}</span>
      {sub && <span className="truncate text-[11px] text-foreground-lighter">{sub}</span>}
    </div>
  );
}
