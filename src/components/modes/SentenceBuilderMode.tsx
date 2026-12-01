"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Eraser, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";
import { useSpeech } from "@/lib/speech-context";
import { soundEffects } from "@/lib/sound-effects";
import type { SentenceItem } from "@/types/course";

interface SentenceBuilderModeProps {
  items: SentenceItem[];
}

function tokenizeSentence(it: string): string[] {
  return it
    .replace(/—.*$/, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/…/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((w) => w.replace(/^[,;]+|[,;]+$/g, ""))
    .filter(Boolean);
}

function shuffleWords(words: string[], seedStr: string): string[] {
  const indexed = words.map((w, idx) => ({ w, idx }));
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = indexed.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  const result = indexed.map((x) => x.w);
  if (result.join(" ") === words.join(" ") && result.length > 1) {
    [result[0], result[1]] = [result[1], result[0]];
  }
  return result;
}

export function SentenceBuilderMode({ items }: SentenceBuilderModeProps) {
  const { t, pickText } = useI18n();
  const { state, addXp, recordGameWin } = useProgress();
  const speech = useSpeech();

  const puzzles = useMemo(() => {
    const candidates = items
      .filter((it) => !it.it.includes("=") && !it.sequenceItems)
      .map((it) => ({
        item: it,
        tokens: tokenizeSentence(it.dialoguePair ? it.dialoguePair.prompt : it.it),
      }))
      .filter((p) => p.tokens.length >= 4 && p.tokens.length <= 11);

    // Prioritize client-relevant sentences
    const sorted = [...candidates].sort(
      (a, b) => Number(b.item.isClientRelevant) - Number(a.item.isClientRelevant)
    );
    return sorted.slice(0, 8);
  }, [items]);

  const [idx, setIdx] = useState(0);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [checked, setChecked] = useState<"idle" | "correct" | "wrong">("idle");
  const [solvedCount, setSolvedCount] = useState(0);

  const current = puzzles[idx];
  const scrambled = useMemo(() => {
    if (!current) return [];
    return shuffleWords(current.tokens, `${current.item.id}-${idx}`);
  }, [current, idx]);

  useEffect(() => {
    setPickedIndices([]);
    setChecked("idle");
  }, [idx]);

  if (puzzles.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
        No multi-word sentences available for this filter.
      </div>
    );
  }

  if (idx >= puzzles.length) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xs space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <Sparkles className="h-7 w-7" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t("quizComplete")}</h3>
          <p className="mt-1 text-xl font-bold text-teal-700">
            {solvedCount} / {puzzles.length}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIdx(0);
            setSolvedCount(0);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <RotateCcw className="h-4 w-4" />
          {t("playAgain")}
        </button>
      </div>
    );
  }

  const targetSentence = current.tokens.join(" ");
  const builtTokens = pickedIndices.map((i) => scrambled[i]);
  const builtSentence = builtTokens.join(" ");
  const allPicked = pickedIndices.length === scrambled.length;

  const handleCheck = () => {
    if (!allPicked) return;
    const isRight =
      builtSentence.toLowerCase().replace(/[.?!]/g, "") ===
      targetSentence.toLowerCase().replace(/[.?!]/g, "");
    if (isRight) {
      soundEffects.correct(state.soundMuted);
      setChecked("correct");
      setSolvedCount((c) => c + 1);
      addXp(10);
      speech.speak(targetSentence);
    } else {
      soundEffects.wrong(state.soundMuted);
      setChecked("wrong");
    }
  };

  const handleNext = () => {
    const nextIdx = idx + 1;
    if (nextIdx >= puzzles.length) {
      soundEffects.fanfare(state.soundMuted);
      recordGameWin(20);
    }
    setIdx(nextIdx);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>
          {idx + 1} / {puzzles.length}
        </span>
        <div className="h-2 flex-1 mx-3 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${((idx + 1) / puzzles.length) * 100}%` }}
          />
        </div>
        <span className="text-teal-700">{solvedCount} ✓</span>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              {t("sentenceBuilder")}
            </span>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              {pickText(
                current.item.dialoguePair
                  ? current.item.dialoguePair.promptTranslation
                  : current.item.translation
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => speech.speak(targetSentence)}
            className="shrink-0 rounded-full bg-teal-50 p-2 text-teal-700 hover:bg-teal-100"
            title={t("tapToListen")}
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>

        {/* Construction Zone (always LTR for Italian) */}
        <div
          dir="ltr"
          className={`min-h-[76px] rounded-2xl border-2 border-dashed p-3 flex flex-wrap gap-2 items-start transition ${
            checked === "correct"
              ? "border-emerald-400 bg-emerald-50/70"
              : checked === "wrong"
              ? "border-rose-400 bg-rose-50/70"
              : "border-slate-300 bg-slate-50"
          }`}
        >
          {pickedIndices.length === 0 ? (
            <span className="m-auto text-xs text-slate-400">
              Tap Italian word tiles below...
            </span>
          ) : (
            pickedIndices.map((sIdx, pos) => (
              <button
                key={`${sIdx}-${pos}`}
                type="button"
                disabled={checked === "correct"}
                onClick={() => {
                  soundEffects.snap(state.soundMuted);
                  setChecked("idle");
                  setPickedIndices((prev) => prev.filter((_, p) => p !== pos));
                }}
                className="rounded-xl bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 active:scale-95"
              >
                {scrambled[sIdx]}
              </button>
            ))
          )}
        </div>

        {/* Scrambled Tiles */}
        <div dir="ltr" className="flex flex-wrap gap-2 justify-center pt-1">
          {scrambled.map((word, sIdx) => {
            const used = pickedIndices.includes(sIdx);
            return (
              <button
                key={`${word}-${sIdx}`}
                type="button"
                disabled={used || checked === "correct"}
                onClick={() => {
                  soundEffects.snap(state.soundMuted);
                  setChecked("idle");
                  setPickedIndices((prev) => [...prev, sIdx]);
                }}
                className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  used
                    ? "border-slate-200 bg-slate-100 text-transparent select-none"
                    : "border-slate-300 bg-white text-slate-800 shadow-xs hover:border-teal-400 active:scale-95"
                }`}
              >
                {word}
              </button>
            );
          })}
        </div>

        {checked === "wrong" && (
          <div className="rounded-xl bg-rose-50 p-2.5 text-xs text-rose-800">
            <span className="font-bold">{t("incorrect")}:</span>{" "}
            <span dir="ltr" className="font-semibold">
              {targetSentence}
            </span>
          </div>
        )}
        {checked === "correct" && (
          <div className="rounded-xl bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">
            {t("correct")} (+10 {t("xp")})
          </div>
        )}

        {/* Controls */}
        <div className="flex gap-2 pt-1">
          {checked !== "correct" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setPickedIndices([]);
                  setChecked("idle");
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                <Eraser className="h-4 w-4" />
                {t("clearTiles")}
              </button>
              <button
                type="button"
                disabled={!allPicked}
                onClick={handleCheck}
                className="flex-1 rounded-xl bg-teal-700 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-40"
              >
                {t("checkAnswer")}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
            >
              {t("nextQuestion")}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
