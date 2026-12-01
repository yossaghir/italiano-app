"use client";

import React, { createContext, useContext } from "react";
import { useItalianSpeech } from "@/hooks/useItalianSpeech";

type SpeechContextValue = ReturnType<typeof useItalianSpeech>;

const SpeechContext = createContext<SpeechContextValue | null>(null);

export function SpeechProvider({ children }: { children: React.ReactNode }) {
  const speech = useItalianSpeech();
  return <SpeechContext.Provider value={speech}>{children}</SpeechContext.Provider>;
}

export function useSpeech() {
  const ctx = useContext(SpeechContext);
  if (!ctx) throw new Error("useSpeech must be used inside SpeechProvider");
  return ctx;
}
