"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Image as ImageIcon,
  Play,
  Sparkles,
  Square,
  Volume2,
  X,
  ZoomIn,
} from "lucide-react";
import { courseIndex, lessonsById } from "@/data/generated";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";
import { useSpeech } from "@/lib/speech-context";
import { soundEffects } from "@/lib/sound-effects";
import { withBasePath } from "@/lib/paths";
import { HighlightedSentence } from "@/components/HighlightedSentence";
import type { LessonData, SentenceItem, SlideData } from "@/types/course";

interface CourseExplorerProps {
  onQuickLaunchPractice?: (
    lessonId: string,
    mode: "flashcards" | "quiz" | "come-si-dice"
  ) => void;
}

export function CourseExplorer({ onQuickLaunchPractice }: CourseExplorerProps) {
  const { lang, dir, t, pickText } = useI18n();
  const { state, markMastered, addXp } = useProgress();
  const speech = useSpeech();

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [tfAnswers, setTfAnswers] = useState<Record<string, boolean>>({});

  const selectedLesson: LessonData | null = selectedLessonId
    ? lessonsById[selectedLessonId] ?? null
    : null;

  const getLessonMasteryPct = (lessonId: string) => {
    const lesson = lessonsById[lessonId];
    if (!lesson || lesson.items.length === 0) return 0;
    const masteredCount = lesson.items.filter((it) =>
      state.masteredIds.includes(it.id)
    ).length;
    return Math.round((masteredCount / lesson.items.length) * 100);
  };

  if (!selectedLesson) {
    return (
      <div className="space-y-4">
        {/* Hero Overview Card */}
        <div className="rounded-2xl bg-gradient-to-br from-teal-700 via-teal-800 to-emerald-900 p-4 text-white shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-teal-50">
                <Sparkles className="h-3 w-3" />
                {courseIndex.totalLessons} {t("lessons")}
              </span>
              <h2 className="mt-2 text-lg font-bold leading-snug">{t("courseMap")}</h2>
              <p className="mt-0.5 text-xs text-teal-100/90">{t("courseMapSub")}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur-xs">
              <div className="text-lg font-bold">{courseIndex.totalClientPhrases}</div>
              <div className="text-[10px] text-teal-100">{t("clientPhrases")}</div>
            </div>
          </div>
        </div>

        {/* Come si dice? Quick-Launch Card */}
        {onQuickLaunchPractice && (
          <button
            type="button"
            onClick={() => onQuickLaunchPractice("all", "come-si-dice")}
            className="relative w-full overflow-hidden rounded-2xl border border-stone-200 bg-[#FAF9F6] p-3.5 text-start shadow-xs transition hover:border-stone-300 hover:shadow-sm active:scale-[0.99]"
          >
            <div className="absolute inset-x-0 top-0 grid h-1 grid-cols-3">
              <div className="bg-emerald-600" />
              <div className="bg-white" />
              <div className="bg-rose-600" />
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-stone-900">
                    {t("comeSiDice")}
                  </span>
                  <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                    Coach Giulia
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-stone-500">{t("comeSiDiceDesc")}</p>
              </div>
              <ChevronRight
                className={`h-4 w-4 shrink-0 text-stone-400 ${
                  dir === "rtl" ? "rotate-180" : ""
                }`}
              />
            </div>
          </button>
        )}

        {/* Lesson Cards */}
        <div className="space-y-3">
          {courseIndex.lessons.map((lesson) => {
            const pct = getLessonMasteryPct(lesson.id);
            const quizBest = state.quizScores[lesson.id];

            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => {
                  soundEffects.flip(state.soundMuted);
                  setSelectedLessonId(lesson.id);
                }}
                className="group w-full rounded-2xl border border-slate-200/90 bg-white p-3.5 text-start shadow-xs transition hover:border-teal-300 hover:shadow-sm active:scale-[0.99]"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-sm font-bold text-teal-800 ring-1 ring-teal-200/70">
                    {lesson.order}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-teal-800">
                        {lesson.title}
                      </h3>
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-teal-600 ${
                          dir === "rtl" ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                      {pickText(lesson.subtitle)}
                    </p>

                    {/* Metrics row */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5">
                        <BookOpen className="h-3 w-3 text-slate-500" />
                        {lesson.wordCount} {t("words")}
                      </span>
                      {lesson.clientPhraseCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                          <Briefcase className="h-3 w-3 text-amber-600" />
                          {lesson.clientPhraseCount} {t("clientReady")}
                        </span>
                      )}
                      {lesson.imageCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700">
                          <ImageIcon className="h-3 w-3" />
                          {lesson.imageCount}
                        </span>
                      )}
                      {quizBest && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          {quizBest.best}/{quizBest.total}
                        </span>
                      )}
                    </div>

                    {/* Progress bar */}
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-teal-700">{pct}%</span>
                    </div>
                  </div>

                  {/* Optional textbook thumbnail */}
                  {lesson.thumbnailImage && (
                    <div className="hidden xs:block sm:block h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                      <img
                        src={withBasePath(lesson.thumbnailImage)}
                        alt={lesson.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Slide Explorer view for selectedLesson
  const visibleSlides = selectedLesson.slides.filter(
    (s) => s.kind !== "cover" || s.images.length > 0 || s.notes
  );

  const handleTapSentence = (item: SentenceItem) => {
    speech.speak(item.it, { id: item.id });
  };

  const handlePlayDialogue = (item: SentenceItem) => {
    if (!item.dialoguePair) return;
    if (speech.isSpeaking && speech.activeId?.startsWith(item.id)) {
      speech.stop();
      return;
    }
    const lines = [
      { id: `${item.id}-prompt`, text: item.dialoguePair.prompt },
      ...item.dialoguePair.replies.map((r, idx) => ({
        id: `${item.id}-reply-${idx}`,
        text: r.it,
      })),
    ];
    speech.speakDialogue(lines);
  };

  return (
    <div className="space-y-4">
      {/* Sticky Lesson Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              speech.stop();
              setSelectedLessonId(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 active:scale-95"
          >
            {dir === "rtl" ? (
              <ArrowRight className="h-3.5 w-3.5" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5" />
            )}
            {t("backToMap")}
          </button>

          {onQuickLaunchPractice && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onQuickLaunchPractice(selectedLesson.id, "flashcards")}
                className="rounded-xl bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                {t("flashcards")}
              </button>
              <button
                type="button"
                onClick={() => onQuickLaunchPractice(selectedLesson.id, "quiz")}
                className="rounded-xl bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                {t("quizzes")}
              </button>
            </div>
          )}
        </div>

        <div className="mt-3">
          <h2 className="text-base font-bold text-slate-900">{selectedLesson.title}</h2>
          <p className="text-xs text-slate-500">{pickText(selectedLesson.subtitle)}</p>
        </div>
      </div>

      {/* Slides */}
      <div className="space-y-4">
        {visibleSlides.map((slide: SlideData) => (
          <div
            key={slide.slideNumber}
            className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                  #{slide.slideNumber}
                </span>
                <h3 className="truncate text-sm font-bold text-slate-800">{slide.title}</h3>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-600">
                {slide.kind.replace("_", " ")}
              </span>
            </div>

            {/* Embedded Textbook Images */}
            {slide.images.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>{t("textbookPages")}</span>
                  <span className="text-[11px] font-normal text-slate-400">
                    ({t("tapToZoom")})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {slide.images.map((imgSrc, i) => (
                    <button
                      key={imgSrc}
                      type="button"
                      onClick={() => setZoomedImage(imgSrc)}
                      className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 aspect-[4/3]"
                    >
                      <img
                        src={withBasePath(imgSrc)}
                        alt={`${selectedLesson.title} slide ${slide.slideNumber} page ${i + 1}`}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white">
                        <ZoomIn className="h-3 w-3" />
                        Zoom
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Speaker Notes */}
            {slide.notes && (
              <div className="rounded-xl bg-amber-50/80 border border-amber-200/70 p-2.5 text-xs text-amber-900">
                <div className="font-semibold mb-0.5">{t("notesTitle")}</div>
                <p className="whitespace-pre-line">{slide.notes}</p>
              </div>
            )}

            {/* Slide Items */}
            <div className="space-y-2.5">
              {slide.items.map((item) => {
                const isMastered = state.masteredIds.includes(item.id);
                const transEn = item.translation.en;
                const transAr = item.translation.ar;

                // Sequence Card (Days, Numbers, Verb table, Yesterday-Today-Tomorrow)
                if (item.sequenceItems && item.sequenceItems.length > 0) {
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-teal-100 bg-teal-50/40 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-teal-900">
                          {pickText(item.translation, item.it)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleTapSentence(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-teal-700 shadow-xs ring-1 ring-teal-200 hover:bg-teal-50"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          {t("tapToListen")}
                        </button>
                      </div>
                      <div dir="ltr" className="flex flex-wrap gap-1.5">
                        {item.sequenceItems.map((seq, idx) => {
                          const seqId = `${item.id}-seq-${idx}`;
                          const active = speech.isSpeaking && speech.activeId === seqId;
                          return (
                            <button
                              key={seqId}
                              type="button"
                              onClick={() => speech.speak(seq.it, { id: seqId })}
                              className={`rounded-lg border px-2.5 py-1.5 text-left transition active:scale-95 ${
                                active
                                  ? "border-teal-600 bg-teal-600 text-white shadow-xs"
                                  : "border-slate-200 bg-white text-slate-800 hover:border-teal-300"
                              }`}
                            >
                              <div className="text-xs font-bold">{seq.it}</div>
                              {(seq.translation.en || seq.translation.ar) && (
                                <div
                                  className={`text-[10px] ${
                                    active ? "text-teal-100" : "text-slate-500"
                                  }`}
                                >
                                  {lang === "ar"
                                    ? seq.translation.ar || seq.translation.en
                                    : seq.translation.en || seq.translation.ar}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                // Dialogue Pair Card
                if (item.dialoguePair) {
                  const playingThis =
                    speech.isSpeaking && speech.activeId?.startsWith(item.id);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                            Q&A
                          </span>
                          {item.isClientRelevant && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              <Briefcase className="h-2.5 w-2.5" />
                              {t("clientReady")}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePlayDialogue(item)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            playingThis
                              ? "bg-rose-600 text-white"
                              : "bg-teal-700 text-white hover:bg-teal-800"
                          }`}
                        >
                          {playingThis ? (
                            <Square className="h-3 w-3" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                          {t("playDialogue")}
                        </button>
                      </div>

                      {/* Prompt */}
                      <button
                        type="button"
                        onClick={() =>
                          speech.speak(item.dialoguePair!.prompt, {
                            id: `${item.id}-prompt`,
                          })
                        }
                        className="block w-full rounded-lg bg-white p-2 text-start ring-1 ring-slate-200/80 hover:ring-teal-300"
                      >
                        <div className="text-sm font-semibold text-slate-900">
                          <HighlightedSentence
                            text={item.dialoguePair.prompt}
                            runs={item.runs}
                            isActive={
                              speech.isSpeaking && speech.activeId === `${item.id}-prompt`
                            }
                            activeWordIndex={speech.activeWordIndex}
                          />
                        </div>
                        <div className="mt-1 text-xs text-slate-600">
                          {pickText(item.dialoguePair.promptTranslation)}
                        </div>
                      </button>

                      {/* Replies */}
                      <div className="space-y-1.5 ps-3 border-s-2 border-teal-300">
                        {item.dialoguePair.replies.map((rep, rIdx) => {
                          const rId = `${item.id}-reply-${rIdx}`;
                          return (
                            <button
                              key={rId}
                              type="button"
                              onClick={() => speech.speak(rep.it, { id: rId })}
                              className={`block w-full rounded-lg p-2 text-start transition ${
                                speech.isSpeaking && speech.activeId === rId
                                  ? "bg-teal-50 ring-2 ring-teal-500"
                                  : "bg-white ring-1 ring-slate-200/70 hover:ring-teal-300"
                              }`}
                            >
                              <div className="text-sm font-medium text-slate-800">
                                <HighlightedSentence
                                  text={rep.it}
                                  isActive={speech.isSpeaking && speech.activeId === rId}
                                  activeWordIndex={speech.activeWordIndex}
                                />
                              </div>
                              <div className="mt-0.5 text-xs text-slate-500">
                                {pickText(rep.translation)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                // Standard / Grammar / Vocabulary Sentence Card
                const isActive = speech.isSpeaking && speech.activeId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition ${
                      isActive
                        ? "border-teal-500 bg-teal-50/60 shadow-xs"
                        : "border-slate-200/80 bg-white hover:border-teal-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleTapSentence(item)}
                        className="min-w-0 flex-1 text-start"
                      >
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                            <Volume2 className="h-3.5 w-3.5" />
                          </span>
                          <div className="text-sm font-semibold text-slate-900 leading-snug">
                            <HighlightedSentence
                              text={item.it}
                              runs={item.runs}
                              isActive={isActive}
                              activeWordIndex={speech.activeWordIndex}
                            />
                          </div>
                        </div>

                        {/* Bilingual translations */}
                        <div className="mt-2 space-y-0.5 ps-8">
                          {lang === "ar" ? (
                            <>
                              {transAr && (
                                <p className="text-xs font-medium text-slate-700">{transAr}</p>
                              )}
                              {transEn && (
                                <p className="text-[11px] text-slate-400" dir="ltr">
                                  {transEn}
                                </p>
                              )}
                            </>
                          ) : (
                            <>
                              {transEn && (
                                <p className="text-xs font-medium text-slate-700">{transEn}</p>
                              )}
                              {transAr && (
                                <p className="text-xs text-slate-500" dir="rtl">
                                  {transAr}
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      </button>

                      {/* Mastery toggle */}
                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.snap(state.soundMuted);
                          markMastered(item.id);
                        }}
                        title={t("gotIt")}
                        className={`shrink-0 rounded-full p-1.5 transition ${
                          isMastered
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-400 hover:text-emerald-600"
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Grammar breakdown & tags */}
                    {(item.grammarBreakdowns.length > 0 ||
                      item.grammarTargets.length > 0 ||
                      item.isClientRelevant) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 ps-8">
                        {item.isClientRelevant && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200/70">
                            <Briefcase className="h-2.5 w-2.5" />
                            {t("clientReady")}
                          </span>
                        )}
                        {item.grammarBreakdowns.map((gb, gIdx) => (
                          <span
                            key={gIdx}
                            dir="ltr"
                            className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-800 ring-1 ring-indigo-200/60"
                          >
                            {gb.token} = {gb.explanation}
                          </span>
                        ))}
                        {item.grammarTargets.map((gt) => (
                          <span
                            key={gt}
                            dir="ltr"
                            className="rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-800"
                          >
                            ★ {gt}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* True / False Exercises from .extra.json if present */}
              {slide.trueFalseExercises && slide.trueFalseExercises.length > 0 && (
                <div className="space-y-2 pt-1">
                  {slide.trueFalseExercises.map((tf) => {
                    const chosen = tfAnswers[tf.id];
                    const answered = chosen !== undefined;
                    const isRight = answered && chosen === tf.answer;
                    return (
                      <div
                        key={tf.id}
                        className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2"
                      >
                        <div className="text-sm font-semibold text-slate-900" dir="ltr">
                          {tf.statement}
                        </div>
                        <div className="text-xs text-slate-600">{pickText(tf.translation)}</div>
                        <div className="flex gap-2">
                          {[true, false].map((val) => (
                            <button
                              key={String(val)}
                              type="button"
                              onClick={() => {
                                setTfAnswers((prev) => ({ ...prev, [tf.id]: val }));
                                if (val === tf.answer) {
                                  soundEffects.correct(state.soundMuted);
                                  addXp(5);
                                } else {
                                  soundEffects.wrong(state.soundMuted);
                                }
                              }}
                              className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition ${
                                chosen === val
                                  ? val === tf.answer
                                    ? "bg-emerald-600 text-white"
                                    : "bg-rose-600 text-white"
                                  : "bg-white text-slate-700 ring-1 ring-slate-200"
                              }`}
                            >
                              {val ? "Vero" : "Falso"}
                            </button>
                          ))}
                        </div>
                        {answered && (
                          <p
                            className={`text-xs font-semibold ${
                              isRight ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            {isRight ? t("correct") : t("incorrect")}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Lightbox Modal for Embedded Textbook Images */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-3"
          onClick={() => setZoomedImage(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedImage(null)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            aria-label="Close zoom"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={withBasePath(zoomedImage)}
            alt="Textbook slide zoomed"
            className="max-h-[88vh] max-w-full rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
