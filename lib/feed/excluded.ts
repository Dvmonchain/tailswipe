/**
 * Majors, stables, wrapped assets and liquid-staking tokens. Pools whose base
 * token is one of these are not "long tail" and are dropped from the feed.
 */
export const EXCLUDED_MINTS = new Set<string>([
  "So11111111111111111111111111111111111111112", // SOL / wSOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", // USDS
  "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB", // USD1
  "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", // mSOL
  "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", // jitoSOL
  "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1", // bSOL
  "jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v", // JupSOL
  "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs", // wETH (Wormhole)
  "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij", // cbBTC
  "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh", // wBTC (Wormhole)
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", // JUP
]);

/**
 * Backstop: base tokens using a major/stable symbol are dropped too. Look-alike
 * "USDC"/"SOL" tokens on new pools are almost always impersonation scams.
 */
export const EXCLUDED_SYMBOLS = new Set<string>([
  "SOL",
  "WSOL",
  "USDC",
  "USDT",
  "PYUSD",
  "USDS",
  "USD1",
  "USDE",
  "DAI",
  "MSOL",
  "JITOSOL",
  "BSOL",
  "JUPSOL",
  "WETH",
  "ETH",
  "WBTC",
  "CBBTC",
  "BTC",
]);
