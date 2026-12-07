"use client";
import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { TrendChart } from "@/components/TrendChart";
import { PeriodPicker, PeriodState, periodLabel } from "@/components/PeriodPicker";
import { SidePanel } from "@/components/ui";
import { Score, pct } from "@/components/eltBits";
import { inRange, mdLabel, periodRange } from "@/lib/bookr";
import { EAct, EStudent, SKILLS, accuracy, classLabel, lessonKey, skillOf, summarizeElt } from "@/lib/elt";

export function EltStudentPanel({ student, name, acts, initial, months: monthList, terms: termList, onClose }: {
  student: EStudent; name: string; acts: EAct[]; initial: PeriodState; months: string[]; terms: string[]; onClose: () => void;
}) {
  // 상세 안의 기간은 바깥 표와 따로 움직임
  const [ps, setPs] = useState<PeriodState>(initial);
  const range = periodRange(ps.period, ps);
  const rangeLabel = periodLabel(ps, range);
  const sum = useMemo(() => summarizeElt([student], acts, range)[0], [student, acts, range?.[0], range?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const inR = useMemo(() => acts.filter((a) => inRange(a.date, range)), [acts, range?.[0], range?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const monthly = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of acts) m.set(a.date.slice(0, 7), (m.get(a.date.slice(0, 7)) ?? 0) + 1);
    return [...m.entries()].sort().slice(-12).map(([k, n]) => ({ key: k, label: `${+k.slice(5)}월`, tip: `${k.slice(0, 4)}년 ${+k.slice(5)}월`, n }));
  }, [acts]);

  // 레슨별로 묶기 (최근 레슨 먼저)
  const lessons = useMemo(() => {
    const m = new Map<string, EAct[]>();
    for (const a of inR) (m.get(lessonKey(a)) ?? m.set(lessonKey(a), []).get(lessonKey(a))!).push(a);
    return [...m.values()].map((as) => {
      const sorted = [...as].sort((x, y) => (x.activity < y.activity ? -1 : 1));
      const last = as.reduce((d, a) => (a.date > d ? a.date : d), "");
      return { key: lessonKey(as[0]), head: as[0], acts: sorted, last, score: accuracy(as) };
    }).sort((a, b) => (b.last > a.last ? 1 : b.last < a.last ? -1 : 0));
  }, [inR]);

  return (
    <SidePanel open wide onClose={onClose} title={name} description={[student.campus, classLabel(student.class_name), student.level].filter(Boolean).join(", ")}>
      <div className="mb-4"><PeriodPicker value={ps} months={monthList} terms={termList} onChange={(v) => setPs({ ...ps, ...v })} /></div>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        <Stat label="활동" value={sum.count} sub={`주당 ${sum.perWeek.toFixed(1)}개`} />
        <Stat label="레슨" value={sum.lessons} sub={rangeLabel} />
        <Stat label="점수" value={<Score v={sum.score} />} />
        <Stat label="마지막 활동" value={sum.last ? mdLabel(sum.last) : "-"} sub={sum.idleDays === null ? undefined : sum.idleDays === 0 ? "오늘" : `${sum.idleDays}일 전`} />
      </div>

      <section className="mt-6">
        <h3 className="mb-3 text-sm text-foreground">스킬별 점수</h3>
        <ul className="space-y-2">
          {SKILLS.map((k) => {
            const xs = inR.filter((a) => skillOf(a.skill) === k.key);
            const v = accuracy(xs);
            if (!xs.length) return null;
            return (
              <li key={k.key} className="flex items-center gap-3 text-sm">
                <span className="w-14 shrink-0 text-foreground-light">{k.label}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-300">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${v ?? 0}%` }} />
                </span>
                <span className="tabular w-12 shrink-0 text-right"><Score v={v} /></span>
                <span className="tabular w-12 shrink-0 text-right text-xs text-foreground-lighter">{xs.length}개</span>
              </li>
            );
          })}
          {!inR.length && <li className="text-sm text-foreground-lighter">이 기간에 한 활동이 없습니다</li>}
        </ul>
      </section>

      <section className="mt-6">
        <h3 className="mb-3 text-sm text-foreground">활동 수</h3>
        <TrendChart dates={acts.map((a) => a.date)} range={range} storageKey="elt.panelTrend" unit="개" height={140} />
      </section>

      <section className="mt-4">
        <h3 className="mb-2 text-sm text-foreground">레슨별 기록</h3>
        <ul className="divide-y rounded-lg border">
          {lessons.map((l) => <LessonRow key={l.key} l={l} />)}
          {!lessons.length && <li className="py-8 text-center text-sm text-foreground-lighter">이 기간에 한 레슨이 없습니다</li>}
        </ul>
      </section>
    </SidePanel>
  );
}

function LessonRow({ l }: { l: { head: EAct; acts: EAct[]; last: string; score: number | null } }) {
  const [open, setOpen] = useState(false);
  const h = l.head;
  return (
    <li>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-200">
        <ChevronRight size={14} className={clsx("shrink-0 text-foreground-muted transition-transform", open && "rotate-90")} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-foreground">{[h.unit, h.lesson].filter(Boolean).join(" ")}{h.lesson_title ? `: ${h.lesson_title}` : ""}</span>
          <span className="block truncate text-xs text-foreground-lighter">{[h.section, h.book].filter(Boolean).join(", ")}</span>
        </span>
        <span className="tabular w-14 shrink-0 text-right text-xs text-foreground-lighter">{mdLabel(l.last)}</span>
        <span className="tabular w-10 shrink-0 text-right text-xs text-foreground-lighter">{l.acts.length}개</span>
        <span className="tabular w-12 shrink-0 text-right text-sm"><Score v={l.score} /></span>
      </button>
      {open && (
        <table className="mb-2 w-full text-xs">
          <tbody>
            {l.acts.map((a, i) => (
              <tr key={i} className="text-foreground-light">
                <td className="py-1 pl-9">{a.activity.replace("Activity ", "")}</td>
                <td className="py-1">{a.skill}</td>
                <td className="tabular py-1">{mdLabel(a.date)}</td>
                <td className="tabular py-1 text-right">{a.correct}/{a.total}</td>
                <td className="tabular py-1 pr-3 text-right">{pct(a.grade)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </li>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="flex flex-col gap-1 bg-surface-100 px-4 py-3">
      <span className="text-xs text-foreground-lighter">{label}</span>
      <span className="tabular text-lg text-foreground">{value}</span>
      {sub && <span className="truncate text-[11px] text-foreground-lighter">{sub}</span>}
    </div>
  );
}
