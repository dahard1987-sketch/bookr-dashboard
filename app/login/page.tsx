"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Field, Input } from "@/components/ui";
import { loginEmail, supabase } from "@/lib/supabase";
import { STAFF, loadProfile } from "@/lib/session";

export default function Login() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadProfile().then((p) => p && STAFF.includes(p.role) && router.replace("/reading"));
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(undefined);
    const { error: err } = await supabase.auth.signInWithPassword({ email: loginEmail(id), password });
    if (err) {
      setLoading(false);
      setError(err.message.includes("Invalid") ? "아이디 또는 비밀번호가 맞지 않습니다" : "로그인할 수 없습니다. 잠시 후 다시 시도하세요");
      return;
    }
    const p = await loadProfile();
    if (!p || !STAFF.includes(p.role)) {
      await supabase.auth.signOut();
      setLoading(false);
      setError("선생님 계정만 들어올 수 있습니다");
      return;
    }
    router.replace("/reading");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-16 items-center justify-between px-6 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 flex-col items-center px-5 pb-16">
        <form onSubmit={submit} noValidate className="flex w-full max-w-[384px] flex-1 flex-col justify-center">
          <h1 className="mb-8 text-2xl text-foreground lg:text-3xl">로그인</h1>
          <div className="space-y-4">
            <Field label="아이디">
              <Input autoComplete="username" autoCapitalize="none" spellCheck={false} value={id} invalid={!!error}
                onChange={(e) => { setId(e.target.value); setError(undefined); }} />
            </Field>
            <Field label="비밀번호" error={error}>
              <Input type="password" autoComplete="current-password" value={password} invalid={!!error}
                onChange={(e) => { setPassword(e.target.value); setError(undefined); }} />
            </Field>
          </div>
          <Button type="submit" variant="primary" size="large" block loading={loading} disabled={!id || !password} className="mt-6">
            로그인
          </Button>
        </form>
      </main>
    </div>
  );
}
