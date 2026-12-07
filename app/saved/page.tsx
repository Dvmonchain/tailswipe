import type { Metadata } from "next";
import { WatchlistScreen } from "@/components/watchlist/WatchlistScreen";

export const metadata: Metadata = {
  title: "Watchlist · Tailswipe",
};

export default function SavedPage() {
  return <WatchlistScreen />;
}
