"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** One reason row: h-5 (20px) plus space-y-1 (4px). */
const REASON_ROW = 24;
/** Gap between the summary box and the reasons (gap-2). */
const GAP = 8;
/** Padding a clamped summary box saves (py-2.5 and mb-1 instead of p-3.5 and mb-1.5). */
const COMPACT_SAVING = 10;

/**
 * Fits the card's 15-second read and its reasons into the height left on the card, so text never
 * spills past the card edge (or shows through the card behind). Everything is measured in the
 * browser (real line height, real box padding): the whole summary first, then as many whole reason
 * lines as fit. If even the summary is too tall, it is clamped to the whole lines that fit; the full
 * text is always in Details.
 */
export function useCardFit(reasonCount: number) {
  const regionRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ reasons: reasonCount, summaryLines: 0 });

  useLayoutEffect(() => {
    const region = regionRef.current;
    const summary = summaryRef.current;
    const p = summary?.querySelector<HTMLElement>("[data-summary-text]");
    if (!region || !summary || !p) return;

    const measure = () => {
      const avail = region.clientHeight;
      if (avail <= 0) return;
      const lh = parseFloat(getComputedStyle(p).lineHeight) || 24;
      // Natural size: lift the clamp for the measurement.
      const prev = p.style.webkitLineClamp;
      const wasClamped = Boolean(prev) && prev !== "unset";
      p.style.webkitLineClamp = "unset";
      const textH = p.scrollHeight;
      const chrome = summary.offsetHeight - p.offsetHeight;
      p.style.webkitLineClamp = prev;
      // A clamped box has 10px less padding (see SummaryReader): work out both sizes either way,
      // so the result never flips back and forth.
      const fullChrome = wasClamped ? chrome + COMPACT_SAVING : chrome;
      const clampedChrome = fullChrome - COMPACT_SAVING;
      const natural = fullChrome + textH;

      let lines = 0;
      let reasons = 0;
      if (natural <= avail) {
        reasons = Math.max(0, Math.min(reasonCount, Math.floor((avail - natural - GAP + 4) / REASON_ROW)));
      } else {
        lines = Math.max(1, Math.floor((avail - clampedChrome) / lh));
      }
      setFit((f) => (f.reasons === reasons && f.summaryLines === lines ? f : { reasons, summaryLines: lines }));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(region);
    ro.observe(summary);
    // Web fonts change line breaks once they load.
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [reasonCount]);

  return { regionRef, summaryRef, ...fit };
}
