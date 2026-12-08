"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/*
 * Dvm's voice: the browser's own text-to-speech (Web Speech API). Free, no keys, nothing sent
 * to our server. Browsers only allow speech after the visitor has tapped something, so sound
 * starts from a button and then follows the broadcast as they scroll.
 */

// Lively, clear English voices that ship with common systems, best first.
const PREFERRED = [
  "Samantha",
  "Google US English",
  "Microsoft Aria",
  "Microsoft Jenny",
  "Microsoft Guy",
  "Karen",
  "Daniel",
  "Google UK English Male",
  "Moira",
  "Tessa",
];

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  for (const name of PREFERRED) {
    const v = voices.find((x) => x.name.startsWith(name));
    if (v) return v;
  }
  return (
    voices.find((v) => v.lang.startsWith("en") && v.localService) ??
    voices.find((v) => v.lang.startsWith("en")) ??
    null
  );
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
        u.rate = 1.03;
        u.pitch = 1.1;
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
