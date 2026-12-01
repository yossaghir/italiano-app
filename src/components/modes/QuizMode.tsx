"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, HelpCircle, RotateCcw, Sparkles, Volume2, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";
import { useSpeech } from "@/lib/speech-context";
import { soundEffects } from "@/lib/sound-effects";
import type { QuizQuestion } from "@/types/course";

interface QuizModeProps {
  questions: QuizQuestion[];
  scopeLessonId: string;
}

export function QuizMode({ questions, scopeLessonId }: QuizModeProps) {
  const { t, pickText } = useI18n();
  const { state, recordQuizScore } = useProgress();
  const speech = useSpeech();

  const deck = useMemo(() => {
    // Prioritize cloze and Q&A questions first
    const sorted = [...questions].sort((a, b) => {
      const rank = (q: QuizQuestion) =>
        q.type === "cloze" ? 0 : q.type === "qa_match" ? 1 : q.type === "true_false" ? 2 : 3;
      return rank(a) - rank(b);
    });
    return sorted.slice(0, 12);
  }, [questions]);

  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  if (deck.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
        No quiz questions available for this selection yet.
      </div>
    );
  }

  if (done) {
    const pct = Math.round((score / deck.length) * 100);
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xs space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <Sparkles className="h-7 w-7" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t("quizComplete")}</h3>
          <p className="mt-1 text-2xl font-extrabold text-teal-700">
            {score} / {deck.length} ({pct}%)
          </p>
          <p className="mt-1 text-xs font-semibold text-amber-700">
            +{Math.max(5, score * 10)} {t("xp")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIdx(0);
            setSelected(null);
            setScore(0);
            setDone(false);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <RotateCcw className="h-4 w-4" />
          {t("playAgain")}
        </button>
      </div>
    );
  }

  const q = deck[idx];
  const answered = selected !== null;
  const isCorrect = answered && selected === q.correctAnswer;

  const handleSelect = (opt: string) => {
    if (answered) return;
    setSelected(opt);
    const right = opt === q.correctAnswer;
    if (right) {
      soundEffects.correct(state.soundMuted);
      setScore((s) => s + 1);
    } else {
      soundEffects.wrong(state.soundMuted);
    }
    // Speak the full Italian sentence/answer for reinforcement
    speech.speak(q.type === "qa_match" ? q.correctAnswer : q.promptIt);
  };

  const handleNext = () => {
    const nextIdx = idx + 1;
    if (nextIdx >= deck.length) {
      soundEffects.fanfare(state.soundMuted);
      recordQuizScore(scopeLessonId, score, deck.length);
      setDone(true);
    } else {
      setIdx(nextIdx);
      setSelected(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>
          {idx + 1} / {deck.length}
        </span>
        <div className="h-2 flex-1 mx-3 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${((idx + 1) / deck.length) * 100}%` }}
          />
        </div>
        <span className="text-emerald-700">
          {score} {t("correct").split("!")[0]}
        </span>
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-indigo-700">
            <HelpCircle className="h-3 w-3" />
            {q.type === "cloze"
              ? "Fill the Blank"
              : q.type === "qa_match"
              ? "Q&A Reply"
              : q.type === "true_false"
              ? "Vero / Falso"
              : "Translation"}
          </span>
          <button
            type="button"
            onClick={() => speech.speak(q.promptIt)}
            className="rounded-full bg-teal-50 p-2 text-teal-700 hover:bg-teal-100"
            aria-label="Listen"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>

        <div className="text-base font-bold text-slate-900 leading-relaxed" dir="ltr">
          {q.type === "cloze" && q.blankSentence
            ? q.blankSentence.split("___").map((part, i, arr) => (
                <React.Fragment key={i}>
                  {part}
                  {i < arr.length - 1 && (
                    <span className="mx-1 inline-block min-w-[64px] rounded-lg border-2 border-dashed border-teal-500 bg-teal-50 px-2 py-0.5 text-center text-teal-800">
                      {answered ? q.correctAnswer : "___"}
                    </span>
                  )}
                </React.Fragment>
              ))
            : q.promptIt}
        </div>

        {q.type !== "choice" && (q.promptTranslation.en || q.promptTranslation.ar) && (
          <p className="text-xs text-slate-500">{pickText(q.promptTranslation)}</p>
        )}

        {/* Options */}
        <div className="space-y-2 pt-2">
          {q.options.map((opt) => {
            const isPicked = selected === opt;
            const isRightOpt = opt === q.correctAnswer;

            let btnStyle =
              "border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-400 hover:bg-white";
            if (answered) {
              if (isRightOpt) {
                btnStyle = "border-emerald-500 bg-emerald-50 text-emerald-900 font-bold";
              } else if (isPicked) {
                btnStyle = "border-rose-500 bg-rose-50 text-rose-900";
              } else {
                btnStyle = "border-slate-200 bg-slate-50 text-slate-400 opacity-70";
              }
            }

            return (
              <button
                key={opt}
                type="button"
                disabled={answered}
                onClick={() => handleSelect(opt)}
                dir={q.type === "choice" ? undefined : "ltr"}
                className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-start text-sm font-semibold transition active:scale-[0.99] ${btnStyle}`}
              >
                <span>{opt}</span>
                {answered && isRightOpt && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                )}
                {answered && isPicked && !isRightOpt && (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
              </button>
            );
          })}
        </div>

        {/* Feedback + Next */}
        {answered && (
          <div className="pt-2 space-y-2">
            <div
              className={`rounded-xl p-2.5 text-xs font-semibold ${
                isCorrect ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
              }`}
            >
              {isCorrect ? t("correct") : `${t("incorrect")}: ${q.correctAnswer}`}
              {q.explanation && (
                <div className="mt-1 font-normal opacity-90">{pickText(q.explanation)}</div>
              )}
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800"
            >
              {t("nextQuestion")}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
