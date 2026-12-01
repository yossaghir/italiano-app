"use client";

import React, { useState } from "react";
import { Mic, MicOff, Sparkles, Volume2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";
import { useSpeech } from "@/lib/speech-context";
import { computeWordSimilarity, useItalianRecognition } from "@/hooks/useItalianSpeech";
import { soundEffects } from "@/lib/sound-effects";
import type { PronunciationItem, SentenceItem } from "@/types/course";

interface PronunciationStudioProps {
  pronunciations: PronunciationItem[];
  clientPhrases: SentenceItem[];
}

export function PronunciationStudio({
  pronunciations,
  clientPhrases,
}: PronunciationStudioProps) {
  const { t, pickText } = useI18n();
  const { state, addXp } = useProgress();
  const speech = useSpeech();
  const recognition = useItalianRecognition();

  const [selectedCombo, setSelectedCombo] = useState<PronunciationItem | null>(
    pronunciations[0] ?? null
  );
  const [practicePhraseIdx, setPracticePhraseIdx] = useState(0);

  const speakTargets = clientPhrases
    .filter((p) => !p.sequenceItems && p.it.length <= 75)
    .slice(0, 12);
  const currentPhrase = speakTargets[practicePhraseIdx];
  const expectedSpeech = currentPhrase
    ? currentPhrase.dialoguePair
      ? currentPhrase.dialoguePair.prompt
      : currentPhrase.it
    : "Buongiorno, sono disponibile";

  const score =
    recognition.transcript && expectedSpeech
      ? computeWordSimilarity(expectedSpeech, recognition.transcript)
      : null;

  React.useEffect(() => {
    if (score !== null && score >= 60) {
      soundEffects.correct(state.soundMuted);
      addXp(8);
    } else if (score !== null) {
      soundEffects.wrong(state.soundMuted);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recognition.transcript]);

  return (
    <div className="space-y-4">
      {/* Phonetic Drill Pad */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{t("pronunciationStudio")}</h3>
          <p className="text-xs text-slate-500">{t("pronunciationStudioDesc")}</p>
        </div>

        <div dir="ltr" className="grid grid-cols-4 gap-2">
          {pronunciations.map((item) => {
            const isSel = selectedCombo?.id === item.id;
            const isSpeakingThis = speech.isSpeaking && speech.activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEffects.snap(state.soundMuted);
                  setSelectedCombo(item);
                  const sampleWord = item.examples[0] ?? item.combo;
                  speech.speak(sampleWord, { id: item.id });
                }}
                className={`rounded-xl border p-2.5 text-center transition active:scale-95 ${
                  isSpeakingThis
                    ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                    : isSel
                    ? "border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-500"
                    : "border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-300"
                }`}
              >
                <div className="text-sm font-extrabold">{item.combo}</div>
                <div
                  className={`text-[11px] font-mono ${
                    isSpeakingThis ? "text-emerald-100" : "text-teal-700"
                  }`}
                >
                  {item.phonetic}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Rule Details & Example Words */}
        {selectedCombo && (
          <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span dir="ltr" className="text-sm font-bold text-teal-900">
                  {selectedCombo.combo} {selectedCombo.phonetic}
                </span>
                <p className="text-xs text-slate-600 mt-0.5">{pickText(selectedCombo.tip)}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  speech.speak(selectedCombo.examples.join(", ") || selectedCombo.combo, {
                    id: `${selectedCombo.id}-all`,
                  })
                }
                className="shrink-0 rounded-full bg-teal-700 p-2 text-white hover:bg-teal-800"
                aria-label="Play examples"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            {selectedCombo.examples.length > 0 && (
              <div dir="ltr" className="flex flex-wrap gap-1.5">
                {selectedCombo.examples.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => speech.speak(word, { id: `ex-${word}` })}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-teal-400 active:scale-95"
                  >
                    <Volume2 className="h-3 w-3 text-teal-600" />
                    {word}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Speak & Check Studio (shows mic button only if browser supports SpeechRecognition) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
            🎙️ {t("speakAndCheck")}
          </span>
          {speakTargets.length > 1 && (
            <button
              type="button"
              onClick={() => {
                recognition.clearTranscript();
                setPracticePhraseIdx((i) => (i + 1) % speakTargets.length);
              }}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              {t("nextQuestion")}
            </button>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p dir="ltr" className="text-sm font-bold text-slate-900">
              {expectedSpeech}
            </p>
            <button
              type="button"
              onClick={() => speech.speak(expectedSpeech, { id: "speak-drill" })}
              className="shrink-0 rounded-full bg-teal-700 p-2 text-white hover:bg-teal-800"
              aria-label="Hear target phrase"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          {currentPhrase && (
            <p className="text-xs text-slate-500">{pickText(currentPhrase.translation)}</p>
          )}
        </div>

        {recognition.supported && (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                if (recognition.isListening) {
                  recognition.stopListening();
                } else {
                  recognition.startListening();
                }
              }}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white transition active:scale-[0.98] ${
                recognition.isListening
                  ? "bg-rose-600 animate-pulse"
                  : "bg-teal-700 hover:bg-teal-800"
              }`}
            >
              {recognition.isListening ? (
                <>
                  <MicOff className="h-4 w-4" />
                  {t("listening")}
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  {t("speakAndCheck")}
                </>
              )}
            </button>

            {recognition.transcript && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{t("youSaid")}</span>
                  {score !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      <Sparkles className="h-3 w-3" />
                      {t("matchScore")}: {score}%
                    </span>
                  )}
                </div>
                <p dir="ltr" className="text-sm font-bold text-slate-900">
                  {recognition.transcript}
                </p>
              </div>
            )}

            {recognition.error && (
              <p className="text-xs text-rose-600">Mic error: {recognition.error}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
