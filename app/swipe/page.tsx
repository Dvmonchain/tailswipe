import type { Metadata } from "next";
import { SwipeScreen } from "@/components/swipe/SwipeScreen";

export const metadata: Metadata = {
  title: "Swipe · Tailswipe",
};

export default function SwipePage() {
  return <SwipeScreen />;
}
