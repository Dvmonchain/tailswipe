"use client";

import { useSyncExternalStore } from "react";

/**
 * A tiny localStorage-backed store shared across tabs (same pattern as
 * settings and snipes). Server snapshot is `fallback`, so SSR stays stable.
 */
export function createLocalStore<T>(key: string, fallback: T, validate: (v: unknown) => v is T) {
  let state: T | null = null;
  const listeners = new Set<() => void>();

  const load = (): T => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const v = JSON.parse(raw) as unknown;
      return validate(v) ? v : fallback;
    } catch {
      return fallback;
    }
  };
  const get = (): T => (state ??= load());
  const set = (next: T) => {
    state = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // storage blocked: kept for this session
    }
    listeners.forEach((l) => l());
  };
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        state = load();
        listeners.forEach((l) => l());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(fn);
      window.removeEventListener("storage", onStorage);
    };
  };
  const use = () => useSyncExternalStore(subscribe, get, () => fallback);
  return { get, set, use };
}
