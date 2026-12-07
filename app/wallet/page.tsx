import type { Metadata } from "next";
import { Suspense } from "react";
import { WalletScreen } from "@/components/snipes/WalletScreen";

export const metadata: Metadata = {
  title: "My Snipes · Tailswipe",
};

export default function WalletPage() {
  // The tab comes from ?tab=, which is only known at request time.
  return (
    <Suspense>
      <WalletScreen />
    </Suspense>
  );
}
