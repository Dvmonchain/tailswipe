"use client";

import { Moon, Settings2, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useId, useState } from "react";
import { CurrencySelect } from "@/components/CurrencySelect";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { BUY_PRESETS_USD } from "@/lib/swap/constants";
import { cn } from "@/lib/utils";

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="space-y-0.5">
        <span className="block text-sm font-medium">{label}</span>
        <span className="text-muted-foreground block text-xs">{hint}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} className="mt-0.5" />
    </div>
  );
}

export function SettingsSheet() {
  const s = useSettings();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Settings"
        className="text-muted-foreground ring-border hover:text-foreground grid size-8 place-items-center rounded-full ring-1 ring-inset"
      >
        <Settings2 className="size-4" aria-hidden />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-sm">
          <SheetHeader>
            <SheetTitle>Settings</SheetTitle>
            <SheetDescription>Saved on this device.</SheetDescription>
          </SheetHeader>
          <div className="space-y-6 px-4 pb-8">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium">Currency</span>
              <CurrencySelect className="w-[96px]" />
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-medium">Default buy amount</legend>
              <div className="grid grid-cols-3 gap-2">
                {BUY_PRESETS_USD.map((usd) => (
                  <button
                    key={usd}
                    type="button"
                    aria-pressed={s.defaultBuyUsd === usd}
                    onClick={() => updateSettings({ defaultBuyUsd: usd })}
                    className={cn(
                      "rounded-xl border py-2 font-mono text-sm",
                      s.defaultBuyUsd === usd
                        ? "border-safe bg-safe/15 text-safe"
                        : "border-border hover:bg-muted",
                    )}
                  >
                    ${usd}
                  </button>
                ))}
              </div>
            </fieldset>

            <ToggleRow
              label="Quick mode"
              hint="Swipe right on a green token to go straight to your wallet's approval, with no buy sheet. Yellow and red tokens always show the sheet."
              checked={s.quickMode}
              onChange={(v) => updateSettings({ quickMode: v })}
            />
            <ToggleRow
              label="High-risk only"
              hint="Swipe shows only red (high-risk) tokens instead of safer and caution ones. Buying them always needs an extra confirmation."
              checked={s.showRisky}
              onChange={(v) => updateSettings({ showRisky: v })}
            />
            <ToggleRow
              label="Show the API"
              hint="Label every section with the CoinGecko endpoint behind it."
              checked={s.showApi}
              onChange={(v) => updateSettings({ showApi: v })}
            />

            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium">Theme</span>
              <div className="bg-muted flex gap-1 rounded-full p-0.5" role="radiogroup" aria-label="Theme">
                {(
                  [
                    ["dark", Moon],
                    ["light", Sun],
                  ] as const
                ).map(([t, Icon]) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={resolvedTheme === t}
                    onClick={() => setTheme(t)}
                    className={cn(
                      "flex items-center gap-1 rounded-full px-3 py-1 text-xs capitalize",
                      resolvedTheme === t ? "bg-background shadow-sm" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden /> {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-border grid gap-2 border-t pt-4">
              <Button
                variant="outline"
                onClick={() => (updateSettings({ onboarded: false }), setOpen(false))}
              >
                Replay the intro
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/how-it-works">How Tailswipe works</Link>
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
