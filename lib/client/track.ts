"use client";

import type { ClientEvent } from "@/lib/analytics/events";

/**
 * Batches anonymous events and sends them every few seconds, or when the page
 * is hidden (sendBeacon). No identifiers are attached.
 */
let queue: ClientEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.slice(0, 30) });
  queue = queue.slice(30);
  try {
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/events", blob)) {
      void fetch("/api/events", {
        method: "POST",
        body,
        headers: { "content-type": "application/json" },
        keepalive: true,
      });
    }
  } catch {
    // analytics must never break the app
  }
  if (queue.length) timer = setTimeout(flush, 1000);
}

export function track(event: ClientEvent) {
  if (typeof window === "undefined") return;
  queue.push(event);
  if (!listening) {
    listening = true;
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  }
  timer ??= setTimeout(flush, 4000);
}
