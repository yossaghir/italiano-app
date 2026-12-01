"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookCheck,
  Briefcase,
  HelpCircle,
  Layers,
  Mic,
  Puzzle,
  Timer,
} from "lucide-react";
import { courseIndex, lessonsById, lessonsList } from "@/data/generated";
import { useI18n } from "@/lib/i18n";
import { FlashcardsMode } from "@/components/modes/FlashcardsMode";
import { QuizMode } from "@/components/modes/QuizMode";
import { SentenceBuilderMode } from "@/components/modes/SentenceBuilderMode";
import { MemoryMatchMode } from "@/components/modes/MemoryMatchMode";
import { PronunciationStudio } from "@/components/modes/PronunciationStudio";

export type PracticeModeId =
  | "flashcards"
  | "quiz"
  | "builder"
  | "match"
  | "pronunciation";

interface PracticeHubProps {
  initialLessonId?: string;
  initialMode?: PracticeModeId | null;
}

export function PracticeHub({ initialLessonId, initialMode }: PracticeHubProps) {
  const { dir, t } = useI18n();
  const [scope, setScope] = useState<string>(initialLessonId ?? "all");
  const [activeMode, setActiveMode] = useState<PracticeModeId | null>(initialMode ?? null);

  const scopedData = useMemo(() => {
    if (scope === "client") {
      const items = courseIndex.clientPhrases;
      const quizzes = lessonsList
        .flatMap((l) => l.quizzes)
        .filter((q) =>
          items.some((it) => q.id.startsWith(it.id))
        );
      return {
        items,
        quizzes: quizzes.length > 0 ? quizzes : lessonsList.flatMap((l) => l.quizzes),
        lessonId: "client-kit",
      };
    }
    if (scope !== "all" && lessonsById[scope]) {
      const lesson = lessonsById[scope];
      return {
        items: lesson.items,
        quizzes: lesson.quizzes,
        lessonId: lesson.id,
      };
    }
    return {
      items: lessonsList.flatMap((l) => l.items),
      quizzes: lessonsList.flatMap((l) => l.quizzes),
      lessonId: "all-lessons",
    };
  }, [scope]);

  const modes: Array<{
    id: PracticeModeId;
    title: string;
    desc: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      id: "flashcards",
      title: t("flashcards"),
      desc: t("flashcardsDesc"),
      icon: <Layers className="h-5 w-5" />,
      accent: "bg-teal-50 text-teal-700 ring-teal-200",
    },
    {
      id: "quiz",
      title: t("quizzes"),
      desc: t("quizzesDesc"),
      icon: <HelpCircle className="h-5 w-5" />,
      accent: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    },
    {
      id: "builder",
      title: t("sentenceBuilder"),
      desc: t("sentenceBuilderDesc"),
      icon: <Puzzle className="h-5 w-5" />,
      accent: "bg-amber-50 text-amber-700 ring-amber-200",
    },
    {
      id: "match",
      title: t("memoryMatch"),
      desc: t("memoryMatchDesc"),
      icon: <Timer className="h-5 w-5" />,
      accent: "bg-rose-50 text-rose-700 ring-rose-200",
    },
    {
      id: "pronunciation",
      title: t("pronunciationStudio"),
      desc: t("pronunciationStudioDesc"),
      icon: <Mic className="h-5 w-5" />,
      accent: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Scope Filter + Optional Back Button */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5">
        {activeMode && (
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <button
              type="button"
              onClick={() => setActiveMode(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              {dir === "rtl" ? (
                <ArrowRight className="h-3.5 w-3.5" />
              ) : (
                <ArrowLeft className="h-3.5 w-3.5" />
              )}
              {t("tabPractice")}
            </button>
            <span className="text-xs font-bold text-teal-800">
              {modes.find((m) => m.id === activeMode)?.title}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setScope("all")}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              scope === "all"
                ? "bg-teal-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <BookCheck className="h-3.5 w-3.5" />
            {t("allLessonsFilter")}
          </button>
          <button
            type="button"
            onClick={() => setScope("client")}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              scope === "client"
                ? "bg-amber-600 text-white"
                : "bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            {t("clientOnlyFilter")}
          </button>
          <select
            value={scope !== "all" && scope !== "client" ? scope : ""}
            onChange={(e) => {
              if (e.target.value) setScope(e.target.value);
            }}
            aria-label="Filter by lesson"
            className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="">{t("lessons")}...</option>
            {courseIndex.lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.order}. {l.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mode Hub or Active Mode */}
      {!activeMode ? (
        <div className="space-y-2.5">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMode(m.id)}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 text-start shadow-xs transition hover:border-teal-300 hover:shadow-sm active:scale-[0.99]"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${m.accent}`}
              >
                {m.icon}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-slate-900">{m.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">{m.desc}</p>
              </div>
            </button>
          ))}
        </div>
      ) : activeMode === "flashcards" ? (
        <FlashcardsMode key={`fc-${scope}`} items={scopedData.items} />
      ) : activeMode === "quiz" ? (
        <QuizMode
          key={`qz-${scope}`}
          questions={scopedData.quizzes}
          scopeLessonId={scopedData.lessonId}
        />
      ) : activeMode === "builder" ? (
        <SentenceBuilderMode key={`sb-${scope}`} items={scopedData.items} />
      ) : activeMode === "match" ? (
        <MemoryMatchMode
          key={`mm-${scope}`}
          items={scopedData.items}
          pronunciations={courseIndex.allPronunciations}
        />
      ) : (
        <PronunciationStudio
          pronunciations={courseIndex.allPronunciations}
          clientPhrases={courseIndex.clientPhrases}
        />
      )}
    </div>
  );
}
