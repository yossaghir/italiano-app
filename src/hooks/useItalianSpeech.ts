"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useProgress } from "@/lib/progress-store";

export interface SpeakOptions {
  id?: string;
  rate?: number;
  pitch?: number;
  lang?: "it-IT" | "en-US";
  onEnd?: () => void;
  fromDialogue?: boolean;
}

export interface SpeechSequenceStep {
  text: string;
  lang?: "it-IT" | "en-US";
  rate?: number;
  pitch?: number;
  pauseAfterMs?: number;
  id?: string;
}

const FEMALE_VOICE_HINTS = [
  "aria",
  "jenny",
  "ava",
  "emma",
  "sonia",
  "libby",
  "samantha",
  "victoria",
  "karen",
  "moira",
  "tessa",
  "fiona",
  "serena",
  "allison",
  "nicky",
  "siri",
  "zira",
  "hazel",
  "susan",
  "elsa",
  "isabella",
  "alice",
  "federica",
  "chiara",
  "silvia",
  "bianca",
  "google us english",
  "google uk english female",
  "google italiano",
  "female",
  "donna",
];

const MALE_VOICE_HINTS = [
  "david",
  "mark",
  "guy",
  "ryan",
  "george",
  "daniel",
  "alex",
  "fred",
  "aaron",
  "arthur",
  "oliver",
  "cosimo",
  "diego",
  "luca",
  "matteo",
  "male",
  "uomo",
];

const NATURAL_VOICE_HINTS = ["natural", "neural", "online", "enhanced", "premium", "google"];

function scoreFemaleVoice(voice: SpeechSynthesisVoice, targetPrefix: "it" | "en"): number {
  const lang = voice.lang.toLowerCase();
  if (!lang.startsWith(targetPrefix)) return -999;

  const name = voice.name.toLowerCase();
  let score = 0;

  if (targetPrefix === "it" && lang === "it-it") score += 20;
  if (targetPrefix === "en" && lang === "en-us") score += 20;
  else if (targetPrefix === "en" && lang === "en-gb") score += 12;

  if (FEMALE_VOICE_HINTS.some((hint) => name.includes(hint))) score += 65;
  if (NATURAL_VOICE_HINTS.some((hint) => name.includes(hint))) score += 35;
  if (MALE_VOICE_HINTS.some((hint) => name.includes(hint))) score -= 85;
  if (voice.localService) score += 8;

  return score;
}

function pickBestFemaleVoice(
  voices: SpeechSynthesisVoice[],
  targetPrefix: "it" | "en"
): SpeechSynthesisVoice | null {
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -999;
  for (const v of voices) {
    const sc = scoreFemaleVoice(v, targetPrefix);
    if (sc > bestScore) {
      bestScore = sc;
      best = v;
    }
  }
  return bestScore > -500 ? best : null;
}

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/[\uE000-\uF8FF]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

let speechWarmed = false;

export function warmSpeechEngine() {
  if (speechWarmed || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.getVoices();
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    u.rate = 2;
    u.lang = "it-IT";
    window.speechSynthesis.speak(u);
    speechWarmed = true;
  } catch {
    // ignore pre-warm failures on strict browsers
  }
}

export function useItalianSpeech() {
  const { state, setSpeechSpeed } = useProgress();
  const [speechSupported, setSpeechSupported] = useState(false);
  const [italianVoice, setItalianVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [englishVoice, setEnglishVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeWordIndex, setActiveWordIndex] = useState<number>(-1);

  const fallbackTimerRef = useRef<number | null>(null);
  const dialogueCancelRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechSupported(false);
      setVoicesLoaded(true);
      return;
    }
    setSpeechSupported(true);

    const pickVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setVoicesLoaded(true);
      }
      setItalianVoice(pickBestFemaleVoice(voices, "it"));
      setEnglishVoice(pickBestFemaleVoice(voices, "en"));
    };

    pickVoices();
    warmSpeechEngine();

    window.speechSynthesis.addEventListener("voiceschanged", pickVoices);
    const t = window.setTimeout(() => setVoicesLoaded(true), 800);

    return () => {
      window.clearTimeout(t);
      window.speechSynthesis.removeEventListener("voiceschanged", pickVoices);
      clearTimers();
    };
  }, [clearTimers]);

  const stop = useCallback(() => {
    dialogueCancelRef.current = true;
    clearTimers();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setActiveId(null);
    setActiveWordIndex(-1);
  }, [clearTimers]);

  const runVisualWordTimer = useCallback(
    (words: string[], rate: number, id: string | null, onDone?: () => void) => {
      clearTimers();
      if (words.length === 0) {
        onDone?.();
        return;
      }
      let idx = 0;
      setActiveId(id);
      setActiveWordIndex(0);
      const msPerWord = Math.round(320 / rate);
      fallbackTimerRef.current = window.setInterval(() => {
        idx++;
        if (idx >= words.length) {
          clearTimers();
          setIsSpeaking(false);
          setActiveId(null);
          setActiveWordIndex(-1);
          onDone?.();
        } else {
          setActiveWordIndex(idx);
        }
      }, msPerWord);
    },
    [clearTimers]
  );

  const speak = useCallback(
    (rawText: string, options?: SpeakOptions) => {
      if (!options?.fromDialogue) {
        dialogueCancelRef.current = true;
      }
      clearTimers();

      const text = cleanTextForSpeech(rawText);
      if (!text) {
        options?.onEnd?.();
        return;
      }

      const rate = options?.rate ?? state.speechSpeed;
      const pitch = options?.pitch ?? 1;
      const targetLang = options?.lang ?? "it-IT";
      const itemId = options?.id ?? null;
      const words = text.split(/\s+/).filter(Boolean);

      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setIsSpeaking(true);
        runVisualWordTimer(words, rate, itemId, options?.onEnd);
        return;
      }

      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      utterance.rate = rate;
      utterance.pitch = Math.min(2, Math.max(0.5, pitch));
      if (targetLang === "en-US") {
        if (englishVoice) utterance.voice = englishVoice;
      } else if (italianVoice) {
        utterance.voice = italianVoice;
      }

      setIsSpeaking(true);
      setActiveId(itemId);
      setActiveWordIndex(0);

      let boundaryFired = false;

      const msPerWord = Math.round(350 / rate);
      let approxWord = 0;
      fallbackTimerRef.current = window.setInterval(() => {
        if (boundaryFired) return;
        approxWord++;
        if (approxWord < words.length) {
          setActiveWordIndex(approxWord);
        }
      }, msPerWord);

      utterance.onboundary = (ev) => {
        if (ev.name === "word" || typeof ev.charIndex === "number") {
          boundaryFired = true;
          const spokenSoFar = text.slice(0, ev.charIndex + 1).trim();
          const idx = spokenSoFar ? spokenSoFar.split(/\s+/).length - 1 : 0;
          setActiveWordIndex(Math.min(idx, Math.max(0, words.length - 1)));
        }
      };

      utterance.onend = () => {
        clearTimers();
        setIsSpeaking(false);
        setActiveId(null);
        setActiveWordIndex(-1);
        options?.onEnd?.();
      };

      utterance.onerror = () => {
        clearTimers();
        setIsSpeaking(false);
        setActiveId(null);
        setActiveWordIndex(-1);
        options?.onEnd?.();
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        runVisualWordTimer(words, rate, itemId, options?.onEnd);
      }
    },
    [clearTimers, englishVoice, italianVoice, runVisualWordTimer, state.speechSpeed]
  );

  const speakDialogue = useCallback(
    async (lines: Array<{ id: string; text: string }>) => {
      stop();
      dialogueCancelRef.current = false;

      for (const line of lines) {
        if (dialogueCancelRef.current) break;
        await new Promise<void>((resolve) => {
          speak(line.text, {
            id: line.id,
            fromDialogue: true,
            onEnd: () => {
              window.setTimeout(resolve, 260);
            },
          });
        });
      }
    },
    [speak, stop]
  );

  const speakSequence = useCallback(
    async (steps: SpeechSequenceStep[]) => {
      stop();
      dialogueCancelRef.current = false;

      for (const step of steps) {
        if (dialogueCancelRef.current) break;
        await new Promise<void>((resolve) => {
          speak(step.text, {
            id: step.id,
            lang: step.lang ?? "it-IT",
            rate: step.rate,
            pitch: step.pitch,
            fromDialogue: true,
            onEnd: () => {
              const pause = step.pauseAfterMs ?? 0;
              if (pause > 0) {
                window.setTimeout(resolve, pause);
              } else {
                resolve();
              }
            },
          });
        });
      }
    },
    [speak, stop]
  );

  return {
    speechSupported,
    voicesLoaded,
    hasItalianVoice: Boolean(italianVoice),
    voiceName: italianVoice?.name ?? null,
    coachVoiceName: englishVoice?.name ?? null,
    speed: state.speechSpeed,
    setSpeed: setSpeechSpeed,
    isSpeaking,
    activeId,
    activeWordIndex,
    speak,
    speakDialogue,
    speakSequence,
    stop,
  };
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}
interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function normalizeForCompare(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeWordSimilarity(expected: string, spoken: string): number {
  const expWords = normalizeForCompare(expected).split(" ").filter(Boolean);
  const spkWords = normalizeForCompare(spoken).split(" ").filter(Boolean);
  if (expWords.length === 0 || spkWords.length === 0) return 0;

  let hits = 0;
  for (const w of expWords) {
    if (spkWords.includes(w)) hits++;
  }
  return Math.round((hits / expWords.length) * 100);
}

export function useItalianRecognition(options?: { interimResults?: boolean }) {
  const [supported, setSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    setSupported(Boolean(Ctor));
  }, []);

  const startListening = useCallback(
    (onTranscriptChange?: (text: string, isFinal: boolean) => void) => {
      if (typeof window === "undefined") return;
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!Ctor) return;

      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }

      const rec = new Ctor();
      rec.lang = "it-IT";
      rec.interimResults = Boolean(options?.interimResults);
      rec.maxAlternatives = 1;
      setError(null);
      setTranscript("");
      setInterimTranscript("");
      setIsListening(true);

      rec.onresult = (ev) => {
        let fullText = "";
        let hasFinal = false;
        for (let i = 0; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r?.[0]?.transcript) {
            fullText += (fullText ? " " : "") + r[0].transcript;
            if (r.isFinal) hasFinal = true;
          }
        }
        const cleaned = fullText.trim();
        setInterimTranscript(cleaned);
        if (hasFinal || !options?.interimResults) {
          setTranscript(cleaned);
        }
        onTranscriptChange?.(cleaned, hasFinal || !options?.interimResults);
      };

      rec.onerror = (ev) => {
        setError(ev.error ?? "microphone_error");
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recRef.current = rec;
      rec.start();
    },
    [options?.interimResults]
  );

  const stopListening = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  return {
    supported,
    isListening,
    transcript,
    interimTranscript,
    error,
    startListening,
    stopListening,
    clearTranscript: () => {
      setTranscript("");
      setInterimTranscript("");
    },
  };
}
