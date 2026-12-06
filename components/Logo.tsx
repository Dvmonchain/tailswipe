import Link from "next/link";
import { cn } from "@/lib/utils";

/** Wordmark: stacked-cards glyph in the Solana gradient. */
export function Logo({ className, href = "/", compact = false }: { className?: string; href?: string; compact?: boolean }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-semibold tracking-tight", className)} aria-label="Tailswipe home">
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden>
        <defs>
          <linearGradient id="ts-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-sol-purple)" />
            <stop offset="100%" stopColor="var(--color-sol-teal)" />
          </linearGradient>
        </defs>
        <rect x="7" y="3" width="15" height="20" rx="4" fill="url(#ts-logo)" opacity="0.35" transform="rotate(12 14 13)" />
        <rect x="6" y="5" width="15" height="20" rx="4" fill="url(#ts-logo)" />
        <path d="M10 15.5l2.5 2.5 5-5.5" stroke="#0b0d12" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={cn("text-lg", compact && "max-[430px]:sr-only")}>Tailswipe</span>
    </Link>
  );
}
