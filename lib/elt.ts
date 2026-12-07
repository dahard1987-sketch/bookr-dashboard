import { supabase } from "./supabase";
import { inRange, parseYmd, todayKst } from "./bookr";

export type EStudent = {
  elt_id: number; campus: string; last_name: string; first_name: string; class_name: string | null;
  level: string | null; bookr_id: number | null; match_source: "auto" | "manual" | "confirmed" | null;
};
export type EAct = {
  elt_id: number; section: string | null; book: string | null; unit: string | null; lesson: string | null;
  lesson_title: string | null; activity: string; skill: string | null; date: string; total: number; correct: number; grade: number | null;
};
export type EClassMap = { campus: string; elt_class: string; bookr_class: string | null; match_source: string | null };
export type EData = { students: EStudent[]; acts: EAct[]; classMap: EClassMap[] };

let cache: { pw: string; data: EData } | null = null;
const listeners = new Set<() => void>();
/** 매칭을 바꾼 뒤 ELT 화면이 새 이름으로 다시 그려지게 */
export const onEltChange = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
export const notifyElt = () => listeners.forEach((cb) => cb());

export async function loadElt(pw: string, force = false): Promise<EData | null> {
  if (cache && cache.pw === pw && !force) return cache.data;
  const { data, error } = await supabase.rpc("elt_site_data", { p_password: pw });
  if (error) throw error;
  if (!data) return null;
  type Raw = {
    students: [number, string, string, string, string | null, string | null, number | null, EStudent["match_source"]][];
    acts: [number, string | null, string | null, string | null, string | null, string | null, string, string | null, string, number, number, number | null][];
    class_map: [string, string, string | null, string | null][];
  };
  const d = data as Raw;
  const out: EData = {
    students: d.students.map(([elt_id, campus, last_name, first_name, class_name, level, bookr_id, match_source]) =>
      ({ elt_id, campus, last_name, first_name, class_name, level, bookr_id, match_source })),
    acts: d.acts.map(([elt_id, section, book, unit, lesson, lesson_title, activity, skill, date, total, correct, grade]) =>
      ({ elt_id, section, book, unit, lesson, lesson_title, activity, skill, date, total, correct, grade: grade === null ? null : Number(grade) })),
    classMap: d.class_map.map(([campus, elt_class, bookr_class, match_source]) => ({ campus, elt_class, bookr_class, match_source })),
  };
  cache = { pw, data: out };
  return out;
}

export const isUnsorted = (c: string | null) => !c || c.toLowerCase().startsWith("unsorted");
export const classLabel = (c: string | null) => (isUnsorted(c) ? "반 미배정" : c!);

/* ───────── 스킬 묶음 ───────── */
export const SKILLS = [
  { key: "listening", label: "듣기" },
  { key: "reading", label: "읽기" },
  { key: "vocabulary", label: "어휘" },
  { key: "speaking", label: "말하기" },
  { key: "other", label: "기타" },
] as const;
export type SkillKey = (typeof SKILLS)[number]["key"];
export function skillOf(skill: string | null): SkillKey {
  const s = (skill ?? "").toLowerCase();
  if (s.includes("listen")) return "listening";
  if (s.includes("read")) return "reading";
  if (s.includes("vocab")) return "vocabulary";
  if (s.includes("speak") || s.includes("communic")) return "speaking";
  return "other";
}

/** 점수: 활동 점수(Grade %)의 평균. ELT Skills 보고서와 같은 계산 */
export const accuracy = (acts: EAct[]) => {
  const g = acts.filter((x) => x.grade !== null);
  return g.length ? g.reduce((a, x) => a + (x.grade as number), 0) / g.length : null;
};
export const lessonKey = (a: EAct) => `${a.book}|${a.unit}|${a.lesson}`;

export type ESummary = {
  student: EStudent;
  count: number;              // 기간 내 활동 수
  lessons: number;            // 기간 내 한 레슨 수
  score: number | null;       // 기간 내 정답률
  skills: Record<SkillKey, number | null>;
  perWeek: number;            // 주당 활동 수
  last: string | null;        // 마지막 활동 날짜 (전체 기간)
  idleDays: number | null;
  allCount: number;           // 전체 활동 수
};

const days = (a: string, b: string) => Math.round((+parseYmd(b) - +parseYmd(a)) / 864e5);

export function summarizeElt(students: EStudent[], acts: EAct[], range: [string, string] | null): ESummary[] {
  const by = new Map<number, EAct[]>();
  for (const a of acts) (by.get(a.elt_id) ?? by.set(a.elt_id, []).get(a.elt_id)!).push(a);
  const today = todayKst();
  return students.map((s) => {
    const all = by.get(s.elt_id) ?? [];
    const rs = all.filter((a) => inRange(a.date, range));
    let last: string | null = null, first: string | null = null;
    for (const a of all) { if (!last || a.date > last) last = a.date; if (!first || a.date < first) first = a.date; }
    const skills = Object.fromEntries(SKILLS.map((k) => [k.key, accuracy(rs.filter((a) => skillOf(a.skill) === k.key))])) as Record<SkillKey, number | null>;
    const span = range ? days(range[0], range[1] > today ? today : range[1]) + 1 : first ? days(first, today) + 1 : 0;
    return {
      student: s, count: rs.length, lessons: new Set(rs.map(lessonKey)).size, score: accuracy(rs), skills,
      perWeek: span > 0 ? (rs.length / span) * 7 : 0, last, idleDays: last ? Math.max(0, days(last, today)) : null, allCount: all.length,
    };
  });
}

/** 매칭 설정 저장 (사이트 비밀번호로 확인) */
export async function setStudentMatch(pw: string, eltId: number, bookrId: number | null) {
  const { error } = await supabase.rpc("elt_set_student_match", { p_password: pw, p_elt_id: eltId, p_bookr_id: bookrId });
  if (error) throw error;
  if (cache) cache.data.students = cache.data.students.map((s) => s.elt_id === eltId ? { ...s, bookr_id: bookrId, match_source: bookrId ? "manual" : null } : s);
}
export async function confirmStudent(pw: string, eltId: number) {
  const { error } = await supabase.rpc("elt_confirm_student", { p_password: pw, p_elt_id: eltId });
  if (error) throw error;
  if (cache) cache.data.students = cache.data.students.map((s) => s.elt_id === eltId ? { ...s, match_source: "confirmed" } : s);
}
export async function confirmClass(pw: string, campus: string, eltClass: string) {
  const { error } = await supabase.rpc("elt_confirm_class", { p_password: pw, p_campus: campus, p_elt_class: eltClass });
  if (error) throw error;
  if (cache) cache.data.classMap = cache.data.classMap.map((m) => m.campus === campus && m.elt_class === eltClass ? { ...m, match_source: "confirmed" } : m);
}
export async function setClassMatch(pw: string, campus: string, eltClass: string, bookrClass: string | null) {
  const { error } = await supabase.rpc("elt_set_class_match", { p_password: pw, p_campus: campus, p_elt_class: eltClass, p_bookr_class: bookrClass });
  if (error) throw error;
  if (cache) cache.data.classMap = cache.data.classMap.map((m) => m.campus === campus && m.elt_class === eltClass ? { ...m, bookr_class: bookrClass, match_source: bookrClass ? "manual" : null } : m);
}
