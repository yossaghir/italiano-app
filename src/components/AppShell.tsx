"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Flame,
  Gamepad2,
  Gauge,
  Globe,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { ProgressProvider, useProgress } from "@/lib/progress-store";
import { SpeechProvider, useSpeech } from "@/lib/speech-context";
import { soundEffects } from "@/lib/sound-effects";
import { warmSpeechEngine } from "@/hooks/useItalianSpeech";
import { CourseExplorer } from "@/components/CourseExplorer";
import { PracticeHub, type PracticeModeId } from "@/components/PracticeHub";
import { ClientKit } from "@/components/ClientKit";
import { ProgressDashboard } from "@/components/ProgressDashboard";

type NavTab = "learn" | "practice" | "client" | "progress";

function AppShellInner() {
  const { lang, toggleLang, t } = useI18n();
  const { state, toggleMute } = useProgress();
  const speech = useSpeech();

  const [activeTab, setActiveTab] = useState<NavTab>("learn");
  const [practiceLaunch, setPracticeLaunch] = useState<{
    lessonId?: string;
    mode?: PracticeModeId;
    key: number;
  }>({ key: 0 });
  const [voiceBannerDismissed, setVoiceBannerDismissed] = useState(false);

  // Unlock iOS Safari Web Audio & SpeechSynthesis on the first user tap/gesture
  useEffect(() => {
    const handleFirstTap = () => {
      soundEffects.unlock();
      warmSpeechEngine();
    };
    window.addEventListener("pointerdown", handleFirstTap, { once: true, passive: true });
    return () => window.removeEventListener("pointerdown", handleFirstTap);
  }, []);

  const handleQuickLaunchPractice = (
    lessonId: string,
    mode: "flashcards" | "quiz" | "come-si-dice"
  ) => {
    setPracticeLaunch({ lessonId, mode, key: Date.now() });
    setActiveTab("practice");
  };

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: "learn", label: t("tabLearn"), icon: <BookOpen className="h-5 w-5" /> },
    { id: "practice", label: t("tabPractice"), icon: <Gamepad2 className="h-5 w-5" /> },
    { id: "client", label: t("tabClientKit"), icon: <Briefcase className="h-5 w-5" /> },
    { id: "progress", label: t("tabProgress"), icon: <Trophy className="h-5 w-5" /> },
  ];

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col bg-[#F6F8F7] shadow-2xl ring-1 ring-slate-200/80">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          {/* Brand + Mini Stats */}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-600 via-white to-rose-600 text-[11px] font-black text-slate-900 ring-1 ring-slate-200">
                IT
              </span>
              <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900">
                {t("appName")}
              </h1>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-0.5 text-amber-700">
                <Trophy className="h-3 w-3" />
                {state.xp}
              </span>
              <span className="inline-flex items-center gap-0.5 text-rose-600">
                <Flame className="h-3 w-3" />
                {state.streakDays}
              </span>
            </div>
          </div>

          {/* Controls: Speed 1.0x/0.7x, SFX Mute, Language EN/AR */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => speech.setSpeed(speech.speed === 1 ? 0.7 : 1)}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                speech.speed === 0.7
                  ? "bg-amber-100 text-amber-900 ring-1 ring-amber-300"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
              title="Toggle Italian speech speed"
            >
              <Gauge className="h-3.5 w-3.5" />
              {speech.speed === 0.7 ? "0.7x" : "1.0x"}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className={`rounded-xl p-1.5 transition ${
                state.soundMuted
                  ? "bg-rose-50 text-rose-600 ring-1 ring-rose-200"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
              aria-label={state.soundMuted ? t("soundOff") : t("soundOn")}
              title={state.soundMuted ? t("soundOff") : t("soundOn")}
            >
              {state.soundMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-teal-800 active:scale-95"
              aria-label="Switch language EN / AR"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang === "en" ? "عربي" : "EN"}
            </button>
          </div>
        </div>
      </header>

      {/* Graceful Fallback Banner if Browser Lacks an it-IT TTS Voice */}
      {speech.voicesLoaded && !speech.hasItalianVoice && !voiceBannerDismissed && (
        <div className="mx-3.5 mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold">{t("noItalianVoiceTitle")}</div>
            <p className="mt-0.5 text-[11px] text-amber-800/90">
              {t("noItalianVoiceDesc")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVoiceBannerDismissed(true)}
            className="text-amber-700 hover:text-amber-900"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-3.5 py-4 pb-24">
        {activeTab === "learn" && (
          <CourseExplorer onQuickLaunchPractice={handleQuickLaunchPractice} />
        )}
        {activeTab === "practice" && (
          <PracticeHub
            key={practiceLaunch.key}
            initialLessonId={practiceLaunch.lessonId}
            initialMode={practiceLaunch.mode ?? null}
          />
        )}
        {activeTab === "client" && <ClientKit />}
        {activeTab === "progress" && <ProgressDashboard />}
      </main>

      {/* Bottom 4-Tab Thumb Navigation Bar */}
      <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md">
        <div className="grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  speech.stop();
                  setActiveTab(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "bg-teal-50 text-teal-800"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {item.icon}
                <span className="truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function AppShell() {
  return (
    <I18nProvider>
      <ProgressProvider>
        <SpeechProvider>
          <AppShellInner />
        </SpeechProvider>
      </ProgressProvider>
    </I18nProvider>
  );
}
