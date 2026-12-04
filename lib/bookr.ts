import { supabase } from "./supabase";

export type BStudent = { bookr_id: number; name: string; class_name: string | null; last_synced_at: string };
export type BRead = {
  bookr_id: number;
  title: string;
  level: number | null;
  status: string;
  first_open: string | null;
  completed_at: string | null;
  minutes: number;
  reading_count: number;
  exercises: number;
};
export type BData = { students: BStudent[]; reads: BRead[]; lastRun: string | null };

const PAGE = 1000;

async function fetchAllReads(): Promise<BRead[]> {
  const cols = "bookr_id,title,level,status,first_open,completed_at,minutes,reading_count,exercises";
  const { count, error } = await supabase.from("bookr_reads").select("id", { count: "exact", head: true });
  if (error) throw error;
  const pages = Math.ceil((count ?? 0) / PAGE);
  const parts = await Promise.all(
    Array.from({ length: pages }, (_, i) =>
      supabase.from("bookr_reads").select(cols).order("id").range(i * PAGE, i * PAGE + PAGE - 1),
    ),
  );
  const out: BRead[] = [];
  for (const p of parts) {
    if (p.error) throw p.error;
    out.push(...(p.data as BRead[]));
  }
  return out;
}

export async function loadBookr(): Promise<BData> {
  const [st, reads, run] = await Promise.all([
    supabase.from("bookr_students").select("bookr_id,name,class_name,last_synced_at").order("name"),
    fetchAllReads(),
    supabase.from("bookr_sync_runs").select("ran_at").order("ran_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (st.error) throw st.error;
  return { students: st.data as BStudent[], reads, lastRun: (run.data as { ran_at: string } | null)?.ran_at ?? null };
}

/* ───────── 날짜 (한국 시간 기준) ───────── */

const KST = "Asia/Seoul";
/** timestamptz → 한국 날짜 YYYY-MM-DD */
export const kstDate = (ts: string) => new Date(ts).toLocaleDateString("sv-SE", { timeZone: KST });
export const kstDateTime = (ts: string) => {
  const d = new Date(ts);
  return `${kstDate(ts)} ${d.toLocaleTimeString("ko-KR", { timeZone: KST, hour: "2-digit", minute: "2-digit", hour12: false })}`;
};
export const todayKst = () => new Date().toLocaleDateString("sv-SE", { timeZone: KST });

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const DAY = ["일", "월", "화", "수", "목", "금", "토"];
export const mdLabel = (s: string) => { const d = parseYmd(s); return `${d.getMonth() + 1}/${d.getDate()}(${DAY[d.getDay()]})`; };
export const shortDate = (s: string) => { const d = parseYmd(s); return `${d.getMonth() + 1}/${d.getDate()}`; };

export type Period = "7d" | "30d" | "month" | "lastmonth" | "all" | "custom";
export const PERIODS: { value: Period; label: string }[] = [
  { value: "7d", label: "최근 7일" },
  { value: "30d", label: "최근 30일" },
  { value: "month", label: "이번 달" },
  { value: "lastmonth", label: "지난달" },
  { value: "all", label: "전체" },
  { value: "custom", label: "직접 지정" },
];

/** 기간 → [시작, 끝] (둘 다 포함, YYYY-MM-DD). 전체면 null */
export function periodRange(p: Period, from: string, to: string): [string, string] | null {
  const t = todayKst();
  const d = parseYmd(t);
  switch (p) {
    case "7d": return [addDays(t, -6), t];
    case "30d": return [addDays(t, -29), t];
    case "month": return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), t];
    case "lastmonth": return [ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ymd(new Date(d.getFullYear(), d.getMonth(), 0))];
    case "custom": return from && to ? (from <= to ? [from, to] : [to, from]) : null;
    default: return null;
  }
}

/* ───────── 집계 ───────── */

export const isDone = (r: BRead) => r.status === "completed" && !!r.completed_at;
/** 책을 날짜에 놓을 때 쓰는 시각: 완료 시각, 없으면 처음 연 시각 */
export const readDate = (r: BRead) => (r.completed_at ?? r.first_open) ? kstDate((r.completed_at ?? r.first_open)!) : null;

export const inRange = (date: string | null, range: [string, string] | null) =>
  !range || (!!date && date >= range[0] && date <= range[1]);

export type Summary = {
  student: BStudent;
  done: number;          // 기간 내 완료 기록 수 (BOOKR 화면 기준)
  doneAll: number;       // 전체 완료 기록 수
  unique: number;        // 기간 내 완료, 중복 제목 제외
  minutes: number;       // 기간 내 읽은 시간
  levels: number[];      // 기간 내 완료 레벨 분포 [미확인, L1..L9]
  mainLevel: number | null;
  last: string | null;   // 마지막 완료 날짜
};

export function summarize(students: BStudent[], reads: BRead[], range: [string, string] | null): Summary[] {
  const by = new Map<number, BRead[]>();
  for (const r of reads) (by.get(r.bookr_id) ?? by.set(r.bookr_id, []).get(r.bookr_id)!).push(r);
  return students.map((s) => {
    const rs = by.get(s.bookr_id) ?? [];
    const levels = Array(10).fill(0);
    let done = 0, doneAll = 0, minutes = 0, last: string | null = null;
    const titles = new Set<string>();
    for (const r of rs) {
      const date = readDate(r);
      if (isDone(r)) {
        doneAll++;
        if (!last || date! > last) last = date;
      }
      if (!inRange(date, range)) continue;
      minutes += r.minutes;
      if (isDone(r)) {
        done++;
        titles.add(r.title.toLowerCase());
        levels[r.level ?? 0]++;
      }
    }
    let mainLevel: number | null = null;
    for (let i = 1; i <= 9; i++) if (levels[i] > 0 && (mainLevel === null || levels[i] >= levels[mainLevel])) mainLevel = i;
    return { student: s, done, doneAll, unique: titles.size, minutes, levels, mainLevel, last };
  });
}

/** 날짜별 완료 수 (범위의 모든 날짜 포함) */
export function dailyCounts(reads: BRead[], range: [string, string]): { date: string; n: number }[] {
  const m = new Map<string, number>();
  for (const r of reads) if (isDone(r)) { const d = readDate(r)!; if (inRange(d, range)) m.set(d, (m.get(d) ?? 0) + 1); }
  const out: { date: string; n: number }[] = [];
  for (let d = range[0]; d <= range[1]; d = addDays(d, 1)) out.push({ date: d, n: m.get(d) ?? 0 });
  return out;
}

/** 월별 완료 수 (YYYY-MM) */
export function monthlyCounts(reads: BRead[]): { month: string; n: number }[] {
  const m = new Map<string, number>();
  for (const r of reads) if (isDone(r)) { const k = readDate(r)!.slice(0, 7); m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, n]) => ({ month, n }));
}

export const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`);

/* ───────── 레벨 색: 진보라 키 컬러를 밝은 단계(L1)에서 진한 단계(L9)로 ───────── */
export const levelColor = (lv: number | null) =>
  lv ? `hsl(272 ${28 + lv * 3}% ${84 - lv * 6.5}%)` : "rgb(var(--border-stronger))";
export const levelText = (lv: number | null) => (lv && lv >= 5 ? "#fff" : "rgb(23 23 23)");

/* ───────── CSV (엑셀에서 한글이 깨지지 않게 BOM 포함) ───────── */
export function downloadCsv(name: string, header: string[], rows: (string | number | null)[][]) {
  const esc = (v: string | number | null) => {
    const s = v === null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = "﻿" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
