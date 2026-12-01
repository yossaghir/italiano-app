"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useProgress } from "@/lib/progress-store";

export interface SpeakOptions {
  id?: string;
  rate?: 1 | 0.7;
  onEnd?: () => void;
  fromDialogue?: boolean;
}

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/[\uE000-\uF8FF]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function useItalianSpeech() {
  const { state, setSpeechSpeed } = useProgress();
  const [speechSupported, setSpeechSupported] = useState(false);
  const [italianVoice, setItalianVoice] = useState<SpeechSynthesisVoice | null>(null);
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

    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setVoicesLoaded(true);
      }
      const exactIt =
        voices.find((v) => v.lang.toLowerCase() === "it-it" && v.localService) ??
        voices.find((v) => v.lang.toLowerCase() === "it-it") ??
        voices.find((v) => v.lang.toLowerCase().startsWith("it")) ??
        null;
      setItalianVoice(exactIt);
    };

    pickVoice();
    window.speechSynthesis.addEventListener("voiceschanged", pickVoice);
    // Safety timeout so UI doesn't claim voices are still loading
    const t = window.setTimeout(() => setVoicesLoaded(true), 800);

    return () => {
      window.clearTimeout(t);
      window.speechSynthesis.removeEventListener("voiceschanged", pickVoice);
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
      if (!text) return;

      const rate = options?.rate ?? state.speechSpeed;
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
      utterance.lang = "it-IT";
      utterance.rate = rate;
      if (italianVoice) {
        utterance.voice = italianVoice;
      }

      setIsSpeaking(true);
      setActiveId(itemId);
      setActiveWordIndex(0);

      let boundaryFired = false;

      // Fallback timer in case browser doesn't emit onboundary for it-IT voice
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

      // If no Italian voice is available at all, still speak with it-IT hint OR fallback timer if speech fails
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        runVisualWordTimer(words, rate, itemId, options?.onEnd);
      }
    },
    [clearTimers, italianVoice, runVisualWordTimer, state.speechSpeed]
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

  return {
    speechSupported,
    voicesLoaded,
    hasItalianVoice: Boolean(italianVoice),
    voiceName: italianVoice?.name ?? null,
    speed: state.speechSpeed,
    setSpeed: setSpeechSpeed,
    isSpeaking,
    activeId,
    activeWordIndex,
    speak,
    speakDialogue,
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

export function useItalianRecognition() {
  const [supported, setSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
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

  const startListening = useCallback(() => {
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
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setError(null);
    setTranscript("");
    setIsListening(true);

    rec.onresult = (ev) => {
      const result = ev.results?.[0]?.[0]?.transcript ?? "";
      setTranscript(result);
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
  }, []);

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
    error,
    startListening,
    stopListening,
    clearTranscript: () => setTranscript(""),
  };
}
