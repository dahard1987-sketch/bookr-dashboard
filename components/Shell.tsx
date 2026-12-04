"use client";
import { LogOut, LayoutDashboard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LogoMark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { Profile, ROLE_LABEL, STAFF, signOut, useProfile } from "@/lib/session";

const DASHBOARD_URL = "https://dahard1987-sketch.github.io/academy-dashboard/";

/** 선생님, 원장 계정만 여는 화면 틀. 학원 대시보드 AppShell 헤더와 같은 모양 */
export function Shell({ page, children }: { page: string; children: (p: Profile) => React.ReactNode }) {
  const router = useRouter();
  const profile = useProfile();
  const ok = !!profile && STAFF.includes(profile.role);

  useEffect(() => {
    if (profile === null || (profile && !STAFF.includes(profile.role))) router.replace("/login");
  }, [profile, router]);

  if (!ok) return <div className="h-dvh bg-background" />;

  const logout = async () => { await signOut(); router.replace("/login"); };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="flex h-12 shrink-0 items-center border-b bg-background-sidebar">
        <span className="flex aspect-square h-full items-center justify-center"><LogoMark className="h-[22px] w-[22px]" /></span>
        <nav aria-label="경로" className="flex min-w-0 flex-1 items-center text-sm">
          <span className="hidden text-foreground sm:inline">M-Pick</span>
          <Divider className="hidden sm:block" />
          <span className="flex items-center gap-1.5 px-1.5">
            <span className="text-foreground-light">{ROLE_LABEL[profile.role]}</span>
            <span className="hidden text-foreground sm:inline">{profile.display_name}</span>
          </span>
          <Divider />
          <span className="truncate text-foreground">{page}</span>
        </nav>
        <div className="flex items-center gap-1 pr-3">
          <a href={DASHBOARD_URL} className="inline-flex h-[26px] items-center gap-1.5 rounded-md px-2 text-xs text-foreground-lighter transition-colors hover:bg-surface-300 hover:text-foreground">
            <LayoutDashboard size={14} strokeWidth={1.5} />
            <span className="hidden sm:inline">학원 대시보드</span>
          </a>
          <ThemeToggle />
          <button onClick={logout} className="inline-flex h-[26px] items-center gap-1.5 rounded-md px-2 text-xs text-foreground-lighter transition-colors hover:bg-surface-300 hover:text-foreground">
            <LogOut size={14} strokeWidth={1.5} />
            <span className="hidden sm:inline">로그아웃</span>
          </button>
        </div>
      </header>
      <main className="min-w-0 flex-1 overflow-y-auto">{children(profile)}</main>
    </div>
  );
}

function Divider({ className }: { className?: string }) {
  return (
    <span className={`px-1 text-border-stronger ${className ?? ""}`} aria-hidden>
      <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="1" fill="none"><path d="M16 3.549L7.12 20.600" /></svg>
    </span>
  );
}
