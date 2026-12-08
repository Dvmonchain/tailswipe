"use client";

import { ASSET_TAB_LABEL, ASSET_TABS, type AssetTab } from "@/lib/assets/types";
import { cn } from "@/lib/utils";

/** All · Memes & Long Tail · Stocks · ETFs · Commodities · Pre-IPO (scrolls sideways on phones). */
export function AssetClassSwitcher({
  value,
  onChange,
  leading,
  className,
}: {
  value: AssetTab;
  onChange: (t: AssetTab) => void;
  /** Rendered before the chips (e.g. the Swipe | Analyst toggle on phones). */
  leading?: React.ReactNode;
  className?: string;
}) {
  return (
    <nav aria-label="Asset class" className={cn("overflow-x-auto [scrollbar-width:none]", className)}>
      <div className="flex w-max items-center gap-1.5">
        {leading}
        {ASSET_TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={value === t}
            onClick={() => onChange(t)}
            className={cn(
              "h-8 rounded-full px-3 text-xs font-semibold whitespace-nowrap ring-1 ring-inset transition-colors",
              value === t
                ? "bg-foreground text-background ring-transparent"
                : "text-muted-foreground ring-white/10 hover:text-foreground",
            )}
          >
            {ASSET_TAB_LABEL[t]}
          </button>
        ))}
      </div>
    </nav>
  );
}
