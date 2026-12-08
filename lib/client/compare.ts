"use client";

import { useSyncExternalStore } from "react";
import { MAX_COMPARE } from "@/lib/compare/series";

/** Assets picked for "Compare" in the screener (kept for this browser tab only). */
export interface ComparePick {
  id: string;
  symbol: string;
}

const KEY = "tailswipe:compare";
const EMPTY: ComparePick[] = [];
let picks: ComparePick[] | null = null;
const listeners = new Set<() => void>();

function read(): ComparePick[] {
  if (picks) return picks;
  try {
    const raw = typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as ComparePick[]) : [];
    picks = Array.isArray(v) ? v.filter((p) => p && typeof p.id === "string").slice(0, MAX_COMPARE) : [];
  } catch {
    picks = [];
  }
  return picks;
}

function write(next: ComparePick[]) {
  picks = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: keep in memory */
  }
  listeners.forEach((l) => l());
}

export function useComparePicks(): ComparePick[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => EMPTY,
  );
}

/** Adds or removes an asset. Returns "added", "removed" or "full" (already 3 picked). */
export function toggleCompare(p: ComparePick): "added" | "removed" | "full" {
  const cur = read();
  if (cur.some((x) => x.id === p.id)) {
    write(cur.filter((x) => x.id !== p.id));
    return "removed";
  }
  if (cur.length >= MAX_COMPARE) return "full";
  write([...cur, p]);
  return "added";
}

export const clearCompare = () => write([]);
