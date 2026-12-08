import { describe, expect, it } from "vitest";
import { toSentences } from "./useAnchorVoice";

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
