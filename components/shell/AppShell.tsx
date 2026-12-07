"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { ApiToggle } from "@/components/api/ApiTag";
import { CurrencySelect } from "@/components/CurrencySelect";
import { Logo } from "@/components/Logo";
import { SettingsSheet } from "@/components/settings/SettingsSheet";
import { WalletButton } from "@/components/wallet/WalletButton";
import { useWatchlist } from "@/lib/client/watchlist";
import { cn } from "@/lib/utils";
import { AppSidebar } from "./AppSidebar";
import { LiveTicker } from "./LiveTicker";
import { SearchBox } from "./SearchBox";

/**
 * The app frame: desktop icon rail, header (search, currency, settings,
 * wallet) and the live ticker. `fill` pins the page to the viewport (swipe deck).
 */
export function AppShell({
  children,
  fill = false,
  ticker = true,
}: {
  children: React.ReactNode;
  fill?: boolean;
  ticker?: boolean;
}) {
  const saved = useWatchlist().length;
  return (
    <div className="flex min-h-dvh">
      <AppSidebar />
      <div className={cn("flex min-w-0 flex-1 flex-col", fill && "h-dvh overflow-hidden")}>
        <header className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
          <Logo compact className="lg:hidden" />
          <div className="flex flex-1 items-center justify-end gap-2 md:justify-start">
            <SearchBox />
          </div>
          <div className="flex items-center gap-2">
            <ApiToggle className="max-md:hidden" />
            <Link
              href="/saved"
              aria-label={`Watchlist${saved ? `, ${saved} saved` : ""}`}
              className="relative grid size-10 place-items-center rounded-full bg-surface text-muted-foreground ring-1 ring-white/[0.08] hover:text-foreground lg:hidden"
            >
              <Star className={cn("size-[18px]", saved > 0 && "fill-honey text-honey")} aria-hidden />
            </Link>
            <CurrencySelect className="w-[84px] max-[380px]:hidden" />
            <SettingsSheet />
            <WalletButton />
          </div>
        </header>
        {ticker && <LiveTicker />}
        {children}
      </div>
    </div>
  );
}
