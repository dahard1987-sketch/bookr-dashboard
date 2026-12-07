import clsx from "clsx";
import { Info, AlertTriangle, CheckCircle2, AlertOctagon, Loader2 } from "lucide-react";
import { forwardRef } from "react";

/* ───────── Button — Supabase packages/ui Button (primary/default/outline/text/danger, tiny/small/medium) ───────── */
type ButtonVariant = "primary" | "default" | "outline" | "text" | "danger" | "secondary";
type ButtonSize = "tiny" | "small" | "medium" | "large";
const bVariant: Record<ButtonVariant, string> = {
  primary: "border-0 bg-brand text-white shadow-raised hover:bg-brand-hover",
  default: "border border-border-strong bg-background-button text-foreground shadow-xs hover:border-border-stronger hover:bg-surface-200",
  secondary: "border-0 bg-foreground text-background hover:bg-foreground/90",
  outline: "border border-border-strong bg-transparent text-foreground hover:border-foreground-muted",
  text: "border border-transparent text-foreground hover:bg-surface-300",
  danger: "border-0 bg-destructive text-white shadow-raised hover:bg-destructive/90",
};
const bSize: Record<ButtonSize, string> = {
  tiny: "h-[26px] px-2.5 text-xs gap-1.5 rounded-md [&_svg]:h-[14px] [&_svg]:w-[14px]",
  small: "h-[34px] px-3 text-sm gap-2 rounded-[7px] [&_svg]:h-[16px] [&_svg]:w-[16px]",
  medium: "h-[38px] px-4 text-sm gap-2 rounded-[8px] [&_svg]:h-[18px] [&_svg]:w-[18px]",
  large: "h-[42px] px-4 text-base gap-2 rounded-[8px] [&_svg]:h-[18px] [&_svg]:w-[18px]",
};
export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean; block?: boolean }
>(function Button({ variant = "default", size = "tiny", loading, block, className, children, disabled, ...props }, ref) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(
        "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap font-medium transition-[background-color,border-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97]",
        "disabled:pointer-events-none disabled:opacity-50",
        bVariant[variant], bSize[size], block && "w-full", className,
      )}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" />}
      {children}
    </button>
  );
});
export const buttonClass = (variant: ButtonVariant = "default", size: ButtonSize = "tiny", extra?: string) =>
  clsx("relative inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium transition-colors duration-200", bVariant[variant], bSize[size], extra);

/* ───────── Badge — Supabase badge (rounded-full, border, 톤별) ───────── */
type Tone = "default" | "brand" | "warning" | "destructive" | "success";
const badgeTone: Record<Tone, string> = {
  default: "bg-surface-75 text-foreground-light border-border-strong",
  brand: "bg-brand/10 text-brand-600 border-brand-500",
  warning: "bg-warning/10 text-warning-600 border-warning-500",
  destructive: "bg-destructive/10 text-destructive-600 border-destructive-500",
  success: "bg-success/10 text-success-600 border-success-500",
};
export function Badge({ tone = "default", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-[7px] py-[2px] text-[11px] font-medium leading-4", badgeTone[tone], className)}>
      {children}
    </span>
  );
}

/* ───────── Card — Supabase shadcn card ───────── */
export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={clsx("overflow-hidden rounded-lg border bg-surface-100 shadow-xs", className)}>{children}</section>;
}
export function CardHeader({ title, description, action, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <header className={clsx("flex items-start justify-between gap-3 border-b px-5 py-3.5", className)}>
      <div className="min-w-0 space-y-0.5">
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        {description && <p className="text-xs text-foreground-lighter">{description}</p>}
      </div>
      {action}
    </header>
  );
}
export function CardContent({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={clsx("border-b px-5 py-4 last:border-none", className)}>{children}</div>;
}

/* ───────── Page scaffold — ui-patterns PageContainer / PageHeader / PageSection ───────── */
export function PageContainer({ size = "large", className, children }: { size?: "small" | "large" | "full"; className?: string; children: React.ReactNode }) {
  return (
    <div className={clsx("mx-auto w-full px-4 sm:px-6 xl:px-10", size === "small" ? "max-w-[768px]" : size === "large" ? "max-w-[1200px]" : "max-w-[1600px]", className)}>
      {children}
    </div>
  );
}
export function PageHeader({ title, description, meta, actions, children }: { title: React.ReactNode; description?: React.ReactNode; meta?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="w-full border-b bg-background">
      <PageContainer className="flex flex-col gap-4 pt-8">
        {meta && <div className="flex items-center gap-2 text-xs text-foreground-lighter">{meta}</div>}
        <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="heading-title">{title}</h1>
            {description && <p className="text-sm text-foreground-light">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
        {children}
      </PageContainer>
    </div>
  );
}
export function PageSection({ title, description, actions, children, className }: { title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("flex flex-col gap-4 pt-10 last:pb-12", className)}>
      {(title || actions) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            {title && <h2 className="heading-section">{title}</h2>}
            {description && <p className="text-sm text-foreground-light">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/* ───────── Form — Supabase Input / Select / FormItemLayout ───────── */
export function Field({ label, description, error, children, layout = "vertical" }: { label: string; description?: string; error?: string; children: React.ReactNode; layout?: "vertical" | "horizontal" }) {
  return (
    <label className={clsx("block", layout === "horizontal" && "grid gap-2 sm:grid-cols-[1fr_2fr] sm:gap-6")}>
      <span className="mb-2 block text-sm text-foreground-light">{label}</span>
      <span className="block">
        {children}
        {(error || description) && <span className={clsx("mt-2 block text-xs", error ? "text-destructive-600" : "text-foreground-lighter")}>{error ?? description}</span>}
      </span>
    </label>
  );
}
const fieldBase =
  "h-[34px] rounded-md border bg-background-field px-3 text-sm text-foreground placeholder:text-foreground-muted transition-colors duration-200 hover:border-border-stronger focus:border-border-stronger focus:outline-none disabled:cursor-not-allowed disabled:text-foreground-muted";
export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...props }, ref) {
    return <input ref={ref} aria-invalid={invalid || undefined} className={clsx(fieldBase, !/(^|\s)w-/.test(className ?? "") && "w-full", invalid ? "border-destructive-500 bg-destructive-200" : "border-border-control", className)} {...props} />;
  },
);
export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={clsx(fieldBase, !/(^|\s)w-/.test(className ?? "") && "w-full", "appearance-none border-border-control bg-[length:14px] bg-[right_10px_center] bg-no-repeat pr-8", className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m7 15 5 5 5-5M7 9l5-5 5 5'/%3E%3C/svg%3E\")" }}
      {...props}
    >
      {children}
    </select>
  );
}

/* ───────── Tabs — Supabase tabs (밑줄은 foreground 색 h-px) ───────── */
export function Tabs<T extends string>({ items, value, onChange, className }: { items: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={clsx("scrollbar-none flex items-center gap-6 overflow-x-auto border-b", className)}>
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button key={it.value} role="tab" aria-selected={on} onClick={() => onChange(it.value)}
            className={clsx("relative flex h-10 shrink-0 items-center gap-1.5 text-sm transition-colors",
              on ? "text-foreground" : "text-foreground-lighter hover:text-foreground-light")}>
            {it.label}
            {it.count !== undefined && <span className="tabular text-xs text-foreground-muted">{it.count}</span>}
            {on && <span className="absolute inset-x-0 -bottom-px h-px bg-foreground" />}
          </button>
        );
      })}
    </div>
  );
}

/* ───────── Admonition — Supabase ui-patterns Admonition ───────── */
const adTone = {
  default: { cls: "bg-surface-200/50 border-border", icon: Info, ic: "text-foreground-lighter" },
  note: { cls: "bg-brand-200 border-brand-500", icon: Info, ic: "text-brand-600" },
  warning: { cls: "bg-warning-200 border-warning-500", icon: AlertTriangle, ic: "text-warning-600" },
  destructive: { cls: "bg-destructive-200 border-destructive-500", icon: AlertOctagon, ic: "text-destructive-600" },
  success: { cls: "bg-success-200 border-success-500", icon: CheckCircle2, ic: "text-success-600" },
};
export function Admonition({ type = "default", title, children, actions, className }: { type?: keyof typeof adTone; title: string; children?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  const t = adTone[type];
  const Icon = t.icon;
  return (
    <div role={type === "destructive" ? "alert" : "status"} className={clsx("flex gap-3 rounded-md border px-4 py-3", t.cls, className)}>
      <Icon size={16} className={clsx("mt-0.5 shrink-0", t.ic)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-foreground">{title}</p>
        {children && <div className="mt-0.5 text-sm text-foreground-light">{children}</div>}
        {actions && <div className="mt-3 flex gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export { SidePanel } from "./SidePanel";

/* ───────── 기타 ───────── */
export function Meter({ value, tone = "brand", className }: { value: number; tone?: "brand" | "warning" | "destructive" | "success"; className?: string }) {
  const c = { brand: "bg-brand", warning: "bg-warning", destructive: "bg-destructive", success: "bg-success" }[tone];
  return (
    <div className={clsx("h-1 w-full overflow-hidden rounded-full bg-surface-300", className)}>
      <div className={clsx("h-full rounded-full", c)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span className={clsx("inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface-200 text-[10px] font-medium text-foreground-light", className)}>
      {name.slice(0, 1)}
    </span>
  );
}
export function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border-strong px-6 py-10 text-center">
      <p className="text-sm text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-foreground-lighter">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table className={clsx("w-full caption-bottom text-sm [&_tbody_tr:last-child]:border-0 [&_tbody_tr]:bg-surface-100 [&_tbody_tr:hover]:bg-surface-200 [&_tr]:border-b",
        // 가로로 밀어도 첫 칸(이름)은 고정
        "[&_tr>*:first-child]:sticky [&_tr>*:first-child]:left-0 [&_tr>*:first-child]:z-[1] [&_tr>*:first-child]:bg-inherit [&_thead_tr]:bg-surface-100 [&_tr>*:first-child]:shadow-[1px_0_0_rgb(var(--border-muted))] [&_th]:h-9 [&_th]:whitespace-nowrap [&_th]:px-4 [&_th]:text-left [&_th]:text-xs [&_th]:font-normal [&_th]:text-foreground-lighter [&_td]:px-4 [&_td]:py-2.5", className)}>
        {children}
      </table>
    </div>
  );
}

/* ───────── Chip — Supabase 필터 칩 ───────── */
export function Chip({ selected, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button type="button" aria-pressed={selected}
      className={clsx("inline-flex h-[26px] shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors",
        selected ? "border-foreground-muted bg-surface-300 text-foreground" : "border-border-strong text-foreground-lighter hover:text-foreground", className)}
      {...props} />
  );
}
