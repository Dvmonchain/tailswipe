/**
 * Demo-only "watch" wallet (recording the submission video): shows a real public address's
 * balances and real Jupiter quotes, but can't sign anything.
 *
 * Enabled only for a local build with DEMO_WATCH=1 and a valid DEMO_WATCH_ADDRESS. Never on
 * Vercel: `VERCEL` is set in every Vercel build, and next.config.ts only inlines the address when
 * this returns enabled, so the production bundle has no watch wallet at all.
 */
const BASE58_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export interface DemoWatchConfig {
  enabled: boolean;
  address: string | null;
}

export function demoWatchConfig(env: Record<string, string | undefined>): DemoWatchConfig {
  const address = env.DEMO_WATCH_ADDRESS?.trim() ?? "";
  const enabled = env.DEMO_WATCH === "1" && !env.VERCEL && !env.VERCEL_ENV && BASE58_ADDRESS.test(address);
  return { enabled, address: enabled ? address : null };
}
