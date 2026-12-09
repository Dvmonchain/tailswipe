"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/*
 * Talia's voice: the browser's own text-to-speech (Web Speech API). Free, no keys, nothing sent
 * to our server. Browsers only allow speech after the visitor has tapped something, so sound
 * starts from a button and then follows the broadcast as they scroll.
 */

/*
 * Talia is a woman with a warm, charming voice. Browsers only offer the voices installed on the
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
const MALE =
  /\b(male|daniel|alex|fred|tom|aaron|arthur|oliver|rishi|gordon|lee|guy|david|mark|george|ryan|eric|christopher|brian|andrew|roger|steffan|thomas|william)\b/i;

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

/**
 * Talia's voice. If recorded clips exist (`probe` is one of them, checked once), she plays those:
 * the same studio voice on every device. Otherwise the browser's own speech is the backup.
 */
export function useAnchorVoice({ probe }: { probe?: string } = {}) {
  const speech = useSyncExternalStore(noop, isSupported, () => false);
  const [clips, setClips] = useState(false);
  const supported = speech || clips;
  const [on, setOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const voice = useRef<SpeechSynthesisVoice | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const run = useRef(0);

  // Are the recorded clips there? One small request; a missing file just means "use speech".
  useEffect(() => {
    if (!probe) return;
    const ctrl = new AbortController();
    fetch(probe, { method: "HEAD", signal: ctrl.signal })
      .then((r) => setClips(r.ok && (r.headers.get("content-type") ?? "").startsWith("audio")))
      .catch(() => {});
    return () => ctrl.abort();
  }, [probe]);

  useEffect(() => {
    if (!speech) return;
    const synth = window.speechSynthesis;
    const update = () => (voice.current = pickVoice());
    update();
    synth.addEventListener("voiceschanged", update);
    return () => {
      synth.removeEventListener("voiceschanged", update);
      synth.cancel();
    };
  }, [speech]);

  useEffect(() => () => audio.current?.pause(), []);

  const stop = useCallback(() => {
    run.current++;
    audio.current?.pause();
    if (speech) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [speech]);

  /** Speak `text`; when recorded clips exist and `clip` is given, play the clip instead. */
  const say = useCallback(
    (text: string, clip?: string) => {
      const id = ++run.current;
      audio.current?.pause();
      if (speech) window.speechSynthesis.cancel();

      if (clips && clip) {
        // One element, reused: once a tap has started it, later plays are allowed too.
        const el = (audio.current ??= new Audio());
        el.onplaying = () => id === run.current && setSpeaking(true);
        el.onended = el.onerror = () => id === run.current && setSpeaking(false);
        el.src = clip;
        el.play().catch(() => id === run.current && setSpeaking(false));
        return;
      }
      if (!speech) return;

      const synth = window.speechSynthesis;
      const parts = toSentences(text);
      parts.forEach((part, i) => {
        const u = new SpeechSynthesisUtterance(part);
        if (voice.current) {
          u.voice = voice.current;
          u.lang = voice.current.lang;
        } else u.lang = "en-US";
        // Newsroom delivery: natural pitch, steady pace (a raised pitch makes basic voices thin).
        u.rate = 0.98;
        u.pitch = 1;
        if (i === 0) u.onstart = () => id === run.current && setSpeaking(true);
        if (i === parts.length - 1) u.onend = () => id === run.current && setSpeaking(false);
        u.onerror = () => id === run.current && setSpeaking(false);
        synth.speak(u);
      });
    },
    [speech, clips],
  );

  // Never talk from a hidden tab.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && stop();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [stop]);

  return { supported, clips, on, setOn, speaking, say, stop };
}
