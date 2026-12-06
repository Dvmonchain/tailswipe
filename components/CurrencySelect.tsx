"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { SUPPORTED_CURRENCIES, isCurrency } from "@/lib/currency";

const NAMES: Record<string, string> = {
  NGN: "Nigerian naira",
  KES: "Kenyan shilling",
  GHS: "Ghanaian cedi",
  ZAR: "South African rand",
  USD: "US dollar",
  EUR: "Euro",
  GBP: "British pound",
  INR: "Indian rupee",
  BRL: "Brazilian real",
  PHP: "Philippine peso",
  IDR: "Indonesian rupiah",
  TRY: "Turkish lira",
  MXN: "Mexican peso",
  CAD: "Canadian dollar",
  AUD: "Australian dollar",
};

export function CurrencySelect({ className }: { className?: string }) {
  const { currency } = useSettings();
  return (
    <Select value={currency} onValueChange={(v) => isCurrency(v) && updateSettings({ currency: v })}>
      <SelectTrigger className={className} aria-label={`Display currency: ${NAMES[currency]}`} size="sm">
        {/* Show only the code in the trigger; the list shows full names. */}
        <SelectValue>{currency}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {SUPPORTED_CURRENCIES.map((c) => (
          <SelectItem key={c} value={c}>
            <span className="font-mono">{c}</span>
            <span className="text-muted-foreground">{NAMES[c]}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
