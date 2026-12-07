"use client";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Shell } from "@/components/Shell";
import { Badge, Card, CardHeader, EmptyState, Input, PageContainer, Select, Table } from "@/components/ui";
import { headerWheelX, useStored } from "@/lib/hooks";
import { BData } from "@/lib/bookr";
import { EData, classLabel, isUnsorted, loadElt, setClassMatch, setStudentMatch } from "@/lib/elt";

export default function MatchPage() {
  return <Shell page="학생 매칭">{(d, _r, pw) => <Loader bookr={d} pw={pw} />}</Shell>;
}

function Loader({ bookr, pw }: { bookr: BData; pw: string }) {
  const [data, setData] = useState<EData | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => { loadElt(pw).then((d) => (d ? setData(d) : setError("데이터를 불러오지 못했습니다"))).catch((e) => setError(String(e.message ?? e))); }, [pw]);
  if (error) return <PageContainer className="py-10"><EmptyState title="불러오지 못했습니다" description={error} /></PageContainer>;
  if (!data) return <PageContainer className="py-10 text-sm text-foreground-lighter">불러오는 중</PageContainer>;
  return <Match data={data} bookr={bookr} pw={pw} />;
}

function Source({ s }: { s: string | null }) {
  if (s === "manual") return <Badge>직접</Badge>;
  if (s === "auto") return <span className="text-xs text-foreground-lighter">자동</span>;
  return <span className="text-xs text-warning-600">미지정</span>;
}

function Match({ data, bookr, pw }: { data: EData; bookr: BData; pw: string }) {
  const [, force] = useState(0);
  const [campus, setCampus] = useStored("match.campus", "");
  const [hideUnsorted, setHideUnsorted] = useStored("match.hideUnsorted", true);
  const [onlyMissing, setOnlyMissing] = useStored("match.onlyMissing", false);
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  const campuses = useMemo(() => [...new Set(data.students.map((s) => s.campus))].sort((a, b) => a.localeCompare(b, "ko")), [data]);
  const cur = campuses.includes(campus) ? campus : campuses[0] ?? "";
  const bookrStudents = useMemo(() => bookr.students.filter((b) => b.campus === cur).sort((a, b) => a.name.localeCompare(b.name, "ko")), [bookr, cur]);
  const bookrClasses = useMemo(() => [...new Set(bookrStudents.map((b) => b.class_name).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "ko")), [bookrStudents]);
  const bookrById = useMemo(() => new Map(bookr.students.map((b) => [b.bookr_id, b])), [bookr]);
  const taken = useMemo(() => new Map(data.students.filter((s) => s.bookr_id).map((s) => [s.bookr_id!, s.elt_id])), [data, saving]); // eslint-disable-line react-hooks/exhaustive-deps

  const classRows = data.classMap.filter((m) => m.campus === cur && !isUnsorted(m.elt_class)).sort((a, b) => a.elt_class.localeCompare(b.elt_class, "ko"));
  const k = q.trim().toLowerCase();
  const studentRows = data.students
    .filter((s) => s.campus === cur && !(hideUnsorted && isUnsorted(s.class_name)) && !(onlyMissing && s.bookr_id))
    .filter((s) => !k || `${s.first_name} ${s.last_name}`.toLowerCase().includes(k) || (s.bookr_id && bookrById.get(s.bookr_id)?.name.toLowerCase().includes(k)))
    .sort((a, b) => (isUnsorted(a.class_name) === isUnsorted(b.class_name) ? (a.class_name ?? "").localeCompare(b.class_name ?? "", "ko") || a.first_name.localeCompare(b.first_name) : isUnsorted(a.class_name) ? 1 : -1));
  const missing = data.students.filter((s) => s.campus === cur && !isUnsorted(s.class_name) && !s.bookr_id).length;

  const save = async (key: string, fn: () => Promise<void>) => {
    setSaving(key); setError(undefined);
    try { await fn(); } catch (e) { setError(`저장하지 못했습니다: ${String((e as Error).message ?? e)}`); }
    setSaving(null); force((n) => n + 1);
  };

  return (
    <PageContainer className="flex flex-col gap-6 py-6">
      <div className="flex flex-wrap items-center gap-2">
        {campuses.length > 1 && (
          <Select value={cur} onChange={(e) => setCampus(e.target.value)} className="w-auto" aria-label="캠퍼스">
            {campuses.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        )}
        <span className="text-sm text-foreground-lighter">반 배정된 학생 중 짝이 없는 학생 {missing}명</span>
        {error && <span className="text-sm text-destructive-600">{error}</span>}
      </div>

      <Card>
        <CardHeader title="반 짝짓기" />
        <Table>
          <thead ref={headerWheelX}><tr><th>ELT Skills 반</th><th>BOOKR 반</th><th>방식</th></tr></thead>
          <tbody>
            {classRows.map((m) => (
              <tr key={m.elt_class}>
                <td className="whitespace-nowrap text-foreground">{m.elt_class}</td>
                <td>
                  <Select value={m.bookr_class ?? ""} disabled={saving === `c:${m.elt_class}`} className="w-auto min-w-[220px]"
                    onChange={(e) => save(`c:${m.elt_class}`, () => setClassMatch(pw, cur, m.elt_class, e.target.value || null))}>
                    <option value="">(없음)</option>
                    {bookrClasses.map((c) => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </td>
                <td><Source s={m.match_source} /></td>
              </tr>
            ))}
            {!classRows.length && <tr><td colSpan={3} className="py-8 text-center text-foreground-lighter">반이 없습니다</td></tr>}
          </tbody>
        </Table>
      </Card>

      <Card>
        <CardHeader title="학생 짝짓기" />
        <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름" className="w-44 pl-8" aria-label="학생 검색" />
          </div>
          <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-foreground-light">
            <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--brand))]" />
            짝 없는 학생만
          </label>
          <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-foreground-light">
            <input type="checkbox" checked={hideUnsorted} onChange={(e) => setHideUnsorted(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--brand))]" />
            반 미배정 계정 숨기기
          </label>
        </div>
        <Table>
          <thead ref={headerWheelX}><tr><th>ELT Skills 학생</th><th>반</th><th>BOOKR 학생</th><th>방식</th></tr></thead>
          <tbody>
            {studentRows.map((s) => (
              <tr key={s.elt_id}>
                <td className="whitespace-nowrap text-foreground">{s.first_name} {s.last_name}</td>
                <td className="max-w-[200px] truncate whitespace-nowrap text-foreground-light">{classLabel(s.class_name)}</td>
                <td>
                  <Select value={s.bookr_id ?? ""} disabled={saving === `s:${s.elt_id}`} className="w-auto min-w-[260px]"
                    onChange={(e) => save(`s:${s.elt_id}`, () => setStudentMatch(pw, s.elt_id, e.target.value ? Number(e.target.value) : null))}>
                    <option value="">(없음)</option>
                    {bookrStudents.map((b) => {
                      const other = taken.get(b.bookr_id);
                      return <option key={b.bookr_id} value={b.bookr_id}>{b.name}{b.class_name ? `, ${b.class_name}` : ""}{other && other !== s.elt_id ? " (다른 계정과 짝)" : ""}</option>;
                    })}
                  </Select>
                </td>
                <td><Source s={s.match_source} /></td>
              </tr>
            ))}
            {!studentRows.length && <tr><td colSpan={4} className="py-8 text-center text-foreground-lighter">조건에 맞는 학생이 없습니다</td></tr>}
          </tbody>
        </Table>
      </Card>
    </PageContainer>
  );
}
