"use client";
import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { supabase } from "@/lib/supabase";

type Status = { requested_at: string; status: "pending" | "running" | "done" | "failed"; finished_at: string | null; message: string | null } | null;

const hm = (ts: string) => new Date(ts).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });

/** 학원 PC에 수집을 요청. PC가 2분마다 확인해서 처리하고, 끝나면 데이터를 다시 불러옴 */
export function UpdateButton({ pw, lastRun, onDone }: { pw: string; lastRun: string | null; onDone: () => Promise<void> }) {
  const [st, setSt] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const poll = async () => {
    const { data } = await supabase.rpc("bookr_update_status", { p_password: pw });
    const s = data as Status;
    setSt(s);
    if (s && (s.status === "pending" || s.status === "running")) {
      timer.current = setTimeout(poll, 10000);
    } else if (s?.status === "done" && s.finished_at && (!lastRun || s.finished_at > lastRun)) {
      await onDone();
    }
  };

  useEffect(() => {
    poll();
    return () => clearTimeout(timer.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const request = async () => {
    setBusy(true);
    clearTimeout(timer.current);
    const { data } = await supabase.rpc("bookr_request_update", { p_password: pw });
    setSt(data as Status);
    setBusy(false);
    timer.current = setTimeout(poll, 10000);
  };

  const active = st?.status === "pending" || st?.status === "running";
  const note = st?.status === "pending" ? `요청됨 ${hm(st.requested_at)}, PC 확인 대기`
    : st?.status === "running" ? "PC에서 수집 중"
    : st?.status === "failed" && st.finished_at && (!lastRun || st.finished_at > lastRun) ? `업데이트 실패 ${hm(st.finished_at)}`
    : null;

  return (
    <span className="flex items-center gap-2">
      {note && <span className={`hidden text-xs sm:inline ${st?.status === "failed" ? "text-destructive-600" : "text-foreground-lighter"}`} title={st?.message ?? undefined}>{note}</span>}
      <Button onClick={request} loading={busy} disabled={active} aria-label="업데이트">
        <RefreshCw className={active ? "animate-spin" : undefined} />
        <span className="hidden sm:inline">업데이트</span>
      </Button>
    </span>
  );
}
