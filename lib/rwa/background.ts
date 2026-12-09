import "server-only";
import { after } from "next/server";
import { currentBuild } from "./resolver";
import { currentBuyChecks } from "./tradable";

/**
 * Keep this process's tokenized-asset work alive after the response: the universe build and the
 * $1 buy checks. On Vercel a function stops when its response is done unless work is handed to
 * `after()`; locally this changes nothing. Call it from route handlers after reading data.
 */
export function keepRwaWorkAlive() {
  const build = currentBuild();
  if (build) after(() => build.catch(() => {}));
  const checks = currentBuyChecks();
  if (checks) after(() => checks.catch(() => {}));
}
