"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Gap between the summary box and the reasons (gap-2). */
const GAP = 8;
/** Space between reason rows (space-y-1). */
const ROW_GAP = 4;
/** Gap between the card's blocks (gap-3; gap-2 on short screens; 8 is the safe lower bound). */
const BLOCK_GAP = 8;
/** Padding a clamped summary box saves (py-2.5 and mb-1 instead of p-3.5 and mb-1.5). */
const COMPACT_SAVING = 10;
/** The fewest whole summary lines worth showing before giving up optional blocks for room. */
const MIN_LINES = 2;

/**
 * Fits the card's 15-second read and its reasons into the height left on the card, so text never
 * spills past the card edge (or shows through the card behind). Everything is measured in the
 * browser (real line height, real box padding, the real height of each reason, which may wrap):
 *
 * 1. If the whole summary fits, show it plus as many whole reasons as fit.
 * 2. Otherwise show the whole lines that fit and a "Read all" button opens the rest.
 * 3. On very short cards, optional blocks (in order: the chart, then the stat chips; both are in
 *    Details) are hidden until at least two summary lines fit. Their heights are remembered, so
 *    the decision doesn't flip back and forth as they come and go.
 */
export function useCardFit(reasonCount: number) {
  const regionRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDListElement>(null);
  const heights = useRef<number[]>([]);
  const [fit, setFit] = useState({ reasons: reasonCount, summaryLines: 0, hide: 0 });

  useLayoutEffect(() => {
    const region = regionRef.current;
    const summary = summaryRef.current;
    const p = summary?.querySelector<HTMLElement>("[data-summary-text]");
    if (!region || !summary || !p) return;

    const optional = [chartRef.current, chipsRef.current];
    const optionalCount = optional.length;
    const measure = () => {
      // Remember each optional block's height while it is shown (0 = hidden by CSS: nothing to gain).
      for (let i = 0; i < optionalCount; i++) {
        const el = optional[i];
        if (el && !el.hidden) heights.current[i] = el.offsetHeight > 0 ? el.offsetHeight + BLOCK_GAP : 0;
      }
      const hiddenNow = optional.filter((el) => el?.hidden).length;
      // The region's height with every optional block shown.
      let base = region.clientHeight;
      for (let i = 0; i < hiddenNow; i++) base -= heights.current[i] ?? 0;

      const lh = parseFloat(getComputedStyle(p).lineHeight) || 24;
      // Natural size: lift the clamp for the measurement.
      const prev = p.style.maxHeight;
      const wasClamped = prev !== "" && prev !== "none";
      p.style.maxHeight = "none";
      const textH = p.scrollHeight;
      const chrome = summary.offsetHeight - p.offsetHeight;
      p.style.maxHeight = prev;
      // A clamped box has 10px less padding (see SummaryReader): work out both sizes either way.
      const fullChrome = wasClamped ? chrome + COMPACT_SAVING : chrome;
      const clampedChrome = fullChrome - COMPACT_SAVING;
      const natural = fullChrome + textH;
      const minUseful = Math.min(natural, clampedChrome + MIN_LINES * lh);

      // Hide optional blocks, in order, only while the summary can't show its minimum.
      let hide = 0;
      let avail = base;
      while (avail < minUseful && hide < optionalCount) {
        avail += heights.current[hide] ?? 0;
        hide++;
      }
      if (avail <= 0) return;

      let lines = 0;
      let reasons = 0;
      if (natural <= avail) {
        // Each reason's real height (they wrap), measured with all of them shown.
        const rows = [...region.querySelectorAll<HTMLElement>("[data-reason]")];
        let used = natural + GAP;
        for (const li of rows) {
          const was = li.hidden;
          li.hidden = false;
          const h = li.offsetHeight;
          li.hidden = was;
          if (used + h > avail) break;
          used += h + ROW_GAP;
          reasons++;
        }
        reasons = Math.min(reasons, reasonCount);
      } else {
        lines = Math.max(1, Math.floor((avail - clampedChrome) / lh));
      }
      setFit((f) =>
        f.reasons === reasons && f.summaryLines === lines && f.hide === hide
          ? f
          : { reasons, summaryLines: lines, hide },
      );
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(region);
    ro.observe(summary);
    // Web fonts change line breaks once they load.
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [reasonCount]);

  return { regionRef, summaryRef, chartRef, chipsRef, ...fit };
}
