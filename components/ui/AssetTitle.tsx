"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Token and asset titles everywhere (cards, detail pages, buy sheet, search, lists).
 * Never cut with "…": a long name first steps down one fluid size (clamp()), then wraps to
 * balanced lines (text-wrap: balance). Names are already short — the issuer suffix the badge
 * shows is dropped server-side — and the full CoinGecko name is the tooltip.
 */
export type TitleSize = "hero" | "card" | "row" | "sheet";

/** [max characters for this step, size class]. Each step is one size down from the last. */
const STEPS: Record<TitleSize, readonly (readonly [number, string])[]> = {
  hero: [
    [18, "text-[clamp(1.5rem,1.15rem+1.4vw,2rem)]"],
    [30, "text-[clamp(1.3rem,1.05rem+1vw,1.65rem)]"],
    [Infinity, "text-[clamp(1.125rem,0.95rem+0.8vw,1.375rem)]"],
  ],
  card: [
    [14, "text-[clamp(1.375rem,1.15rem+1vw,1.625rem)]"],
    [20, "text-[clamp(1.25rem,1.05rem+0.8vw,1.375rem)]"],
    [34, "text-[clamp(1.0625rem,0.95rem+0.5vw,1.1875rem)]"],
    [Infinity, "text-[clamp(0.9375rem,0.85rem+0.4vw,1.0625rem)]"],
  ],
  row: [
    [24, "text-[15px]"],
    [40, "text-[14px]"],
    [Infinity, "text-[13px]"],
  ],
  sheet: [
    [28, "text-base"],
    [Infinity, "text-sm"],
  ],
};

export function titleSizeClass(name: string, size: TitleSize): string {
  const n = [...name].length;
  return STEPS[size].find(([max]) => n <= max)![1];
}

/** Shared wrapping rules: balanced lines, long words break instead of overflowing, never "…". */
export const TITLE_WRAP = "text-balance [overflow-wrap:anywhere] hyphens-auto whitespace-normal";

export function AssetTitle({
  name,
  fullName,
  size,
  as: Tag = "span",
  className,
}: {
  name: string;
  /** The full CoinGecko name, shown as the tooltip when it differs. */
  fullName?: string | null;
  size: TitleSize;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  // A single word too long for the line ("TwoStrangers" on a narrow card) shrinks the title
  // instead of splitting mid-word; only something that still can't fit at 70% breaks.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      if (!el.clientWidth) return;
      el.style.fontSize = "";
      el.style.overflowWrap = "normal";
      let px = parseFloat(getComputedStyle(el).fontSize);
      const min = px * 0.7;
      while (el.scrollWidth > el.clientWidth + 1 && px > min) {
        px -= 1;
        el.style.fontSize = `${px}px`;
      }
      el.style.overflowWrap = "";
    };
    fit();
    // Widths change when the web font arrives; measure again then.
    let live = true;
    void document.fonts?.ready.then(() => live && fit());
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [name]);
  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={cn(TITLE_WRAP, "min-w-0", titleSizeClass(name, size), className)}
      title={fullName ?? name}
    >
      {name}
    </Tag>
  );
}
