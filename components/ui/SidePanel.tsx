"use client";
import { X } from "lucide-react";
import { useEffect } from "react";

/* ───────── SidePanel — Supabase SidePanel (오른쪽 시트) ───────── */
export function SidePanel({ open, onClose, title, description, children, footer, wide }: { open: boolean; onClose: () => void; title: string; description?: string; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label={title}
        className={`absolute inset-y-0 right-0 flex w-full ${wide ? "max-w-[720px]" : "max-w-[480px]"} flex-col border-l bg-background-alternative shadow-overlay`}>
        <header className="flex items-start justify-between gap-3 border-b px-6 py-4">
          <div>
            <h2 className="text-base text-foreground">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-foreground-lighter">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-foreground-lighter hover:bg-surface-300 hover:text-foreground" aria-label="닫기"><X size={16} /></button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t px-6 py-4">{footer}</footer>}
      </aside>
    </div>
  );
}

