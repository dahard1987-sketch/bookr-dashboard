"use client";

export const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v)}%`);
export function Score({ v }: { v: number | null }) {
  if (v === null) return <span className="text-foreground-muted">-</span>;
  return <span className={v < 60 ? "text-destructive-600" : v < 80 ? "text-warning-600" : "text-foreground"}>{Math.round(v)}%</span>;
}

export function Idle({ days }: { days: number | null }) {
  if (days === null) return <span className="text-foreground-muted">기록 없음</span>;
  if (days === 0) return <span className="text-foreground-light">오늘</span>;
  return <span className={days >= 14 ? "text-destructive-600" : days >= 7 ? "text-warning-600" : "text-foreground-light"}>{days}일</span>;
}

