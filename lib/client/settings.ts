"use client";

import { useSyncExternalStore } from "react";
import { isCurrency, type Currency } from "@/lib/currency";

/**
 * User settings, persisted in localStorage (theme lives in next-themes). A tiny external store so any
 * component can read settings without prop drilling or a context re-render
 * cascade. The server snapshot is the defaults, so SSR is deterministic.
 */
export interface Settings {
  currency: Currency;
  /** True once the user picked a currency (vs. the NGN default). */
  currencyChosen: boolean;
  defaultBuyUsd: number;
  quickMode: boolean;
  showRisky: boolean;
  /** RWA tabs: also show assets that can't be bought on Solana right now (after buyable ones). */
  showViewOnly: boolean;
  onboarded: boolean;
  showApi: boolean;
  /** The one-time tokenized-stock eligibility notice was dismissed. */
  rwaNoticeSeen: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  /** Naira for everyone until they pick another currency (product decision, 2026-12-10). */
  currency: "NGN",
  currencyChosen: false,
  defaultBuyUsd: 1,
  quickMode: false,
  showRisky: false,
  showViewOnly: false,
  onboarded: false,
  showApi: false,
  rwaNoticeSeen: false,
};

const KEY = "tailswipe:settings:v1";
let state: Settings | null = null;
const listeners = new Set<() => void>();

function load(): Settings {
  let saved: Partial<Settings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
  } catch {
    saved = {};
  }
  const merged: Settings = { ...DEFAULT_SETTINGS, ...saved };
  if (!merged.currencyChosen || !isCurrency(merged.currency)) {
    merged.currency = DEFAULT_SETTINGS.currency;
  }
  return merged;
}

function getSnapshot(): Settings {
  if (state === null) state = load();
  return state;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((l) => l());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function updateSettings(patch: Partial<Settings>) {
  const next = { ...getSnapshot(), ...patch };
  if (patch.currency) next.currencyChosen = true;
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage full or blocked: settings still apply for this session
  }
  listeners.forEach((l) => l());
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_SETTINGS);
}
