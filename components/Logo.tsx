import clsx from "clsx";

const SRC = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/mpick-mark.png`;

/** 디자인시트의 M-Pick 마크 원본 */
export function LogoMark({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={SRC} alt="" aria-hidden="true" className={clsx("shrink-0 object-contain", className)} />;
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <LogoMark className="h-6 w-6" />
      {!compact && <span className="text-[15px] font-semibold tracking-tight text-foreground">M-Pick</span>}
    </span>
  );
}
