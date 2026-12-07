"use client";
import { useState } from "react";

/** 표 제목 줄 위에서 휠을 굴리면 표가 가로로 스크롤 (본문에서는 평소처럼 세로 스크롤) */
export function headerWheelX(el: HTMLTableSectionElement | null) {
  if (!el || el.dataset.wheelX) return;
  el.dataset.wheelX = "1";
  el.addEventListener("wheel", (e) => {
    const box = el.closest(".overflow-x-auto") as HTMLElement | null;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!d) return;
    e.preventDefault();
    box.scrollLeft += d;
  }, { passive: false });
}

/** 조회 조건은 이 브라우저에만 기억 */
export function useStored<T>(key: string, init: T) {
  // 데이터를 받은 뒤에만 그려지는 화면이라 처음부터 바로 읽어도 됨
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem(key); if (s) return JSON.parse(s) as T; } catch {}
    return init;
  });
  const set = (x: T) => { setV(x); try { localStorage.setItem(key, JSON.stringify(x)); } catch {} };
  return [v, set] as const;
}

