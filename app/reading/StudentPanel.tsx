"use client";
import clsx from "clsx";
import { Download, LayoutGrid, List } from "lucide-react";
import { useMemo, useState } from "react";
import { BarChart } from "@/components/BarChart";
import { LevelBadge, LevelBar, LevelLegend } from "@/components/levels";
import { Badge, Button, SidePanel, Tabs } from "@/components/ui";
import {
  BRead, Summary, coverOf, downloadCsv, fmtMinutes, termCounts, inRange, isDone, kstDateTime, mdLabel, monthlyCounts, readDate,
} from "@/lib/bookr";

export function StudentPanel({ summary, reads, covers, range, rangeLabel, onClose }: {
  summary: Summary; reads: BRead[]; covers: Map<string, string>; range: [string, string] | null; rangeLabel: string; onClose: () => void;
}) {
  const [scope, setScope] = useState<"range" | "all">(range ? "range" : "all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const s = summary.student;

  const allLevels = useMemo(() => {
    const lv = Array(10).fill(0) as number[];
    for (const r of reads) if (isDone(r)) lv[r.level ?? 0]++;
    return lv;
  }, [reads]);
  const uniqueAll = useMemo(() => new Set(reads.filter(isDone).map((r) => r.title.toLowerCase())).size, [reads]);
  const terms = useMemo(() => termCounts(reads), [reads]);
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
    downloadCsv(`${s.name}_독서기록.csv`, ["날짜", "책", "레벨", "상태", "처음 연 시각", "완료 시각", "읽은 시간(분)"],
      list.map((r) => [readDate(r), r.title, r.level, r.status === "completed" ? "완료" : "시작만",
        r.first_open ? kstDateTime(r.first_open) : null, r.completed_at ? kstDateTime(r.completed_at) : null, r.minutes]));

  return (
    <SidePanel open wide onClose={onClose} title={s.name} description={s.class_name ?? undefined}
      footer={<Button onClick={exportCsv} disabled={!list.length}><Download />책 목록 CSV</Button>}>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        <Stat label="기간 완료" value={summary.done} sub={`주당 ${summary.perWeek.toFixed(1)}권`} />
        <Stat label="전체 완료" value={summary.doneAll} sub={`중복 제외 ${uniqueAll}권`} />
        <Stat label="마지막으로 읽은 날" value={summary.lastActive ? mdLabel(summary.lastActive) : "-"}
          sub={summary.idleDays === null ? undefined : summary.idleDays === 0 ? "오늘" : `${summary.idleDays}일 전`} />
        <div className="flex flex-col gap-1 bg-surface-100 px-4 py-3">
          <span className="text-xs text-foreground-lighter">주 레벨, 최고 레벨</span>
          <span className="flex gap-1.5 pt-1"><LevelBadge level={summary.mainLevel} /><LevelBadge level={summary.maxLevel} /></span>
        </div>
      </div>

      <section className="mt-6">
        <h3 className="mb-3 text-sm text-foreground">월별 완료</h3>
        <BarChart data={months} height={120} />
      </section>

      {terms.length > 0 && (
        <section className="mt-6">
          <h3 className="mb-2 text-sm text-foreground">학기별</h3>
          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-surface-75 text-xs text-foreground-lighter">
                <tr>
                  <th className="px-3 py-2 text-left font-normal">학기</th>
                  <th className="px-3 py-2 text-right font-normal">완료</th>
                  <th className="px-3 py-2 text-right font-normal">월평균</th>
                  <th className="px-3 py-2 text-left font-normal">주 레벨</th>
                  <th className="hidden px-3 py-2 text-left font-normal sm:table-cell">레벨 분포</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {terms.map((t) => (
                  <tr key={t.key}>
                    <td className="whitespace-nowrap px-3 py-2 text-foreground">
                      {t.label}{t.current && <span className="ml-1.5 text-xs text-foreground-lighter">진행 중</span>}
                    </td>
                    <td className="tabular px-3 py-2 text-right text-foreground">{t.n}</td>
                    <td className="tabular px-3 py-2 text-right text-foreground-light">{t.perMonth.toFixed(1)}</td>
                    <td className="px-3 py-2"><LevelBadge level={t.main} /></td>
                    <td className="hidden w-[30%] px-3 py-2 sm:table-cell"><LevelBar levels={t.levels} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mt-4">
        <h3 className="mb-2 text-sm text-foreground">레벨 분포 (전체)</h3>
        <LevelLegend levels={allLevels} />
      </section>

      <section className="mt-6">
        <div className="flex items-end justify-between gap-3 border-b">
          <Tabs value={scope} onChange={setScope} className="border-0"
            items={[
              ...(range ? [{ value: "range" as const, label: "기간 내 책", count: reads.filter((r) => inRange(readDate(r), range)).length }] : []),
              { value: "all" as const, label: "전체 책", count: reads.length },
            ]} />
          <div className="mb-1.5 flex gap-0.5">
            {([["grid", LayoutGrid, "표지로 보기"], ["list", List, "목록으로 보기"]] as const).map(([v, I, label]) => (
              <button key={v} onClick={() => setView(v)} aria-label={label} aria-pressed={view === v}
                className={clsx("rounded-md p-1.5", view === v ? "bg-surface-300 text-foreground" : "text-foreground-lighter hover:text-foreground")}>
                <I size={15} strokeWidth={1.5} />
              </button>
            ))}
          </div>
        </div>
        {!list.length && <p className="py-8 text-center text-sm text-foreground-lighter">이 기간에 읽은 책이 없습니다</p>}
        {view === "grid" ? (
          <ul className="grid grid-cols-3 gap-x-3 gap-y-4 pt-4 sm:grid-cols-4">
            {list.map((r, i) => {
              const src = coverOf(covers, r.title);
              const d = readDate(r);
              return (
                <li key={i} className="flex min-w-0 flex-col gap-1.5">
                  <div className={clsx("relative aspect-[3/4] overflow-hidden rounded-md border bg-surface-200", r.status !== "completed" && "opacity-50")}>
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center p-2 text-center text-xs text-foreground-lighter">{r.title}</span>
                    )}
                    <span className="absolute left-1 top-1"><LevelBadge level={r.level} /></span>
                  </div>
                  <span className="line-clamp-2 text-xs leading-snug text-foreground" title={r.title}>{r.title}</span>
                  <span className="tabular text-[11px] text-foreground-lighter">
                    {d ? mdLabel(d) : "-"}{r.status !== "completed" && " 시작만"}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="divide-y">
            {list.map((r, i) => {
              const src = coverOf(covers, r.title);
              return (
                <li key={i} className="flex items-center gap-3 py-2">
                  <span className="h-10 w-8 shrink-0 overflow-hidden rounded border bg-surface-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {src && <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />}
                  </span>
                  <span className="tabular w-16 shrink-0 text-xs text-foreground-lighter">{readDate(r) ? mdLabel(readDate(r)!) : "-"}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={r.title}>{r.title}</span>
                  {r.status !== "completed" && <Badge>시작만</Badge>}
                  <span className="tabular w-12 shrink-0 text-right text-xs text-foreground-lighter">{r.minutes ? `${r.minutes}분` : ""}</span>
                  <span className="w-9 shrink-0 text-right"><LevelBadge level={r.level} /></span>
                </li>
              );
            })}
          </ul>
        )}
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
