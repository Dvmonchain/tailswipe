"use client";

/** Light haptic tick where supported (Android Chrome). Silently no-ops elsewhere. */
export function haptic(pattern: number | number[] = 12) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    // some browsers throw when vibrate is blocked by permissions policy
  }
}
