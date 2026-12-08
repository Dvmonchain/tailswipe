import { cn } from "@/lib/utils";

/** Shared chapter heading for the landing page's story ("Chapter 02 · Real-world assets"). */
export function ChapterHeading({
  id,
  no,
  kicker,
  title,
  accent,
  children,
  tone = "honey",
  className,
}: {
  id: string;
  no: string;
  kicker: string;
  title: string;
  accent?: string;
  children?: React.ReactNode;
  tone?: "honey" | "sky" | "safe" | "teal";
  className?: string;
}) {
  const dot = { honey: "bg-honey", sky: "bg-sky-400", safe: "bg-safe", teal: "bg-sol-teal" }[tone];
  const text = { honey: "text-honey", sky: "text-sky-300", safe: "text-safe", teal: "text-sol-teal" }[tone];
  return (
    <div className={cn("max-w-3xl", className)}>
      <p className={cn("flex items-center gap-2 text-xs font-bold tracking-[0.18em] uppercase", text)}>
        <span className={cn("size-2 rounded-full", dot)} aria-hidden />
        <span className="text-muted-foreground font-mono tracking-normal">Chapter {no}</span>
        <span aria-hidden className="text-muted-foreground/60">
          ·
        </span>
        {kicker}
      </p>
      <h2 id={id} className="mt-3 text-4xl leading-[1.02] font-black tracking-tight text-balance sm:text-6xl">
        {title} {accent && <span className="ts-honey-text">{accent}</span>}
      </h2>
      {children && <div className="text-muted-foreground mt-5 max-w-2xl text-lg text-pretty">{children}</div>}
    </div>
  );
}
