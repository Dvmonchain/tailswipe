import Link from "next/link";
import { CometMark } from "@/components/brand/CometMark";
import { cn } from "@/lib/utils";

/** Comet mark + wordmark. `compact` hides the word on narrow phones. */
export function Logo({
  className,
  href = "/",
  compact = false,
  animated = false,
}: {
  className?: string;
  href?: string;
  compact?: boolean;
  animated?: boolean;
}) {
  return (
    <Link href={href} className={cn("flex items-center gap-2", className)} aria-label="Tailswipe home">
      <CometMark className="w-10" animated={animated} />
      <span className={cn("text-xl font-black tracking-tight", compact && "max-[430px]:sr-only")}>
        Tail<span className="text-honey">swipe</span>
      </span>
    </Link>
  );
}
