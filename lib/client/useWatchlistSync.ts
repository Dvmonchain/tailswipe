"use client";

import { useCallback, useState } from "react";
import { hashItems, syncMessage, type WatchItem } from "@/lib/watchlist/types";
import { ApiError, fetchJson } from "./api";
import { useWalletShell } from "./wallet";
import { replaceWatchlist, useWatchlist } from "./watchlist";

const toBase64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));

/**
 * "Sync with wallet": the wallet signs a message (free, no transaction) and the server merges this
 * device's watchlist with the one saved for that wallet, so it follows you across devices.
 */
export function useWatchlistSync() {
  const items = useWatchlist();
  const { address, signMessage, connected } = useWalletShell();
  const [state, setState] = useState<{
    status: "idle" | "signing" | "syncing" | "done" | "error";
    message?: string;
  }>({
    status: "idle",
  });

  const sync = useCallback(async () => {
    if (!address || !signMessage) return;
    try {
      setState({ status: "signing" });
      const time = new Date().toISOString();
      const message = syncMessage(address, time, await hashItems(items));
      const sig = await signMessage(new TextEncoder().encode(message));
      setState({ status: "syncing" });
      const res = await fetchJson<{ items: WatchItem[]; syncedAt: string }>("/api/watchlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: address, time, items, signature: toBase64(sig) }),
      });
      replaceWatchlist(res.items);
      setState({
        status: "done",
        message: `Synced ${res.items.length} saved asset${res.items.length === 1 ? "" : "s"}.`,
      });
    } catch (e) {
      const rejected = e instanceof Error && /reject|denied|cancel/i.test(e.message);
      setState({
        status: "error",
        message: rejected
          ? "Signature cancelled. Nothing was synced."
          : e instanceof ApiError
            ? e.message
            : "Couldn't sync right now. Please try again.",
      });
    }
  }, [address, signMessage, items]);

  return { canSync: connected && !!signMessage, sync, state };
}
