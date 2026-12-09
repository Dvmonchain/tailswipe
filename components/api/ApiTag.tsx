"use client";

import { Code2 } from "lucide-react";
import { ENDPOINTS, UI_SECTIONS, type UiSection } from "@/lib/coingecko/registry";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { track } from "@/lib/client/track";
import { cn } from "@/lib/utils";

/**
 * "Show the API" overlay: when enabled, each data section shows exactly which
 * CoinGecko endpoint powers it and how long we cache it. Driven by the
 * endpoint registry, so it can't drift from the server.
 */
export function ApiTag({ section, className }: { section: UiSection; className?: string }) {
  const { showApi } = useSettings();
  if (!showApi) return null;
  return (
    <div
      className={cn(
        "border-sol-teal/50 bg-sol-teal/5 rounded-lg border border-dashed px-2 py-1.5 font-mono text-[10.5px] leading-snug",
        className,
      )}
    >
      {UI_SECTIONS[section].map((id) => {
        const e = ENDPOINTS[id];
        return (
          <a
            key={id}
            href={e.docs}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sol-teal block truncate hover:underline"
            title={`${e.purpose} · cached ${e.ttlSeconds}s`}
          >
            GET {e.path} <span className="text-muted-foreground">· {e.ttlSeconds}s</span>
          </a>
        );
      })}
    </div>
  );
}

/** Header toggle for the overlay. */
export function ApiToggle({ className }: { className?: string }) {
  const { showApi } = useSettings();
  return (
    <button
      type="button"
      onClick={() => {
        if (!showApi) track("api_overlay_on");
        updateSettings({ showApi: !showApi });
      }}
      aria-pressed={showApi}
      aria-label={showApi ? "Hide API sources" : "Show the API behind each section"}
      title="Show the API"
      className={cn(
        "grid size-8 place-items-center rounded-full ring-1 transition ring-inset",
        showApi
          ? "bg-sol-teal/15 text-sol-teal ring-sol-teal/40"
          : "text-muted-foreground ring-border hover:text-foreground",
        className,
      )}
    >
      <Code2 className="size-4" aria-hidden />
    </button>
  );
}
