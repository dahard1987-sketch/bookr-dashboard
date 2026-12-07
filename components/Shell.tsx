"use client";
import { Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { LogoMark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { StudentMenu } from "./MatchDialog";
import { Button, Field, Input } from "./ui";
import { BData, loadBookr } from "@/lib/bookr";

const KEY = "bookr.pw";
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const NAV = [
  { href: "/reading", label: "독서 기록", logo: "bookr", h: "h-[17px]" },
  { href: "/elt", label: "ELT Skills", logo: "elt", h: "h-[14px]" },
];
// 화면을 옮겨 다녀도 데이터를 다시 받지 않게 보관
let cache: { pw: string; data: BData } | null = null;

/** 사이트 비밀번호 확인 후 데이터를 넘겨줌. 비밀번호는 이 기기에만 기억 */
export function Shell({ page, children }: { page: string; children: (d: BData, reload: () => Promise<void>, pw: string) => React.ReactNode }) {
  const [pw, setPw] = useState<string | null>(cache?.pw ?? null);
  const [data, setData] = useState<BData | null>(cache?.data ?? null);
  const [checking, setChecking] = useState(!cache);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string>();
  // 저장된 비밀번호로 자동 확인 중엔 로그인 화면을 그리지 않음(새로고침 깜빡임 방지)
  const [auto, setAuto] = useState(!cache);

  const tryLoad = async (p: string, remember: boolean) => {
    setChecking(true);
    setError(undefined);
    try {
      const d = await loadBookr(p);
      if (!d) {
        setError("비밀번호가 맞지 않습니다");
        try { localStorage.removeItem(KEY); } catch {}
      } else {
        setPw(p);
        setData(d);
        cache = { pw: p, data: d };
        if (remember) try { localStorage.setItem(KEY, p); } catch {}
      }
    } catch {
      setError("기록을 불러오지 못했습니다. 잠시 후 다시 시도하세요");
    }
    setChecking(false);
  };

  useEffect(() => {
    if (cache) return;
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    if (saved) tryLoad(saved, false).finally(() => setAuto(false));
    else { setChecking(false); setAuto(false); }
  }, []);

  const lock = () => {
    try { localStorage.removeItem(KEY); } catch {}
    cache = null;
    setPw(null);
    setData(null);
    setInput("");
  };
  const reload = async () => { if (pw) { const d = await loadBookr(pw); if (d) { setData(d); cache = { pw, data: d }; } } };

  if (!data && auto) return <div className="min-h-dvh bg-background" />;
  if (!data) {
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <header className="flex h-16 items-center justify-between px-6 sm:px-8">
          <span className="inline-flex items-center gap-2"><LogoMark className="h-6 w-6" /><span className="text-[15px] font-semibold tracking-tight">M-Pick</span></span>
          <ThemeToggle />
        </header>
        <main className="flex flex-1 flex-col items-center px-5 pb-16">
          <form onSubmit={(e) => { e.preventDefault(); tryLoad(input, true); }} noValidate
            className="flex w-full max-w-[384px] flex-1 flex-col justify-center">
            <h1 className="mb-8 text-2xl text-foreground lg:text-3xl">온라인학습</h1>
            <Field label="비밀번호" error={error}>
              <Input type="password" autoComplete="current-password" autoFocus value={input} invalid={!!error}
                onChange={(e) => { setInput(e.target.value); setError(undefined); }} />
            </Field>
            <Button type="submit" variant="primary" size="large" block loading={checking} disabled={!input} className="mt-6">들어가기</Button>
          </form>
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
          <StudentMenu bookr={data} pw={pw ?? ""} />
          <ThemeToggle />
          <button onClick={lock} className="inline-flex h-[26px] items-center gap-1.5 rounded-md px-2 text-xs text-foreground-lighter transition-colors hover:bg-surface-300 hover:text-foreground">
            <Lock size={14} strokeWidth={1.5} />
            <span className="hidden sm:inline">잠그기</span>
          </button>
        </div>
      </header>
      <main className="min-w-0 flex-1 overflow-y-auto">{children(data, reload, pw ?? "")}</main>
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
