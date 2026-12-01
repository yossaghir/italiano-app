"use client";

import React from "react";
import type { FormattedRun } from "@/types/course";
import { cleanTextForSpeech } from "@/hooks/useItalianSpeech";

interface HighlightedSentenceProps {
  text: string;
  runs?: FormattedRun[];
  isActive: boolean;
  activeWordIndex: number;
  className?: string;
}

export function HighlightedSentence({
  text,
  runs,
  isActive,
  activeWordIndex,
  className = "",
}: HighlightedSentenceProps) {
  if (isActive) {
    const clean = cleanTextForSpeech(text);
    const words = clean.split(/\s+/).filter(Boolean);
    return (
      <span dir="ltr" className={`inline-block text-left ${className}`}>
        {words.map((word, idx) => (
          <React.Fragment key={`${word}-${idx}`}>
            <span
              className={`rounded px-0.5 transition-colors duration-150 ${
                idx === activeWordIndex
                  ? "bg-emerald-500 text-white font-semibold shadow-xs"
                  : idx < activeWordIndex
                  ? "text-emerald-800"
                  : "text-slate-800"
              }`}
            >
              {word}
            </span>
            {idx < words.length - 1 ? " " : ""}
          </React.Fragment>
        ))}
      </span>
    );
  }

  if (runs && runs.length > 0) {
    const nonEmpty = runs.filter((r) => r.text.trim().length > 0);
    const allMarked = nonEmpty.length > 0 && nonEmpty.every((r) => r.isTarget);
    if (!allMarked) {
      return (
        <span dir="ltr" className={`inline-block text-left ${className}`}>
          {runs.map((run, idx) => {
            const hasSpecial = run.isTarget;
            const colorStyle =
              run.color && !run.color.startsWith("theme:")
                ? { color: run.color === "#FF0000" ? "#be123c" : run.color }
                : undefined;

            return (
              <span
                key={idx}
                style={colorStyle}
                className={
                  hasSpecial
                    ? `${run.bold ? "font-bold" : "font-semibold"} ${
                        run.underline ? "underline decoration-2 underline-offset-2" : ""
                      } ${
                        run.highlight
                          ? "bg-amber-200/80 text-slate-900 rounded px-1"
                          : "bg-teal-50 text-teal-800 rounded px-0.5"
                      }`
                    : ""
                }
              >
                {run.text}
              </span>
            );
          })}
        </span>
      );
    }
  }

  return (
    <span dir="ltr" className={`inline-block text-left ${className}`}>
      {text}
    </span>
  );
}
