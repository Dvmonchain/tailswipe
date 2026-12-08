"use client";

import { BarChart3, BookOpen, Flame, Star, Trophy, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CometMark } from "@/components/brand/CometMark";
import { useWatchlist } from "@/lib/client/watchlist";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/swipe", label: "Swipe", Icon: Flame },
  { href: "/analyst", label: "Analyst", Icon: BarChart3 },
  { href: "/saved", label: "Watchlist", Icon: Star },
  { href: "/wallet", label: "My Snipes", Icon: Trophy },
  { href: "/wallet?tab=check", label: "Check a wallet", Icon: Wallet },
  { href: "/how-it-works", label: "How it works", Icon: BookOpen },
] as const;

/** Desktop icon rail (≥ lg). On phones the header carries these links. */
export function AppSidebar() {
  const path = usePathname();
  const saved = useWatchlist().length;
  return (
    <nav
      aria-label="Main"
      className="sticky top-0 hidden h-dvh w-[72px] shrink-0 flex-col items-center gap-2 border-r border-white/[0.06] py-4 lg:flex"
    >
      <Link
        href="/"
        aria-label="Tailswipe home"
        className="mb-4 grid size-11 place-items-center rounded-2xl hover:bg-white/5"
      >
        <CometMark className="w-9" />
      </Link>
      {NAV.map(({ href, label, Icon }) => {
        const active = href.split("?")[0] === path && !(href.includes("?") && path === "/wallet");
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group text-muted-foreground hover:text-foreground relative grid size-11 place-items-center rounded-2xl transition hover:bg-white/5",
              active && "bg-honey/12 text-honey hover:text-honey",
            )}
          >
            <Icon className="size-5" aria-hidden />
            {href === "/saved" && saved > 0 && (
              <span
                aria-hidden
                className="bg-honey text-honey-foreground absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold"
              >
                {saved}
              </span>
            )}
            <span className="bg-popover pointer-events-none absolute left-full ml-3 rounded-lg px-2 py-1 text-xs whitespace-nowrap opacity-0 ring-1 ring-white/10 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              {label}
              {href === "/saved" && saved > 0 && <span className="sr-only">, {saved} saved</span>}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
