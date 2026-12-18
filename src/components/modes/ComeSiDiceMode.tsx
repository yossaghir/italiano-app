"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Mic,
  MicOff,
  RotateCcw,
  Settings2,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import {
  COME_SI_DICE_DECK,
  type ComeSiDiceEntry,
  type ComeSiDiceLevel,
} from "@/data/come-si-dice-deck";
import {
  generateDynamicDeckWords,
  gradeComeSiDiceAttempt,
  loadLlmConfig,
  maybeFetchCustomCoachRoast,
  saveLlmConfig,
  type ComeSiDiceLlmConfig,
  type GradeResult,
} from "@/lib/come-si-dice-service";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";
import { useSpeech } from "@/lib/speech-context";
import { useItalianRecognition } from "@/hooks/useItalianSpeech";
import { buildCoachSpeechSteps } from "@/lib/roast-prosody";
import { soundEffects } from "@/lib/sound-effects";

const ACCENT_KEYS = ["à", "è", "é", "ì", "ò", "ù"] as const;

export function ComeSiDiceMode() {
  const { lang, t } = useI18n();
  const { state, recordComeSiDiceResult } = useProgress();
  const speech = useSpeech();
  const recognition = useItalianRecognition({ interimResults: true });

  const [level, setLevel] = useState<ComeSiDiceLevel>("A0");
  const [roastedOnly, setRoastedOnly] = useState(false);
  const [customEntries, setCustomEntries] = useState<ComeSiDiceEntry[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [inputVal, setInputVal] = useState("");
  const [result, setResult] = useState<GradeResult | null>(null);
  const [coachMuted, setCoachMuted] = useState(false);

  // Optional BYO-LLM settings drawer
  const [showSettings, setShowSettings] = useState(false);
  const [llmCfg, setLlmCfg] = useState<ComeSiDiceLlmConfig>({
    endpointUrl: "",
    apiKey: "",
    model: "gpt-4o-mini",
  });
  const [generatingWords, setGeneratingWords] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLlmCfg(loadLlmConfig());
  }, []);

  useEffect(() => {
    if (!result) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Enter" && !showSettings) {
        ev.preventDefault();
        handleNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, showSettings]);

  const stats = state.comeSiDiceStats ?? {
    attempts: 0,
    correct: 0,
    streak: 0,
    bestStreak: 0,
    roastedIds: [],
  };

  const accuracyPct =
    stats.attempts > 0 ? Math.round((stats.correct / stats.attempts) * 100) : 0;

  const activeDeck = useMemo(() => {
    const all = [...COME_SI_DICE_DECK, ...customEntries];
    if (roastedOnly) {
      return all.filter((item) => stats.roastedIds.includes(item.id));
    }
    return all.filter((item) => item.level === level);
  }, [customEntries, level, roastedOnly, stats.roastedIds]);

  const safeIndex = activeDeck.length > 0 ? cardIndex % activeDeck.length : 0;
  const currentEntry: ComeSiDiceEntry | undefined = activeDeck[safeIndex];

  // Reset input/result when switching deck filters
  useEffect(() => {
    setCardIndex(0);
    setInputVal("");
    setResult(null);
    recognition.clearTranscript();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, roastedOnly]);

  // Helper to play prompt: "Come si dice" (it-IT) + English word (en-US)
  const playPromptAudio = (rate: 1 | 0.65) => {
    if (!currentEntry) return;
    speech.speakSequence([
      { id: `csd-prompt-it-${currentEntry.id}`, text: "Come si dice", lang: "it-IT", rate },
      { id: `csd-prompt-en-${currentEntry.id}`, text: currentEntry.en, lang: "en-US", rate },
    ]);
  };

  const playItalianWord = (rate: 1 | 0.65) => {
    if (!currentEntry) return;
    speech.speak(currentEntry.fullWithArticle, {
      id: `csd-word-${currentEntry.id}`,
      lang: "it-IT",
      rate,
    });
  };

  const playExampleSentence = (rate: 1 | 0.65) => {
    if (!currentEntry) return;
    speech.speak(currentEntry.exampleIt, {
      id: `csd-ex-${currentEntry.id}`,
      lang: "it-IT",
      rate,
    });
  };

  const playCoachRoast = (roastText: string, status: GradeResult["status"]) => {
    speech.speakSequence(buildCoachSpeechSteps(roastText, status));
  };

  const insertAccent = (ch: string) => {
    soundEffects.snap(state.soundMuted);
    const el = inputRef.current;
    if (!el) {
      setInputVal((prev) => prev + ch);
      return;
    }
    const start = el.selectionStart ?? inputVal.length;
    const end = el.selectionEnd ?? inputVal.length;
    const next = inputVal.slice(0, start) + ch + inputVal.slice(end);
    setInputVal(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  const handleToggleMic = () => {
    if (recognition.isListening) {
      recognition.stopListening();
      return;
    }
    speech.stop();
    soundEffects.snap(state.soundMuted);
    recognition.startListening((spoken) => {
      setInputVal(spoken);
    });
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentEntry || result) return;
    if (recognition.isListening) {
      recognition.stopListening();
    }

    const graded = gradeComeSiDiceAttempt(currentEntry, inputVal);
    setResult(graded);

    if (graded.isCorrect) {
      soundEffects.correct(state.soundMuted);
    } else {
      soundEffects.wrong(state.soundMuted);
    }

    recordComeSiDiceResult(currentEntry.id, graded.isCorrect);

    // Optional custom LLM roast if user configured an endpoint/key
    const finalRoast = await maybeFetchCustomCoachRoast(currentEntry, inputVal, graded);
    if (finalRoast !== graded.roastText) {
      setResult((prev) => (prev ? { ...prev, roastText: finalRoast } : prev));
    }

    // Auto-read Italian correction + Coach Giulia's dynamic-tone roast unless muted
    if (!coachMuted && !state.soundMuted) {
      speech.speakSequence([
        {
          id: `csd-ans-${currentEntry.id}`,
          text: currentEntry.fullWithArticle,
          lang: "it-IT",
          rate: 1,
          pitch: 1.06,
          pauseAfterMs: 80,
        },
        ...buildCoachSpeechSteps(finalRoast, graded.status),
      ]);
    }
  };

  const handleNext = () => {
    speech.stop();
    soundEffects.flip(state.soundMuted);
    setResult(null);
    setInputVal("");
    recognition.clearTranscript();
    if (activeDeck.length > 0) {
      setCardIndex((prev) => (prev + 1) % activeDeck.length);
    }
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleGenerateMore = async () => {
    setGeneratingWords(true);
    const added = await generateDynamicDeckWords(level);
    setGeneratingWords(false);
    if (added.length > 0) {
      setCustomEntries((prev) => [...prev, ...added]);
      setShowSettings(false);
    }
  };

  const genderBadgeColor = (gender: ComeSiDiceEntry["gender"]) => {
    if (gender === "Masculine") return "bg-sky-50 text-sky-800 border-sky-200";
    if (gender === "Feminine") return "bg-rose-50 text-rose-800 border-rose-200";
    if (gender === "Verb") return "bg-violet-50 text-violet-800 border-violet-200";
    return "bg-stone-100 text-stone-700 border-stone-200";
  };

  return (
    <div className="space-y-3.5">
      {/* Verbi-Styled Stats & Filter Header Card */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-[#FAF9F6] shadow-xs">
        {/* Subtle Italian Tricolor Bar */}
        <div className="grid h-1.5 grid-cols-3">
          <div className="bg-emerald-600" />
          <div className="bg-white" />
          <div className="bg-rose-600" />
        </div>

        <div className="p-3.5 space-y-3">
          {/* Top row: Stats + Mute + Optional LLM Settings */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-stone-800 border border-stone-200">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {accuracyPct}%
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-amber-700 border border-stone-200">
                <Flame className="h-3.5 w-3.5 text-orange-500" />
                {stats.streak}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!coachMuted) speech.stop();
                  setCoachMuted((m) => !m);
                }}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                  coachMuted
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                {coachMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                )}
                {coachMuted ? t("csdCoachMuted") : t("csdCoachVoiceOn")}
              </button>

              <button
                type="button"
                onClick={() => setShowSettings((s) => !s)}
                aria-label="Coach Giulia AI Hook Settings"
                className={`rounded-xl border p-1.5 transition ${
                  showSettings
                    ? "border-stone-400 bg-stone-200 text-stone-900"
                    : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Level Pills + Mistake Loop Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "A0", label: t("csdLevelWords") },
                { id: "A1", label: t("csdLevelPhrases") },
                { id: "A2+", label: t("csdLevelSentences") },
              ] as const
            ).map((lv) => (
              <button
                key={lv.id}
                type="button"
                onClick={() => {
                  setRoastedOnly(false);
                  setLevel(lv.id);
                }}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  !roastedOnly && level === lv.id
                    ? "bg-stone-900 text-white shadow-xs"
                    : "bg-white text-stone-700 border border-stone-200 hover:border-stone-300"
                }`}
              >
                {lv.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setRoastedOnly((r) => !r)}
              className={`ms-auto inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                roastedOnly
                  ? "bg-rose-600 text-white shadow-xs"
                  : "bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100"
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              {t("csdRoastedFilter")} ({stats.roastedIds.length})
            </button>
          </div>

          {/* Optional BYO-LLM Service Hook Drawer */}
          {showSettings && (
            <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2 text-xs">
              <div className="font-bold text-stone-800">
                Optional Custom LLM Hook (Offline by Default)
              </div>
              <p className="text-[11px] text-stone-500">
                Coach Giulia runs 100% offline with zero API keys. Optionally connect any
                OpenAI-compatible endpoint below to generate extra words or custom roasts.
              </p>
              <input
                type="url"
                value={llmCfg.endpointUrl}
                onChange={(e) => setLlmCfg((c) => ({ ...c, endpointUrl: e.target.value }))}
                placeholder="https://api.openai.com/v1/chat/completions"
                className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs outline-none focus:border-stone-400"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="password"
                  value={llmCfg.apiKey}
                  onChange={(e) => setLlmCfg((c) => ({ ...c, apiKey: e.target.value }))}
                  placeholder="Optional API Key"
                  className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs outline-none focus:border-stone-400"
                />
                <input
                  type="text"
                  value={llmCfg.model}
                  onChange={(e) => setLlmCfg((c) => ({ ...c, model: e.target.value }))}
                  placeholder="gpt-4o-mini"
                  className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs outline-none focus:border-stone-400"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    saveLlmConfig(llmCfg);
                    setShowSettings(false);
                  }}
                  className="rounded-lg bg-stone-900 px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  Save
                </button>
                {llmCfg.endpointUrl && llmCfg.apiKey && (
                  <button
                    type="button"
                    disabled={generatingWords}
                    onClick={handleGenerateMore}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                  >
                    {generatingWords ? "Generating..." : "+5 Dynamic Words"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Empty Mistake Loop State */}
      {!currentEntry ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center space-y-3 shadow-xs">
          <Sparkles className="mx-auto h-8 w-8 text-emerald-600" />
          <h3 className="text-base font-bold text-stone-900">{t("csdNoRoastedTitle")}</h3>
          <p className="text-xs text-stone-500">{t("csdNoRoastedDesc")}</p>
          <button
            type="button"
            onClick={() => setRoastedOnly(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("csdBackToDeck")}
          </button>
        </div>
      ) : !result ? (
        /* === PROMPT CARD (ACTIVE RECALL) === */
        <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-100 bg-[#FAF9F6] px-4 py-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Come si dice...? · {safeIndex + 1}/{activeDeck.length}
            </span>
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
              {currentEntry.level}
            </span>
          </div>

          <div className="p-5 space-y-5">
            {/* Central Prompt */}
            <div className="text-center space-y-2 py-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">
                {t("csdPromptPrefix")}
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">
                &ldquo;{currentEntry.en}&rdquo;
              </h2>
              {lang === "ar" && (
                <p className="text-sm font-semibold text-stone-500">{currentEntry.ar}</p>
              )}

              {/* Prompt Audio Playback (1.0x & 0.65x) */}
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => playPromptAudio(1)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#FAF9F6] px-3.5 py-1.5 text-xs font-bold text-stone-800 hover:border-stone-300 active:scale-95"
                >
                  <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                  {t("csdListen1x")}
                </button>
                <button
                  type="button"
                  onClick={() => playPromptAudio(0.65)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#FAF9F6] px-3.5 py-1.5 text-xs font-bold text-stone-700 hover:border-stone-300 active:scale-95"
                >
                  🐢 {t("csdSlow065x")}
                </button>
              </div>
            </div>

            {/* Dual Input Form (Text + Accent Keys + Voice Mic) */}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="flex items-stretch gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder={t("csdInputPlaceholder")}
                  className="min-w-0 flex-1 rounded-2xl border border-stone-300 bg-[#FAF9F6] px-4 py-3 text-base font-semibold text-stone-900 placeholder:text-stone-400 outline-none focus:border-emerald-600 focus:bg-white"
                />

                {recognition.supported && (
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    aria-label="Speak Italian answer"
                    className={`flex w-12 shrink-0 items-center justify-center rounded-2xl border transition active:scale-95 ${
                      recognition.isListening
                        ? "border-rose-500 bg-rose-600 text-white animate-pulse shadow-sm"
                        : "border-stone-300 bg-[#FAF9F6] text-stone-700 hover:border-emerald-500 hover:text-emerald-700"
                    }`}
                  >
                    {recognition.isListening ? (
                      <MicOff className="h-5 w-5" />
                    ) : (
                      <Mic className="h-5 w-5" />
                    )}
                  </button>
                )}
              </div>

              {/* Live Transcript Pill */}
              {recognition.isListening && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  <span className="h-2 w-2 rounded-full bg-rose-600 animate-ping" />
                  <span className="font-semibold">
                    {recognition.interimTranscript || t("listening")}
                  </span>
                </div>
              )}

              {/* Quick-tap Italian Accent Keys */}
              <div dir="ltr" className="flex items-center justify-center gap-1.5">
                {ACCENT_KEYS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => insertAccent(ch)}
                    className="h-9 min-w-[38px] rounded-xl border border-stone-200 bg-[#FAF9F6] text-sm font-bold text-stone-700 hover:border-stone-400 hover:bg-white active:scale-95"
                  >
                    {ch}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="w-full rounded-2xl bg-stone-900 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-stone-800 active:scale-[0.99]"
              >
                {t("checkAnswer")}
              </button>
            </form>
          </div>
        </div>
      ) : (
        /* === RESULT CARD (BREAKDOWN + COACH GIULIA ROAST) === */
        <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
          {/* Status Banner */}
          <div
            className={`flex items-center justify-between px-4 py-3 ${
              result.status === "PERFETTO!"
                ? "bg-emerald-600 text-white"
                : result.status === "QUASI..."
                ? "bg-amber-500 text-white"
                : "bg-rose-600 text-white"
            }`}
          >
            <div className="flex items-center gap-2">
              {result.status === "PERFETTO!" ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : result.status === "QUASI..." ? (
                <AlertCircle className="h-5 w-5" />
              ) : (
                <XCircle className="h-5 w-5" />
              )}
              <span className="text-sm font-black tracking-wide">{result.status}</span>
            </div>

            {/* Roast Intensity Meter */}
            <div className="flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-0.5 text-[11px] font-bold">
              <span>{t("csdRoastLevel")}:</span>
              {Array.from({ length: result.roastIntensity }).map((_, i) => (
                <Flame key={i} className="h-3.5 w-3.5 text-amber-200 fill-amber-200" />
              ))}
            </div>
          </div>

          <div className="p-4 space-y-4">
            {/* Attempt vs Correct Comparison */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-stone-200 bg-[#FAF9F6] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  {t("csdYourAttempt")}
                </div>
                <div
                  dir="ltr"
                  className={`mt-1 text-sm font-bold break-words ${
                    result.isCorrect ? "text-emerald-700" : "text-rose-700 line-through"
                  }`}
                >
                  {result.userAttempt || "—"}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  {t("csdCorrectItalian")}
                </div>
                <div dir="ltr" className="mt-1 text-sm font-extrabold text-emerald-950">
                  {currentEntry.fullWithArticle}
                </div>
              </div>
            </div>

            {/* Word Anatomy Card */}
            <div className="rounded-2xl border border-stone-200 bg-[#FAF9F6] p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="text-xl font-extrabold text-stone-900">
                      {currentEntry.fullWithArticle}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${genderBadgeColor(
                        currentEntry.gender
                      )}`}
                    >
                      {currentEntry.gender}
                    </span>
                  </div>
                  <div dir="ltr" className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-stone-600">
                      {currentEntry.syllables}
                    </span>
                    <span className="text-stone-300">·</span>
                    <span className="font-mono font-semibold text-emerald-800">
                      {currentEntry.phonetic}
                    </span>
                  </div>
                </div>

                {/* Word Playback 1.0x & 0.65x */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => playItalianWord(1)}
                    className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-stone-800 active:scale-95"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    1.0x
                  </button>
                  <button
                    type="button"
                    onClick={() => playItalianWord(0.65)}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100 active:scale-95"
                  >
                    0.65x
                  </button>
                </div>
              </div>
            </div>

            {/* Coach Giulia's Roast */}
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-900">
                  👩‍🏫 Coach Giulia
                </span>
                <button
                  type="button"
                  onClick={() => playCoachRoast(result.roastText, result.status)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-amber-900 border border-amber-200 hover:bg-amber-100"
                >
                  <Volume2 className="h-3 w-3" />
                  Replay
                </button>
              </div>
              <p dir="ltr" className="text-sm font-medium text-stone-900 leading-snug">
                &ldquo;{result.roastText}&rdquo;
              </p>
              <p dir="ltr" className="text-[11px] text-amber-900/80">
                {result.roastDetail}
              </p>
            </div>

            {/* Mini Context Example */}
            <div className="rounded-2xl border border-stone-200 bg-white p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  {t("csdContextExample")}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => playExampleSentence(1)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                  >
                    <Volume2 className="h-3 w-3" />
                    1.0x
                  </button>
                  <button
                    type="button"
                    onClick={() => playExampleSentence(0.65)}
                    className="rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-200"
                  >
                    0.65x
                  </button>
                </div>
              </div>
              <p dir="ltr" className="text-sm font-bold text-stone-900">
                {currentEntry.exampleIt}
              </p>
              <p className="text-xs text-stone-600">
                {lang === "ar" ? currentEntry.exampleAr : currentEntry.exampleEn}
              </p>
            </div>

            {/* Next Card CTA */}
            <button
              type="button"
              onClick={handleNext}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-stone-800 active:scale-[0.99]"
            >
              {t("nextQuestion")}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
