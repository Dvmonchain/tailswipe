import { cn } from "@/lib/utils";

/** Required attribution wherever CoinGecko data appears. */
export function CoinGeckoAttribution({ className }: { className?: string }) {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[11px] underline-offset-2 hover:underline",
        className,
      )}
    >
      Data by <span className="font-medium">CoinGecko API</span>
    </a>
  );
}
