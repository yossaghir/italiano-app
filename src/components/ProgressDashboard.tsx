"use client";

import React from "react";
import { Award, CheckCircle2, Flame, RotateCcw, Target, Trophy } from "lucide-react";
import { courseIndex, lessonsById } from "@/data/generated";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";

export function ProgressDashboard() {
  const { t, pickText } = useI18n();
  const { state, resetProgress } = useProgress();

  const dailyPct = Math.min(100, Math.round((state.todayXp / state.dailyGoalXp) * 100));
  const totalMastered = state.masteredIds.length;
  const totalItems = courseIndex.totalPhrases;
  const overallPct = totalItems > 0 ? Math.round((totalMastered / totalItems) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Stat Grid */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3 text-center">
          <Trophy className="mx-auto h-5 w-5 text-amber-600" />
          <div className="mt-1 text-lg font-extrabold text-slate-900">{state.xp}</div>
          <div className="text-[11px] font-semibold text-amber-800">{t("xp")}</div>
        </div>
        <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3 text-center">
          <Flame className="mx-auto h-5 w-5 text-rose-600" />
          <div className="mt-1 text-lg font-extrabold text-slate-900">{state.streakDays}</div>
          <div className="text-[11px] font-semibold text-rose-800">
            {t("streak")} ({t("days")})
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-center">
          <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-600" />
          <div className="mt-1 text-lg font-extrabold text-slate-900">{totalMastered}</div>
          <div className="text-[11px] font-semibold text-emerald-800">{t("mastered")}</div>
        </div>
      </div>

      {/* Daily Goal Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Target className="h-4 w-4 text-teal-700" />
            {t("dailyGoal")}
          </div>
          <span className="text-xs font-bold text-teal-700">
            {state.todayXp} / {state.dailyGoalXp} {t("xp")}
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all duration-300"
            style={{ width: `${dailyPct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>
            {t("mastered")}: {totalMastered} / {totalItems} ({overallPct}%)
          </span>
          <span>Games won: {state.gamesWon}</span>
        </div>
      </div>

      {/* Come si dice? Coach Giulia Stats */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-[#FAF9F6] shadow-xs">
        <div className="grid h-1 grid-cols-3">
          <div className="bg-emerald-600" />
          <div className="bg-white" />
          <div className="bg-rose-600" />
        </div>
        <div className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-stone-900">{t("comeSiDice")}</span>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
              Coach Giulia
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="rounded-xl border border-stone-200 bg-white p-2">
              <div className="text-base font-extrabold text-stone-900">
                {state.comeSiDiceStats?.attempts
                  ? Math.round(
                      (state.comeSiDiceStats.correct / state.comeSiDiceStats.attempts) * 100
                    )
                  : 0}
                %
              </div>
              <div className="text-[10px] font-semibold text-stone-500">Accuracy</div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-2">
              <div className="text-base font-extrabold text-amber-700">
                {state.comeSiDiceStats?.bestStreak ?? 0}
              </div>
              <div className="text-[10px] font-semibold text-stone-500">Best Streak</div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-2">
              <div className="text-base font-extrabold text-rose-600">
                {state.comeSiDiceStats?.roastedIds.length ?? 0}
              </div>
              <div className="text-[10px] font-semibold text-stone-500">
                {t("csdRoastedFilter")}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lesson-by-Lesson Mastery */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Award className="h-4 w-4 text-teal-700" />
          {t("lessonMastery")}
        </div>

        <div className="space-y-3">
          {courseIndex.lessons.map((l) => {
            const lessonData = lessonsById[l.id];
            const count = lessonData?.items.length ?? 0;
            const mastered =
              lessonData?.items.filter((it) => state.masteredIds.includes(it.id)).length ?? 0;
            const pct = count > 0 ? Math.round((mastered / count) * 100) : 0;
            const quiz = state.quizScores[l.id];

            return (
              <div key={l.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-slate-800">{l.title}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="text-slate-500 truncate">{pickText(l.subtitle)}</span>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    {quiz && (
                      <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        Quiz {quiz.best}/{quiz.total}
                      </span>
                    )}
                    <span className="font-bold text-teal-700">{pct}%</span>
                  </div>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reset Progress */}
      <button
        type="button"
        onClick={() => {
          if (window.confirm(t("resetConfirm"))) {
            resetProgress();
          }
        }}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white py-3 text-xs font-bold text-rose-700 hover:bg-rose-50"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        {t("resetProgress")}
      </button>
    </div>
  );
}
