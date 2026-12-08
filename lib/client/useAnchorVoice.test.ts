import { describe, expect, it } from "vitest";
import { scoreVoice, toSentences } from "./useAnchorVoice";

describe("toSentences", () => {
  it("splits a script into short sentences for the speech engine", () => {
    expect(toSentences("Good evening, swipers! Fresh pools just dropped. Let's see what's hot.")).toEqual([
      "Good evening, swipers!",
      "Fresh pools just dropped.",
      "Let's see what's hot.",
    ]);
  });

  it("keeps a trailing fragment without punctuation", () => {
    expect(toSentences("Fifteen seconds. Tops. Starting... now")).toEqual([
      "Fifteen seconds.",
      "Tops.",
      "Starting...",
      "now",
    ]);
  });
});

describe("scoreVoice", () => {
  const best = (voices: { name: string; lang: string }[]) =>
    [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0]!.name;

  it("prefers natural female voices over plain ones", () => {
    expect(
      best([
        { name: "Samantha", lang: "en-US" },
        { name: "Microsoft Ava Online (Natural) - English (United States)", lang: "en-US" },
        { name: "Google US English", lang: "en-US" },
      ]),
    ).toBe("Microsoft Ava Online (Natural) - English (United States)");
  });

  it("prefers a downloaded premium voice on Apple devices", () => {
    expect(
      best([
        { name: "Samantha", lang: "en-US" },
        { name: "Zoe (Premium)", lang: "en-US" },
      ]),
    ).toBe("Zoe (Premium)");
  });

  it("never picks a male voice when a female one exists", () => {
    expect(
      best([
        { name: "Daniel (Enhanced)", lang: "en-GB" },
        { name: "Google UK English Male", lang: "en-GB" },
        { name: "Microsoft Guy Online (Natural)", lang: "en-US" },
        { name: "Karen", lang: "en-AU" },
      ]),
    ).toBe("Karen");
    expect(scoreVoice({ name: "Google UK English Female", lang: "en-GB" })).toBeGreaterThan(0);
  });

  it("ignores non-English voices", () => {
    expect(scoreVoice({ name: "Amélie", lang: "fr-CA" })).toBeLessThan(-50);
  });
});
