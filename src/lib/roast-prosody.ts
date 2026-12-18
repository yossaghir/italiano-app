import type { SpeechSequenceStep } from "@/hooks/useItalianSpeech";
import type { GradeStatus } from "@/lib/come-si-dice-service";

const ITALIAN_OPENERS = [
  "mamma mia",
  "madonna mia",
  "disastro totale",
  "bravissima",
  "bravissimo",
  "perfetto",
  "miracolo",
  "incredibile",
  "eccellente",
  "basta",
  "allora",
];

function isPureItalianOpener(clause: string): boolean {
  const clean = clause
    .toLowerCase()
    .replace(/[!?.…,"']/g, "")
    .trim();
  return ITALIAN_OPENERS.includes(clean);
}

/**
 * Splits a roast string into natural sentence/clause chunks and assigns
 * dynamic pitch, speed, and language based on emotional tone & content.
 */
export function buildCoachSpeechSteps(
  roastText: string,
  status: GradeStatus
): SpeechSequenceStep[] {
  // Split at sentence boundaries (!, ?, .) and dramatic dashes (—) while keeping punctuation
  const rawChunks = roastText
    .replace(/\s*—\s*/g, "— ")
    .split(/(?<=[!?….]|—)\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const chunks = rawChunks.length > 0 ? rawChunks : [roastText];

  return chunks.map((chunk, idx) => {
    const lower = chunk.toLowerCase();
    const isItalian = isPureItalianOpener(chunk);

    // 1. Standalone Italian exclamation ("Mamma mia!", "Disastro totale!", "Miracolo!")
    if (isItalian) {
      const excitedPitch = status === "PERFETTO!" ? 1.2 : 1.18;
      return {
        id: `coach-clause-${idx}`,
        text: chunk,
        lang: "it-IT",
        rate: 1.04,
        pitch: excitedPitch,
        pauseAfterMs: 40,
      };
    }

    // 2. Sarcastic / rhetorical questions ("Seriously?", "Did your brain go on vacation?")
    if (chunk.endsWith("?") || chunk.endsWith("?!")) {
      const sharp = lower.includes("seriously") || lower.includes("what was that");
      return {
        id: `coach-clause-${idx}`,
        text: chunk,
        lang: "en-US",
        rate: sharp ? 1.03 : 0.96,
        pitch: sharp ? 1.2 : 1.13,
        pauseAfterMs: 30,
      };
    }

    // 3. Deadpan / disappointed / dry twist lines
    if (
      lower.includes("cold") ||
      lower.includes("password") ||
      lower.includes("vacation") ||
      lower.includes("chaos") ||
      lower.includes("complained") ||
      lower.includes("don't let it") ||
      lower.includes("while it lasts") ||
      lower.includes("cried") ||
      lower.includes("ketchup") ||
      lower.includes("2007")
    ) {
      return {
        id: `coach-clause-${idx}`,
        text: chunk,
        lang: "en-US",
        rate: 0.93,
        pitch: 0.92,
        pauseAfterMs: 25,
      };
    }

    // 4. High-energy exclamations
    if (chunk.endsWith("!")) {
      return {
        id: `coach-clause-${idx}`,
        text: chunk,
        lang: "en-US",
        rate: status === "PERFETTO!" ? 1.05 : 1.06,
        pitch: status === "PERFETTO!" ? 1.16 : 1.14,
        pauseAfterMs: 20,
      };
    }

    // 5. Crisp, warm instructional correction
    return {
      id: `coach-clause-${idx}`,
      text: chunk,
      lang: "en-US",
      rate: 0.99,
      pitch: 1.04,
      pauseAfterMs: 0,
    };
  });
}
