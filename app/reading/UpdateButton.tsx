"use client";
import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { supabase } from "@/lib/supabase";

type Status = {
  requested_at?: string; status?: "pending" | "running" | "done" | "failed"; finished_at?: string | null; message?: string | null;
  last_run: string | null; next_allowed: string | null;
} | null;

const hm = (ts: string) => new Date(ts).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });

/** 수집 서버(GitHub)에 업데이트를 요청하고, 끝나면 데이터를 다시 불러옴.
 *  진행 중이면 다시 요청하지 않고, 마지막 수집 후 2시간 안에는 막음 (서버에서도 확인) */
export function UpdateButton({ pw, lastRun, onDone }: { pw: string; lastRun: string | null; onDone: () => Promise<void> }) {
  const [st, setSt] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const [, tick] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const poll = async () => {
    const { data } = await supabase.rpc("bookr_update_status", { p_password: pw });
    const s = data as Status;
    setSt(s);
    if (s?.status === "pending" || s?.status === "running") {
      timer.current = setTimeout(poll, 10000);
    } else if (s?.status === "done" && s.finished_at && (!lastRun || s.finished_at > lastRun)) {
      await onDone();
    }
  };

  useEffect(() => {
    poll();
    const t = setInterval(() => tick((n) => n + 1), 30000); // 2시간 제한 표시 갱신
    return () => { clearTimeout(timer.current); clearInterval(t); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const request = async () => {
    setAsk(false);
    setBusy(true);
    clearTimeout(timer.current);
    const { data } = await supabase.rpc("bookr_request_update", { p_password: pw });
    setSt(data as Status);
    setBusy(false);
    timer.current = setTimeout(poll, 10000);
  };

  const active = st?.status === "pending" || st?.status === "running";
  const nextAllowed = st?.next_allowed ?? null;
  const cooling = !active && !!nextAllowed && new Date(nextAllowed) > new Date();
  const failed = st?.status === "failed" && st.finished_at && (!lastRun || st.finished_at > lastRun);

  const note = active
    ? (st?.status === "pending" ? `요청됨 ${hm(st.requested_at!)}, 곧 시작` : "업데이트 중, 약 4분")
    : cooling ? `${hm(nextAllowed!)} 이후 업데이트 가능`
    : failed ? `업데이트 실패 ${hm(st!.finished_at!)}` : null;

  return (
    <span className="flex items-center gap-2">
      {note && <span className={`hidden text-xs sm:inline ${failed ? "text-destructive-600" : "text-foreground-lighter"}`} title={st?.message ?? undefined}>{note}</span>}
      <Button onClick={() => setAsk(true)} loading={busy} disabled={active || cooling} aria-label="업데이트"
        title={cooling ? `마지막 업데이트 후 2시간이 지나야 합니다 (${hm(nextAllowed!)} 이후)` : undefined}>
        <RefreshCw className={active ? "animate-spin" : undefined} />
        <span className="hidden sm:inline">업데이트</span>
      </Button>

      {ask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setAsk(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="upd-title" onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === "Escape" && setAsk(false)}
            className="w-full max-w-[400px] rounded-lg border bg-background-alternative p-5 shadow-overlay">
            <h2 id="upd-title" className="text-base text-foreground">기록을 업데이트할까요?</h2>
            <p className="mt-2 text-sm leading-relaxed text-foreground-light">
              업데이트에 약 4분 걸립니다. (BOOKR에서 받아오기 약 3분, 정리 약 1분)
              <br />한 번만 누르면 되고, 끝나면 화면이 자동으로 바뀝니다.
              <br />업데이트 후 2시간 동안은 다시 할 수 없습니다.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button onClick={() => setAsk(false)}>취소</Button>
              <Button variant="primary" onClick={request} autoFocus>확인</Button>
            </div>
          </div>
        </div>
      )}
    </span>
  );
}
