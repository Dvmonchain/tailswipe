"use client";

import { Globe2, X } from "lucide-react";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { cn } from "@/lib/utils";

export const ELIGIBILITY_TEXT =
  "Tokenized stocks may not be available in your country (e.g. not for US persons). Check the issuer's terms.";

/**
 * One-time, dismissible notice shown the first time someone meets a tokenized stock, ETF or
 * commodity. It informs only: nothing is ever blocked by location.
 */
export function EligibilityNotice({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { rwaNoticeSeen } = useSettings();
  if (rwaNoticeSeen) return null;
  return (
    <div
      role="note"
      aria-label="Eligibility notice"
      className={cn(
        "flex items-start gap-2 rounded-xl bg-sky-400/10 text-sky-100 ring-1 ring-sky-400/25 ring-inset",
        compact ? "p-2.5 text-xs" : "p-3 text-sm",
        className,
      )}
    >
      <Globe2 aria-hidden className="mt-0.5 size-4 shrink-0 text-sky-300" />
      <p className="flex-1">{ELIGIBILITY_TEXT}</p>
      <button
        type="button"
        onClick={() => updateSettings({ rwaNoticeSeen: true })}
        className="-m-1 grid size-7 shrink-0 place-items-center rounded-full text-sky-200 hover:bg-sky-400/15"
        aria-label="Dismiss eligibility notice"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
