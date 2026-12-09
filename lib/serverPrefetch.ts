import "server-only";

/** Don't hold a page for a slow upstream: past this, the browser fetches the data itself. */
export const PREFETCH_BUDGET_MS = 1500;

/**
 * Server-side data for a page's first paint (D30). Resolves to null on error,
 * after the budget, or when SERVER_PREFETCH=off (e2e tests mock the API in the
 * browser). The work keeps running after a timeout, so caches still warm up.
 */
export async function prefetchWithin<T>(
  work: () => Promise<T>,
  budgetMs = PREFETCH_BUDGET_MS,
): Promise<T | null> {
  if (process.env.SERVER_PREFETCH === "off") return null;
  const job = work().catch(() => null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), budgetMs);
  });
  const result = await Promise.race([job, timeout]);
  clearTimeout(timer);
  return result;
}
