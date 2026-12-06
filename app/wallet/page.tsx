import type { Metadata } from "next";
import { WalletScreen } from "@/components/snipes/WalletScreen";

export const metadata: Metadata = {
  title: "My Snipes · Tailswipe",
};

export default function WalletPage() {
  return <WalletScreen />;
}
