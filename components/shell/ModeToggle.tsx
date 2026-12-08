"use client";

import { BarChart3, Flame } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Swipe | Analyst: the two top-level modes. */
export function ModeToggle({ className, compact = false }: { className?: string; compact?: boolean }) {
  const path = usePathname();
  const analyst = path.startsWith("/analyst");
  const item = (href: string, label: string, Icon: typeof Flame, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors",
        active ? "bg-honey text-honey-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className={cn(compact && "sr-only")}>{label}</span>
    </Link>
  );
  return (
    <nav
      aria-label="Mode"
      className={cn(
        "bg-surface flex shrink-0 items-center gap-0.5 rounded-full p-0.5 ring-1 ring-white/[0.08]",
        className,
      )}
    >
      {item("/swipe", "Swipe", Flame, !analyst)}
      {item("/analyst", "Analyst", BarChart3, analyst)}
    </nav>
  );
}
