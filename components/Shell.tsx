"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

import { LogoMark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { StudentMenu } from "./MatchDialog";
import { BData, loadBookr } from "@/lib/bookr";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const NAV = [
  { href: "/reading", label: "독서 기록", logo: "bookr", h: "h-[17px]" },
  { href: "/elt", label: "ELT Skills", logo: "elt", h: "h-[14px]" },
];
const BIG = "flex h-[42px] w-full items-center justify-center rounded-md bg-brand px-4 text-base text-white hover:opacity-90";
// 화면을 옮겨 다녀도 데이터를 다시 받지 않게 보관
let cache: BData | null = null;

/** 포털(같은 주소)에 원장이나 강사로 로그인해 있으면 바로 데이터를 넘겨줌. 확인은 서버가 한다. pw 자리는 비워 보낸다 */
export function Shell({ page, children }: { page: string; children: (d: BData, reload: () => Promise<void>, pw: string) => React.ReactNode }) {
  const [data, setData] = useState<BData | null>(cache);
  const [state, setState] = useState<"load" | "login" | "error">("load");

  const load = async () => {
    setState("load");
    try {
      const d = await loadBookr("");
      if (!d) return setState("login");
      cache = d;
      setData(d);
    } catch { setState("error"); }
  };
  useEffect(() => {
    try { localStorage.removeItem("bookr.pw"); } catch {} // 예전에 이 기기에 기억한 비밀번호
    if (!cache) void load();
  }, []);
  const reload = async () => { const d = await loadBookr(""); if (d) { setData(d); cache = d; } };

  if (!data && state === "load") return <div className="min-h-dvh bg-background" />;
  if (!data) {
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <header className="flex h-16 items-center justify-between px-6 sm:px-8">
          <span className="inline-flex items-center gap-2"><LogoMark className="h-6 w-6" /><span className="text-[15px] font-semibold tracking-tight">M-Pick</span></span>
          <ThemeToggle />
        </header>
        <main className="flex flex-1 flex-col items-center px-5 pb-16">
          <div className="flex w-full max-w-[384px] flex-1 flex-col justify-center">
            <h1 className="mb-8 text-2xl text-foreground lg:text-3xl">온라인학습</h1>
            {state === "error" && <p role="alert" className="mb-4 text-sm text-destructive">기록을 불러오지 못했습니다</p>}
            {state === "error"
              ? <button onClick={() => void load()} className={BIG}>다시 시도</button>
              : <a href="/academy-dashboard/" className={BIG}>M-Pick 로그인</a>}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="flex h-12 shrink-0 items-center border-b bg-background-sidebar">
        <span className="flex aspect-square h-full items-center justify-center"><LogoMark className="h-[22px] w-[22px]" /></span>
        <nav aria-label="경로" className="flex min-w-0 flex-1 items-center text-sm">
          <span className="flex items-center gap-1">
            {NAV.map((n) => {
              const on = n.label === page;
              return (
                <Link key={n.href} href={n.href} aria-label={n.label} aria-current={on ? "page" : undefined} title={n.label}
                  className={`relative flex h-12 items-end px-2.5 pb-[15px] after:absolute after:inset-x-2.5 after:bottom-0 after:h-[2px] after:rounded-full ${on ? "after:bg-foreground" : "after:bg-transparent hover:after:bg-border-stronger"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${BASE}/brand/${n.logo}.png`} alt={n.label} className={`${n.h} w-auto dark:hidden`} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${BASE}/brand/${n.logo}_dark.png`} alt="" aria-hidden className={`${n.h} hidden w-auto dark:block`} />
                </Link>
              );
            })}
          </span>
        </nav>
        <div className="flex items-center gap-1 pr-3">
          <StudentMenu bookr={data} pw="" />
          <ThemeToggle />
        </div>
      </header>
      <main className="min-w-0 flex-1 overflow-y-auto">{children(data, reload, "")}</main>
    </div>
  );
}

function Divider() {
  return (
    <span className="px-1 text-border-stronger" aria-hidden>
      <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="1" fill="none"><path d="M16 3.549L7.12 20.600" /></svg>
    </span>
  );
}
