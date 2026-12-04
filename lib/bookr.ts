import { supabase } from "./supabase";

export type BStudent = { bookr_id: number; name: string; class_name: string | null };
export type BRead = {
  bookr_id: number;
  title: string;
  level: number | null;
  status: string;
  first_open: string | null;
  completed_at: string | null;
  minutes: number;
};
export type BData = { students: BStudent[]; reads: BRead[]; covers: Map<string, string>; lastRun: string | null };

/** 비밀번호가 맞으면 데이터, 틀리면 null (확인은 서버에서) */
export async function loadBookr(password: string): Promise<BData | null> {
  const { data, error } = await supabase.rpc("bookr_site_data", { p_password: password });
  if (error) throw error;
  if (!data) return null;
  type Raw = {
    last_run: string | null;
    students: [number, string, string | null][];
    books: [string, number | null, string][];
    reads: [number, string, number | null, number, string | null, string | null, number][];
  };
  const d = data as Raw;
  return {
    lastRun: d.last_run,
    students: d.students.map(([bookr_id, name, class_name]) => ({ bookr_id, name, class_name })),
    covers: new Map(d.books.map(([t, , url]) => [t, url])),
    reads: d.reads.map(([bookr_id, title, level, done, first_open, completed_at, minutes]) => ({
      bookr_id, title, level, status: done ? "completed" : "started", first_open, completed_at, minutes,
    })),
  };
}

/* ───────── 책 제목 맞추기 (수집 프로그램과 같은 규칙) ───────── */
export const normTitle = (t: string) =>
  t.trim().toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ");
const VARIANT = /(\s*-\s*(american|british|us|uk)|\s+(us|uk)|_linux)$/;
export function coverOf(covers: Map<string, string>, title: string) {
  const t = normTitle(title);
  const url = covers.get(t) ?? covers.get(t.replace(VARIANT, "").trim()) ?? null;
  return url ? url.replace("/original_4k.", "/original.") : null;  // 4K 원본 대신 일반 크기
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
  maxLevel: number | null; // 전체 기간 완료한 책 중 가장 높은 레벨
  atLeast: number;       // 기간 내 완료 중 기준 레벨 이상
  last: string | null;   // 마지막 완료 날짜
  lastActive: string | null; // 마지막으로 책을 연 날짜 (완료 여부 상관없이)
  idleDays: number | null;   // 마지막으로 읽은 날부터 오늘까지 며칠
  perWeek: number;       // 기간 내 주당 평균 완료 권수
};

const daysBetween = (a: string, b: string) => Math.round((+parseYmd(b) - +parseYmd(a)) / 864e5);

export function summarize(students: BStudent[], reads: BRead[], range: [string, string] | null, threshold: number): Summary[] {
  const by = new Map<number, BRead[]>();
  for (const r of reads) (by.get(r.bookr_id) ?? by.set(r.bookr_id, []).get(r.bookr_id)!).push(r);
  return students.map((s) => {
    const rs = by.get(s.bookr_id) ?? [];
    const levels = Array(10).fill(0);
    let done = 0, doneAll = 0, minutes = 0, atLeast = 0, last: string | null = null, maxLevel: number | null = null;
    let lastActive: string | null = null, firstActive: string | null = null;
    const titles = new Set<string>();
    for (const r of rs) {
      const date = readDate(r);
      if (date && (!lastActive || date > lastActive)) lastActive = date;
      if (date && (!firstActive || date < firstActive)) firstActive = date;
      if (isDone(r)) {
        doneAll++;
        if (!last || date! > last) last = date;
        if (r.level && (maxLevel === null || r.level > maxLevel)) maxLevel = r.level;
      }
      if (!inRange(date, range)) continue;
      minutes += r.minutes;
      if (isDone(r)) {
        done++;
        titles.add(r.title.toLowerCase());
        levels[r.level ?? 0]++;
        if (r.level && r.level >= threshold) atLeast++;
      }
    }
    let mainLevel: number | null = null;
    for (let i = 1; i <= 9; i++) if (levels[i] > 0 && (mainLevel === null || levels[i] >= levels[mainLevel])) mainLevel = i;
    const today = todayKst();
    const span = range ? daysBetween(range[0], range[1] > today ? today : range[1]) + 1 : firstActive ? daysBetween(firstActive, today) + 1 : 0;
    const perWeek = span > 0 ? (done / span) * 7 : 0;
    const idleDays = lastActive ? Math.max(0, daysBetween(lastActive, today)) : null;
    return { student: s, done, doneAll, unique: titles.size, minutes, levels, mainLevel, maxLevel, atLeast, last, lastActive, idleDays, perWeek };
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
