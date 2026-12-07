import type { ReasonTone } from "./score";

export interface ToneReason {
  text: string;
  tone: ReasonTone;
}

const isRisk = (r: ToneReason) => r.tone === "bad" || r.tone === "warn";

/**
 * The reasons shown on a card: warnings next to positives, never one-sided.
 * The first risk is always included, because it is the one the summary's
 * "Main risk" line names (pipeline `topRisk`). Then the strongest positive,
 * then the next risk, then anything left, up to `max`.
 */
export function cardReasons(reasons: readonly ToneReason[], max = 3): ToneReason[] {
  const risks = reasons.filter(isRisk);
  const goods = reasons.filter((r) => r.tone === "good");
  const picked: ToneReason[] = [];
  const take = (r: ToneReason | undefined) => {
    if (r && picked.length < max && !picked.includes(r)) picked.push(r);
  };
  take(risks[0]);
  take(goods[0]);
  take(risks[1]);
  take(goods[1]);
  for (const r of [...risks, ...goods]) take(r);
  return picked;
}
