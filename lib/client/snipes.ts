"use client";

import { useSyncExternalStore } from "react";
import type { Snipe } from "@/lib/snipes/types";

/**
 * My Snipes: successful buys, stored in this browser (newest first).
 * Same tiny external-store pattern as settings. See DECISIONS D21.
 */
const KEY = "tailswipe:snipes:v1";
const MAX = 200;
const EMPTY: Snipe[] = [];
let state: Snipe[] | null = null;
const listeners = new Set<() => void>();

function load(): Snipe[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? (v as Snipe[]) : [];
  } catch {
    return [];
  }
}

function snapshot(): Snipe[] {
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

export function addSnipe(s: Snipe) {
  const next = [s, ...snapshot().filter((x) => x.signature !== s.signature)].slice(0, MAX);
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage blocked: still shown this session
  }
  listeners.forEach((l) => l());
}

export function removeSnipe(signature: string) {
  state = snapshot().filter((x) => x.signature !== signature);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  listeners.forEach((l) => l());
}

/** All snipes, or only those bought by `wallet` when given. */
export function useSnipes(wallet?: string | null): Snipe[] {
  const all = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  return wallet ? all.filter((s) => s.wallet === wallet) : all;
}
