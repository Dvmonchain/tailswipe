import type { NextConfig } from "next";
import { demoWatchConfig } from "./lib/demo/watch";

const isDev = process.env.NODE_ENV === "development";
const onVercel = Boolean(process.env.VERCEL);

/**
 * Content Security Policy (D28). Header-based, without nonces: nonces need fully
 * dynamic rendering and are incompatible with Partial Prerendering, which this
 * app uses. The browser only talks to our own origin: CoinGecko, Jupiter, the
 * Solana RPC and Anthropic are all called server-side.
 * - img-src https: token logos come from many hosts (GeckoTerminal, IPFS gateways…)
 * - connect-src ws://localhost:* Android Mobile Wallet Adapter's local association
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  `connect-src 'self' ws://localhost:* wss://localhost:*${isDev ? " ws: http://localhost:*" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "worker-src 'self' blob:",
  ...(onVercel ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ...(onVercel
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

// Demo recording only: a watch-only wallet, never in a Vercel build (lib/demo/watch.ts).
const demoWatch = demoWatchConfig(process.env);

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_DEMO_WATCH_ADDRESS: demoWatch.address ?? "" },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // The dev-only badge overlaps bottom-left controls on phones (and blocks e2e clicks).
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
