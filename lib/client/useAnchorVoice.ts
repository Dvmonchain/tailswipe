"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/*
 * Dvm's voice: the browser's own text-to-speech (Web Speech API). Free, no keys, nothing sent
 * to our server. Browsers only allow speech after the visitor has tapped something, so sound
 * starts from a button and then follows the broadcast as they scroll.
 */

/*
 * Dvm is a woman with a warm, charming voice. Browsers only offer the voices installed on the
 * device, so we score them: natural/neural female voices first (Edge, newer Windows, Apple
 * "Premium"/"Enhanced" downloads), then Chrome's Google female voice, then the classic
 * built-in female voices. Known male voices are never picked while a female one exists.
 */
const FEMALE = [
  // Microsoft neural voices (Edge, Windows 11): the most natural free voices on the web.
  "Microsoft Ava",
  "Microsoft Emma",
  "Microsoft Jenny",
  "Microsoft Aria",
  "Microsoft Michelle",
  "Microsoft Libby",
  "Microsoft Sonia",
  "Microsoft Natasha",
  // Apple voices (best when the Premium/Enhanced version is downloaded).
  "Ava",
  "Zoe",
  "Allison",
  "Serena",
  "Samantha",
  "Susan",
  "Nicky",
  "Kate",
  "Stephanie",
  // Chrome's network voices.
  "Google US English",
  "Google UK English Female",
  // Classic built-ins.
  "Karen",
  "Moira",
  "Tessa",
  "Fiona",
  "Victoria",
  "Microsoft Zira",
  "Microsoft Hazel",
];
const MALE = /\b(male|daniel|alex|fred|tom|aaron|arthur|oliver|rishi|gordon|lee|guy|david|mark|george|ryan|eric|christopher|brian|andrew|roger|steffan|thomas|william)\b/i;

/** Higher is better; below zero means "never pick if anything else exists". */
export function scoreVoice(v: { name: string; lang: string }): number {
  if (!v.lang.toLowerCase().startsWith("en")) return -100;
  const name = v.name;
  if (MALE.test(name) && !/female/i.test(name)) return -10;
  let score = 0;
  const i = FEMALE.findIndex((f) => name === f || name.startsWith(`${f} `) || name.startsWith(`${f}(`));
  if (i >= 0) score += 100 - i * 2;
  else if (/female|woman/i.test(name)) score += 40;
  if (/natural|neural|online/i.test(name)) score += 60;
  if (/premium/i.test(name)) score += 50;
  else if (/enhanced/i.test(name)) score += 35;
  if (/^en[-_](US|GB)/i.test(v.lang)) score += 5;
  return score;
}

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;
  for (const v of voices) {
    const s = scoreVoice(v);
    if (s > bestScore) {
      best = v;
      bestScore = s;
    }
  }
  return bestScore > -100 ? best : null;
}

/** Short sentences: some engines stop long utterances after ~15 seconds. */
export function toSentences(text: string): string[] {
  return (text.match(/[^.!?…]+[.!?…]+["”’)]*|[^.!?…]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}

const noop = () => () => {};
const isSupported = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

export function useAnchorVoice() {
  const supported = useSyncExternalStore(noop, isSupported, () => false);
  const [on, setOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const voice = useRef<SpeechSynthesisVoice | null>(null);
  const run = useRef(0);

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const update = () => (voice.current = pickVoice());
    update();
    synth.addEventListener("voiceschanged", update);
    return () => {
      synth.removeEventListener("voiceschanged", update);
      synth.cancel();
    };
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    run.current++;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const say = useCallback(
    (text: string) => {
      if (!supported) return;
      const synth = window.speechSynthesis;
      const id = ++run.current;
      synth.cancel();
      const parts = toSentences(text);
      parts.forEach((part, i) => {
        const u = new SpeechSynthesisUtterance(part);
        if (voice.current) {
          u.voice = voice.current;
          u.lang = voice.current.lang;
        } else u.lang = "en-US";
        // A touch slower and slightly lifted: warm, confident, easy to listen to.
        u.rate = 0.94;
        u.pitch = 1.08;
        if (i === 0) u.onstart = () => id === run.current && setSpeaking(true);
        if (i === parts.length - 1) u.onend = () => id === run.current && setSpeaking(false);
        u.onerror = () => id === run.current && setSpeaking(false);
        synth.speak(u);
      });
    },
    [supported],
  );

  // Never talk from a hidden tab.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && stop();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [stop]);

  return { supported, on, setOn, speaking, say, stop };
}
