"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface QuizScoreRecord {
  best: number;
  total: number;
  attempts: number;
}

export interface ComeSiDiceStats {
  attempts: number;
  correct: number;
  streak: number;
  bestStreak: number;
  roastedIds: string[];
}

export interface ProgressState {
  xp: number;
  streakDays: number;
  lastActiveDate: string;
  todayXp: number;
  dailyGoalXp: number;
  masteredIds: string[];
  learningIds: string[];
  completedLessons: string[];
  quizScores: Record<string, QuizScoreRecord>;
  gamesWon: number;
  soundMuted: boolean;
  speechSpeed: 1 | 0.7;
  comeSiDiceStats: ComeSiDiceStats;
}

const STORAGE_KEY = "parla_progress_v1";

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_STATE: ProgressState = {
  xp: 0,
  streakDays: 0,
  lastActiveDate: "",
  todayXp: 0,
  dailyGoalXp: 50,
  masteredIds: [],
  learningIds: [],
  completedLessons: [],
  quizScores: {},
  gamesWon: 0,
  soundMuted: false,
  speechSpeed: 1,
  comeSiDiceStats: {
    attempts: 0,
    correct: 0,
    streak: 0,
    bestStreak: 0,
    roastedIds: [],
  },
};

interface ProgressContextValue {
  state: ProgressState;
  hydrated: boolean;
  addXp: (amount: number) => void;
  markMastered: (itemId: string) => void;
  markStillLearning: (itemId: string) => void;
  recordQuizScore: (lessonId: string, score: number, total: number) => void;
  recordGameWin: (xpEarned: number) => void;
  recordComeSiDiceResult: (entryId: string, isCorrect: boolean) => void;
  markLessonVisited: (lessonId: string) => void;
  toggleMute: () => void;
  setSpeechSpeed: (speed: 1 | 0.7) => void;
  resetProgress: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

function bumpDailyActivity(prev: ProgressState, xpToAdd: number): ProgressState {
  const today = getTodayIso();
  const yesterday = getYesterdayIso();
  let streakDays = prev.streakDays;
  let todayXp = prev.todayXp;

  if (prev.lastActiveDate !== today) {
    todayXp = 0;
    if (prev.lastActiveDate === yesterday) {
      streakDays = prev.streakDays + 1;
    } else if (prev.lastActiveDate === "") {
      streakDays = 1;
    } else {
      streakDays = 1;
    }
  } else if (streakDays === 0) {
    streakDays = 1;
  }

  return {
    ...prev,
    xp: prev.xp + xpToAdd,
    todayXp: todayXp + xpToAdd,
    streakDays,
    lastActiveDate: today,
  };
}

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ProgressState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ProgressState>;
        const today = getTodayIso();
        const yesterday = getYesterdayIso();
        const isSameDay = parsed.lastActiveDate === today;
        const streakAlive =
          parsed.lastActiveDate === today || parsed.lastActiveDate === yesterday;

        setState({
          ...DEFAULT_STATE,
          ...parsed,
          comeSiDiceStats: {
            ...DEFAULT_STATE.comeSiDiceStats,
            ...(parsed.comeSiDiceStats ?? {}),
          },
          todayXp: isSameDay ? parsed.todayXp ?? 0 : 0,
          streakDays: streakAlive ? parsed.streakDays ?? 0 : 0,
        });
      }
    } catch {
      // ignore storage parse failures
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  const addXp = (amount: number) => {
    setState((prev) => bumpDailyActivity(prev, amount));
  };

  const markMastered = (itemId: string) => {
    setState((prev) => {
      const nextMastered = prev.masteredIds.includes(itemId)
        ? prev.masteredIds
        : [...prev.masteredIds, itemId];
      const nextLearning = prev.learningIds.filter((id) => id !== itemId);
      const updated = bumpDailyActivity(prev, prev.masteredIds.includes(itemId) ? 2 : 5);
      return {
        ...updated,
        masteredIds: nextMastered,
        learningIds: nextLearning,
      };
    });
  };

  const markStillLearning = (itemId: string) => {
    setState((prev) => {
      const nextLearning = prev.learningIds.includes(itemId)
        ? prev.learningIds
        : [...prev.learningIds, itemId];
      const nextMastered = prev.masteredIds.filter((id) => id !== itemId);
      const updated = bumpDailyActivity(prev, 2);
      return {
        ...updated,
        masteredIds: nextMastered,
        learningIds: nextLearning,
      };
    });
  };

  const recordQuizScore = (lessonId: string, score: number, total: number) => {
    setState((prev) => {
      const existing = prev.quizScores[lessonId];
      const best = existing ? Math.max(existing.best, score) : score;
      const attempts = (existing?.attempts ?? 0) + 1;
      const completed =
        total > 0 && score / total >= 0.6 && !prev.completedLessons.includes(lessonId)
          ? [...prev.completedLessons, lessonId]
          : prev.completedLessons;
      const xpGain = Math.max(5, score * 10);
      const updated = bumpDailyActivity(prev, xpGain);
      return {
        ...updated,
        completedLessons: completed,
        quizScores: {
          ...prev.quizScores,
          [lessonId]: { best, total, attempts },
        },
      };
    });
  };

  const recordGameWin = (xpEarned: number) => {
    setState((prev) => {
      const updated = bumpDailyActivity(prev, xpEarned);
      return {
        ...updated,
        gamesWon: prev.gamesWon + 1,
      };
    });
  };

  const recordComeSiDiceResult = (entryId: string, isCorrect: boolean) => {
    setState((prev) => {
      const cur = prev.comeSiDiceStats ?? DEFAULT_STATE.comeSiDiceStats;
      const nextStreak = isCorrect ? cur.streak + 1 : 0;
      const nextBest = Math.max(cur.bestStreak, nextStreak);
      const nextRoasted = isCorrect
        ? cur.roastedIds.filter((id) => id !== entryId)
        : cur.roastedIds.includes(entryId)
        ? cur.roastedIds
        : [...cur.roastedIds, entryId];
      const updated = bumpDailyActivity(prev, isCorrect ? 10 : 2);
      return {
        ...updated,
        comeSiDiceStats: {
          attempts: cur.attempts + 1,
          correct: cur.correct + (isCorrect ? 1 : 0),
          streak: nextStreak,
          bestStreak: nextBest,
          roastedIds: nextRoasted,
        },
      };
    });
  };

  const markLessonVisited = (lessonId: string) => {
    setState((prev) => {
      if (prev.completedLessons.includes(lessonId)) return prev;
      return prev;
    });
  };

  const toggleMute = () => {
    setState((prev) => ({ ...prev, soundMuted: !prev.soundMuted }));
  };

  const setSpeechSpeed = (speed: 1 | 0.7) => {
    setState((prev) => ({ ...prev, speechSpeed: speed }));
  };

  const resetProgress = () => {
    setState(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <ProgressContext.Provider
      value={{
        state,
        hydrated,
        addXp,
        markMastered,
        markStillLearning,
        recordQuizScore,
        recordGameWin,
        recordComeSiDiceResult,
        markLessonVisited,
        toggleMute,
        setSpeechSpeed,
        resetProgress,
      }}
    >
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside ProgressProvider");
  return ctx;
}
