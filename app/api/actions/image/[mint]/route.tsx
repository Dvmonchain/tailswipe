import { ImageResponse } from "next/og";
import { LEVEL_LABEL } from "@/lib/blinks/action";
import { formatMoney } from "@/lib/currency";
import { isSolanaAddress } from "@/lib/solana/address";
import { getTokenDetail } from "@/lib/token/detail";

/** Square PNG for the Blink card (Actions spec: icon must be PNG, SVG or WebP over https). */
const SIZE = 600;
const LEVEL_COLOR = { green: "#22c55e", yellow: "#f59e0b", red: "#ef4444" } as const;

export async function GET(_req: Request, ctx: RouteContext<"/api/actions/image/[mint]">) {
  const { mint } = await ctx.params;
  let symbol = "Tailswipe";
  let name = "Swipe the long tail";
  let level: keyof typeof LEVEL_COLOR | null = null;
  let score: number | null = null;
  let price: string | null = null;
  if (isSolanaAddress(mint)) {
    try {
      const { card } = await getTokenDetail(mint, null);
      symbol = card.symbol;
      name = card.name;
      level = card.safety.level;
      score = card.safety.score;
      price = card.priceUsd === null ? null : formatMoney(card.priceUsd, "USD");
    } catch {
      // Fall back to the generic card.
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 48,
          background: "linear-gradient(135deg, #1a1033 0%, #0b0b12 55%, #062a26 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: "#c4b5fd" }}>Tailswipe</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", fontSize: symbol.length > 8 ? 64 : 96, fontWeight: 800 }}>${symbol}</div>
          <div style={{ display: "flex", fontSize: 30, color: "#a1a1aa" }}>{name.slice(0, 40)}</div>
          {price && <div style={{ display: "flex", fontSize: 40, marginTop: 8 }}>{price}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          {level ? (
            <div
              style={{
                display: "flex",
                fontSize: 30,
                fontWeight: 700,
                padding: "10px 22px",
                borderRadius: 999,
                color: LEVEL_COLOR[level],
                border: `3px solid ${LEVEL_COLOR[level]}`,
              }}
            >
              {LEVEL_LABEL[level]} · {score}/100
            </div>
          ) : (
            <div style={{ display: "flex" }} />
          )}
          <div style={{ display: "flex", fontSize: 20, color: "#a1a1aa" }}>Data by CoinGecko API</div>
        </div>
      </div>
    ),
    { width: SIZE, height: SIZE, headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } },
  );
}
