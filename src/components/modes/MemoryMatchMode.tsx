"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RotateCcw, Sparkles, Timer } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";
import { useSpeech } from "@/lib/speech-context";
import { soundEffects } from "@/lib/sound-effects";
import type { PronunciationItem, SentenceItem } from "@/types/course";

interface MemoryMatchModeProps {
  items: SentenceItem[];
  pronunciations: PronunciationItem[];
}

interface TileCard {
  uid: string;
  pairId: string;
  label: string;
  side: "left" | "right";
  speakText?: string;
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function MemoryMatchMode({ items, pronunciations }: MemoryMatchModeProps) {
  const { t, pickText } = useI18n();
  const { state, recordGameWin } = useProgress();
  const speech = useSpeech();

  const [variant, setVariant] = useState<"phrases" | "phonetics">("phrases");
  const [roundKey, setRoundKey] = useState(0);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [wrongPairUids, setWrongPairUids] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [won, setWon] = useState(false);

  const tiles = useMemo(() => {
    const list: TileCard[] = [];
    if (variant === "phonetics" && pronunciations.length >= 4) {
      const picked = shuffleArr(pronunciations).slice(0, 6);
      for (const p of picked) {
        list.push({
          uid: `${p.id}-l`,
          pairId: p.id,
          label: p.combo,
          side: "left",
          speakText: p.examples[0] ?? p.combo,
        });
        list.push({
          uid: `${p.id}-r`,
          pairId: p.id,
          label: p.phonetic,
          side: "right",
        });
      }
    } else {
      const usable = items.filter(
        (it) =>
          !it.sequenceItems &&
          it.it.length >= 3 &&
          it.it.length <= 42 &&
          (it.translation.en || it.translation.ar)
      );
      const picked = shuffleArr(usable).slice(0, 6);
      for (const it of picked) {
        const shortIt = it.dialoguePair ? it.dialoguePair.prompt : it.it;
        const shortTrans = pickText(
          it.dialoguePair ? it.dialoguePair.promptTranslation : it.translation
        );
        list.push({
          uid: `${it.id}-l`,
          pairId: it.id,
          label: shortIt,
          side: "left",
          speakText: shortIt,
        });
        list.push({
          uid: `${it.id}-r`,
          pairId: it.id,
          label: shortTrans,
          side: "right",
        });
      }
    }
    return shuffleArr(list);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, roundKey, items, pronunciations]);

  const totalPairs = tiles.length / 2;

  useEffect(() => {
    setSelectedUid(null);
    setMatchedPairIds([]);
    setWrongPairUids([]);
    setMoves(0);
    setSeconds(0);
    setWon(false);
  }, [variant, roundKey]);

  useEffect(() => {
    if (won || totalPairs === 0) return;
    const id = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [won, totalPairs]);

  const handleTileTap = (tile: TileCard) => {
    if (won || matchedPairIds.includes(tile.pairId) || wrongPairUids.length > 0) return;
    if (selectedUid === tile.uid) {
      setSelectedUid(null);
      return;
    }

    if (!selectedUid) {
      soundEffects.snap(state.soundMuted);
      setSelectedUid(tile.uid);
      if (tile.speakText) {
        speech.speak(tile.speakText);
      }
      return;
    }

    const first = tiles.find((x) => x.uid === selectedUid);
    if (!first) return;
    setMoves((m) => m + 1);

    if (first.pairId === tile.pairId && first.side !== tile.side) {
      soundEffects.correct(state.soundMuted);
      const nextMatched = [...matchedPairIds, tile.pairId];
      setMatchedPairIds(nextMatched);
      setSelectedUid(null);
      const speakTarget = tile.speakText ?? first.speakText;
      if (speakTarget) speech.speak(speakTarget);

      if (nextMatched.length >= totalPairs) {
        setWon(true);
        soundEffects.fanfare(state.soundMuted);
        recordGameWin(25);
      }
    } else {
      soundEffects.wrong(state.soundMuted);
      setWrongPairUids([first.uid, tile.uid]);
      setSelectedUid(null);
      window.setTimeout(() => {
        setWrongPairUids([]);
      }, 550);
    }
  };

  return (
    <div className="space-y-4">
      {/* Variant Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setVariant("phrases")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            variant === "phrases" ? "bg-white text-teal-800 shadow-xs" : "text-slate-600"
          }`}
        >
          IT ↔ EN/AR
        </button>
        <button
          type="button"
          onClick={() => setVariant("phonetics")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            variant === "phonetics" ? "bg-white text-teal-800 shadow-xs" : "text-slate-600"
          }`}
        >
          Sce ↔ /shé/
        </button>
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 border border-slate-200">
        <span className="inline-flex items-center gap-1 text-teal-700">
          <Timer className="h-3.5 w-3.5" />
          {seconds}s
        </span>
        <span>
          {t("moves")}: {moves}
        </span>
        <span>
          {t("pairsLeft")}: {Math.max(0, totalPairs - matchedPairIds.length)}
        </span>
      </div>

      {won ? (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xs space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Sparkles className="h-7 w-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">{t("quizComplete")}</h3>
            <p className="mt-1 text-sm text-slate-600">
              {seconds}s · {moves} {t("moves")} · +25 {t("xp")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoundKey((k) => k + 1)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            <RotateCcw className="h-4 w-4" />
            {t("playAgain")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {tiles.map((tile) => {
            const isMatched = matchedPairIds.includes(tile.pairId);
            const isSelected = selectedUid === tile.uid;
            const isWrong = wrongPairUids.includes(tile.uid);

            return (
              <button
                key={tile.uid}
                type="button"
                disabled={isMatched}
                onClick={() => handleTileTap(tile)}
                dir={tile.side === "left" ? "ltr" : undefined}
                className={`min-h-[72px] rounded-2xl border p-2.5 text-xs font-bold leading-snug transition active:scale-95 ${
                  isMatched
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 opacity-50"
                    : isWrong
                    ? "border-rose-500 bg-rose-50 text-rose-800"
                    : isSelected
                    ? "border-teal-600 bg-teal-600 text-white shadow-sm"
                    : tile.side === "left"
                    ? "border-slate-200 bg-white text-slate-900 hover:border-teal-300"
                    : "border-amber-200/80 bg-amber-50/50 text-slate-800 hover:border-amber-400"
                }`}
              >
                {tile.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
