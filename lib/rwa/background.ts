import "server-only";
import { after } from "next/server";
import { currentBuild } from "./resolver";
import { currentBuyChecks } from "./tradable";

/**
 * Keep this process's tokenized-asset work alive after the response: the universe build and the
 * $1 buy checks. On Vercel a function stops when its response is done unless work is handed to
 * `after()`; locally this changes nothing. Call it from route handlers after reading data.
 *
 * One request per process holds each piece of work, not every request that arrives while it runs:
 * otherwise each of them stays open until Vercel's 300 s limit (a pile of timeouts and wasted
 * function time). The holder lets go at KEEP_MS, before that limit; the build saves its progress
 * as it goes, so whatever is left resumes on a later request.
 */
export const KEEP_MS = 280_000;

const g = globalThis as unknown as { __tsKeepers?: Map<string, Promise<unknown>> };
const keepers = (g.__tsKeepers ??= new Map());

/** Holds `work` through `schedule` (after() on Vercel) unless this process already holds `name`. */
export function keepOnce(
  name: string,
  work: Promise<unknown> | null,
  schedule: (task: () => Promise<unknown>) => void = after,
  keepMs = KEEP_MS,
): boolean {
  if (!work || keepers.has(name)) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const held = Promise.race([
    work.catch(() => {}),
    new Promise((resolve) => {
      timer = setTimeout(resolve, keepMs);
    }),
  ]).finally(() => {
    clearTimeout(timer);
    keepers.delete(name);
  });
  keepers.set(name, held);
  schedule(() => held);
  return true;
}

export function keepRwaWorkAlive() {
  keepOnce("rwa:build", currentBuild());
  keepOnce("rwa:buychecks", currentBuyChecks());
}
