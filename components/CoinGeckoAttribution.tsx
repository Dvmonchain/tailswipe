import { cn } from "@/lib/utils";

/** Required attribution wherever CoinGecko data appears. */
export function CoinGeckoAttribution({ className }: { className?: string }) {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1 text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline",
        className,
      )}
    >
      Data by <span className="font-medium">CoinGecko API</span>
    </a>
  );
}
