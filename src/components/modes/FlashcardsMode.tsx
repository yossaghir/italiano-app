"use client";

import React, { useMemo, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles, Volume2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";
import { useSpeech } from "@/lib/speech-context";
import { soundEffects } from "@/lib/sound-effects";
import { HighlightedSentence } from "@/components/HighlightedSentence";
import type { SentenceItem } from "@/types/course";

interface FlashcardsModeProps {
  items: SentenceItem[];
}

export function FlashcardsMode({ items }: FlashcardsModeProps) {
  const { lang, t, pickText } = useI18n();
  const { state, markMastered, markStillLearning } = useProgress();
  const speech = useSpeech();

  const deck = useMemo(() => {
    const usable = items.filter((it) => it.it.length > 1 && (it.translation.en || it.translation.ar));
    // Put "Still Learning" and unmastered items first
    const prioritized = [...usable].sort((a, b) => {
      const aM = state.masteredIds.includes(a.id) ? 1 : 0;
      const bM = state.masteredIds.includes(b.id) ? 1 : 0;
      if (aM !== bM) return aM - bM;
      const aL = state.learningIds.includes(a.id) ? -1 : 0;
      const bL = state.learningIds.includes(b.id) ? -1 : 0;
      return aL - bL;
    });
    return prioritized.slice(0, 15);
  }, [items, state.learningIds, state.masteredIds]);

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const [gotItSession, setGotItSession] = useState(0);
  const touchStartX = useRef<number | null>(null);

  if (deck.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
        No flashcards available for this filter.
      </div>
    );
  }

  const finished = index >= deck.length;

  if (finished) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xs space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <Sparkles className="h-7 w-7" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t("quizComplete")}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {gotItSession} / {doneCount} {t("mastered")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIndex(0);
            setFlipped(false);
            setDoneCount(0);
            setGotItSession(0);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <RotateCcw className="h-4 w-4" />
          {t("playAgain")}
        </button>
      </div>
    );
  }

  const card = deck[index];
  const isSpeakingCard = speech.isSpeaking && speech.activeId === `fc-${card.id}`;

  const handleGrade = (mastered: boolean) => {
    if (mastered) {
      soundEffects.correct(state.soundMuted);
      markMastered(card.id);
      setGotItSession((c) => c + 1);
    } else {
      soundEffects.flip(state.soundMuted);
      markStillLearning(card.id);
    }
    setDoneCount((c) => c + 1);
    const nextIdx = index + 1;
    if (nextIdx >= deck.length) {
      soundEffects.fanfare(state.soundMuted);
    }
    setFlipped(false);
    setIndex(nextIdx);
  };

  return (
    <div className="space-y-4">
      {/* Progress */}
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>
          {index + 1} / {deck.length}
        </span>
        <div className="h-2 flex-1 mx-3 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${((index + 1) / deck.length) * 100}%` }}
          />
        </div>
        <span className="text-emerald-700">+{gotItSession}</span>
      </div>

      {/* Swipeable Flip Card */}
      <div
        className="perspective-1000"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;
          if (dx > 65) handleGrade(true);
          else if (dx < -65) handleGrade(false);
        }}
      >
        <div
          onClick={() => {
            soundEffects.flip(state.soundMuted);
            setFlipped((f) => !f);
          }}
          className={`relative min-h-[250px] cursor-pointer rounded-3xl transition-transform duration-500 preserve-3d ${
            flipped ? "rotate-y-180" : ""
          }`}
        >
          {/* Front */}
          <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-md">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                IT
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speech.speak(card.it, { id: `fc-${card.id}` });
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 text-white shadow-sm hover:bg-teal-800 active:scale-95"
                aria-label="Listen"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            </div>

            <div className="my-auto py-4 text-center">
              <div className="text-lg font-bold text-slate-900 leading-relaxed">
                <HighlightedSentence
                  text={card.it}
                  runs={card.runs}
                  isActive={isSpeakingCard}
                  activeWordIndex={speech.activeWordIndex}
                />
              </div>
              {card.grammarBreakdowns.length > 0 && (
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {card.grammarBreakdowns.map((gb, i) => (
                    <span
                      key={i}
                      dir="ltr"
                      className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                    >
                      {gb.token} = {gb.explanation}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <p className="text-center text-xs text-slate-400">{t("flipCard")}</p>
          </div>

          {/* Back */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-teal-200 bg-gradient-to-br from-teal-50 to-white p-5 shadow-md">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                {lang === "ar" ? "AR / EN" : "EN / AR"}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speech.speak(card.it, { id: `fc-${card.id}` });
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-teal-700 ring-1 ring-teal-200 hover:bg-teal-50"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            <div className="my-auto space-y-3 text-center">
              <p className="text-lg font-bold text-slate-900">{pickText(card.translation)}</p>
              <p
                className="text-sm text-slate-500"
                dir={lang === "ar" ? "ltr" : "rtl"}
              >
                {lang === "ar" ? card.translation.en : card.translation.ar}
              </p>
              <div className="pt-2 border-t border-teal-100 text-xs font-medium text-teal-800" dir="ltr">
                {card.it}
              </div>
            </div>

            <p className="text-center text-[11px] text-slate-400">
              {card.isClientRelevant ? `💼 ${t("clientReady")}` : "🇮🇹"}
            </p>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={() => handleGrade(false)}
          className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 py-3.5 text-sm font-bold text-amber-900 shadow-xs hover:bg-amber-100 active:scale-[0.98]"
        >
          <X className="h-4 w-4" />
          {t("stillLearning")}
        </button>
        <button
          type="button"
          onClick={() => handleGrade(true)}
          className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-[0.98]"
        >
          <Check className="h-4 w-4" />
          {t("gotIt")}
        </button>
      </div>
    </div>
  );
}
