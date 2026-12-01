import fs from "fs";
import path from "path";
import JSZip from "jszip";
import { XMLParser } from "fast-xml-parser";
import type {
  BilingualText,
  ClientIntent,
  CourseIndex,
  DialoguePair,
  FormattedRun,
  GrammarBreakdown,
  LessonData,
  LessonSummary,
  PronunciationItem,
  QuizQuestion,
  SentenceCategory,
  SentenceItem,
  SequenceItem,
  SlideData,
  SlideKind,
  TrueFalseExercise,
  VocabEntry,
} from "../src/types/course";

const ROOT = process.cwd();
const COURSES_DIR = path.join(ROOT, "content", "courses");
const DICTIONARY_PATH = path.join(ROOT, "content", "dictionary.json");
const MISSING_PATH = path.join(ROOT, "content", "missing-translations.json");
const GENERATED_DIR = path.join(ROOT, "src", "data", "generated");
const GENERATED_LESSONS_DIR = path.join(GENERATED_DIR, "lessons");
const PUBLIC_COURSES_DIR = path.join(ROOT, "public", "courses");

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  preserveOrder: true,
  trimValues: false,
});

interface RawLine {
  text: string;
  runs: FormattedRun[];
  indentLevel: number;
  isBullet: boolean;
}

interface ExtraSlidePatch {
  slideNumber: number;
  title?: string;
  items?: Array<{
    it: string;
    en?: string;
    ar?: string;
    category?: SentenceCategory;
    isClientRelevant?: boolean;
    clientIntent?: ClientIntent;
    dialoguePair?: DialoguePair;
  }>;
  trueFalseExercises?: Array<{
    statement: string;
    answer: boolean;
    en?: string;
    ar?: string;
  }>;
}

interface ExtraLessonFile {
  subtitle?: BilingualText;
  slides?: ExtraSlidePatch[];
}

type DictionaryMap = Record<string, BilingualText>;

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/\.pptx$/i, "")
    .replace(/&/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractLessonNumber(filename: string): number {
  const match = filename.match(/(\d+)/);
  return match ? parseInt(match[1], 10) : 9999;
}

function buildLessonTitle(filename: string, orderIndex: number): string {
  const base = filename.replace(/\.pptx$/i, "").trim();
  // Clean common suffix like "G9" for display while keeping it recognizable
  const cleaned = base.replace(/\s+G\d+$/i, "").trim();
  return cleaned || `Lesson ${orderIndex}`;
}

function normalizeKey(text: string): string {
  return text
    .replace(/[\uE000-\uF8FF]/g, "")
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/^\s*[-–•]\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function stripTrailingPunct(text: string): string {
  return text.replace(/[,.;:!?…]+$/g, "").trim();
}

function makeNormalizedDict(rawDict: DictionaryMap): Map<string, BilingualText> {
  const map = new Map<string, BilingualText>();
  for (const [k, v] of Object.entries(rawDict)) {
    const norm = normalizeKey(k);
    if (norm) {
      map.set(norm, v);
      const stripped = stripTrailingPunct(norm);
      if (stripped && !map.has(stripped)) {
        map.set(stripped, v);
      }
    }
  }
  return map;
}

function lookupTranslation(
  phrase: string,
  normDict: Map<string, BilingualText>,
  inlineNotesMap: Map<string, BilingualText>,
  missingTracker: Map<string, BilingualText>
): BilingualText {
  const norm = normalizeKey(phrase);
  const stripped = stripTrailingPunct(norm);

  const fromNotes = inlineNotesMap.get(norm) ?? inlineNotesMap.get(stripped);
  if (fromNotes && (fromNotes.en || fromNotes.ar)) {
    return fromNotes;
  }

  const found = normDict.get(norm) ?? normDict.get(stripped);
  if (found && (found.en || found.ar)) {
    return found;
  }

  // Record original cleaned phrase in missing-translations.json
  const displayKey = phrase.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  if (displayKey && !missingTracker.has(norm)) {
    missingTracker.set(norm, { en: "", ar: "" });
    // Store display key mapped cleanly via separate key if needed; we'll return {en:"",ar:""}
  }
  return { en: "", ar: "" };
}

function parseAttributes(node: Record<string, unknown>): Record<string, string> {
  const attrs = node[":@"] as Record<string, unknown> | undefined;
  if (!attrs) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(attrs)) {
    out[k.replace(/^@_/, "")] = String(v);
  }
  return out;
}

function findChild(children: unknown[], tagName: string): Record<string, unknown> | undefined {
  if (!Array.isArray(children)) return undefined;
  for (const item of children) {
    if (item && typeof item === "object" && tagName in item) {
      return item as Record<string, unknown>;
    }
  }
  return undefined;
}

function extractColorFromContainer(containerChildren: unknown[]): string | undefined {
  if (!Array.isArray(containerChildren)) return undefined;
  for (const child of containerChildren) {
    if (!child || typeof child !== "object") continue;
    const obj = child as Record<string, unknown>;
    if ("a:srgbClr" in obj) {
      const attrs = parseAttributes(obj);
      const val = attrs.val?.toUpperCase();
      if (val && val !== "000000" && val !== "FFFFFF" && val !== "0D0D0D") {
        return `#${val}`;
      }
    }
    if ("a:schemeClr" in obj) {
      const attrs = parseAttributes(obj);
      const val = attrs.val;
      if (val && val !== "tx1" && val !== "bg1" && val !== "dk1" && val !== "lt1") {
        return `theme:${val}`;
      }
    }
  }
  return undefined;
}

function parseRunFormatting(rPrChildren: unknown[], rPrAttrs: Record<string, string>): Omit<FormattedRun, "text"> {
  const bold = rPrAttrs.b === "1" || rPrAttrs.b === "true";
  const underline = Boolean(rPrAttrs.u && rPrAttrs.u !== "none");

  const solidFill = findChild(rPrChildren, "a:solidFill");
  const color = solidFill ? extractColorFromContainer(solidFill["a:solidFill"] as unknown[]) : undefined;

  const highlightNode = findChild(rPrChildren, "a:highlight");
  const highlight = highlightNode
    ? extractColorFromContainer(highlightNode["a:highlight"] as unknown[]) ?? "#FFFF00"
    : undefined;

  const isTarget = Boolean(bold || underline || color || highlight);

  return {
    ...(bold ? { bold: true } : {}),
    ...(underline ? { underline: true } : {}),
    ...(color ? { color } : {}),
    ...(highlight ? { highlight } : {}),
    ...(isTarget ? { isTarget: true } : {}),
  };
}

function extractTextFromChildren(nodes: unknown[]): string {
  if (!Array.isArray(nodes)) return "";
  let s = "";
  for (const n of nodes) {
    if (!n || typeof n !== "object") continue;
    const obj = n as Record<string, unknown>;
    if ("#text" in obj) {
      s += String(obj["#text"]);
    } else if ("a:br" in obj) {
      s += "\n";
    } else {
      for (const k of Object.keys(obj)) {
        if (k === ":@") continue;
        if (Array.isArray(obj[k])) {
          s += extractTextFromChildren(obj[k] as unknown[]);
        }
      }
    }
  }
  return s;
}

function parseParagraphNode(pChildren: unknown[]): RawLine[] {
  const pPrNode = findChild(pChildren, "a:pPr");
  const pPrAttrs = pPrNode ? parseAttributes(pPrNode) : {};
  const indentLevel = pPrAttrs.lvl ? parseInt(pPrAttrs.lvl, 10) : 0;
  const pPrChildren = pPrNode ? (pPrNode["a:pPr"] as unknown[]) : [];
  const isBullet = Boolean(
    findChild(pPrChildren, "a:buChar") || findChild(pPrChildren, "a:buAutoNum") || indentLevel > 0
  );

  // Split runs across <a:br> elements inside a single <a:p>
  const lines: RawLine[] = [];
  let currentRuns: FormattedRun[] = [];

  const flushLine = () => {
    const rawText = currentRuns.map((r) => r.text).join("");
    const cleaned = rawText
      .replace(/\u00a0/g, " ")
      .replace(/[\uE000-\uF8FF]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length > 0) {
      const runs = mergeAdjacentRuns(
        currentRuns.map((r) => ({
          ...r,
          text: r.text.replace(/\u00a0/g, " ").replace(/[\uE000-\uF8FF]/g, ""),
        }))
      );
      lines.push({
        text: cleaned,
        runs,
        indentLevel,
        isBullet,
      });
    }
    currentRuns = [];
  };

  for (const child of pChildren) {
    if (!child || typeof child !== "object") continue;
    const obj = child as Record<string, unknown>;
    if ("a:br" in obj) {
      flushLine();
    } else if ("a:r" in obj) {
      const rChildren = obj["a:r"] as unknown[];
      const rPrNode = findChild(rChildren, "a:rPr");
      const rPrAttrs = rPrNode ? parseAttributes(rPrNode) : {};
      const rPrChildren = rPrNode ? (rPrNode["a:rPr"] as unknown[]) : [];
      const fmt = parseRunFormatting(rPrChildren, rPrAttrs);

      const tNode = findChild(rChildren, "a:t");
      const text = tNode ? extractTextFromChildren(tNode["a:t"] as unknown[]) : "";
      if (text.length > 0) {
        currentRuns.push({
          text: text.replace(/\u00a0/g, " "),
          ...fmt,
        });
      }
    } else if ("a:fld" in obj) {
      // Field text (e.g. slide number/date) — ignore slide numbers if numeric
      const fldChildren = obj["a:fld"] as unknown[];
      const tNode = findChild(fldChildren, "a:t");
      const text = tNode ? extractTextFromChildren(tNode["a:t"] as unknown[]) : "";
      if (text && !/^\d+$/.test(text.trim())) {
        currentRuns.push({ text: text.replace(/\u00a0/g, " ") });
      }
    }
  }
  flushLine();
  return lines;
}

function mergeAdjacentRuns(runs: FormattedRun[]): FormattedRun[] {
  const merged: FormattedRun[] = [];
  for (const run of runs) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Boolean(prev.bold) === Boolean(run.bold) &&
      Boolean(prev.underline) === Boolean(run.underline) &&
      prev.color === run.color &&
      Boolean(prev.highlight) === Boolean(run.highlight)
    ) {
      prev.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}

function extractParagraphsFromSlideTree(nodes: unknown[], shapeRole: "any" | "title" = "any"): RawLine[] {
  const out: RawLine[] = [];
  if (!Array.isArray(nodes)) return out;

  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    const obj = node as Record<string, unknown>;

    if ("p:sp" in obj) {
      const spChildren = obj["p:sp"] as unknown[];
      const nvSpPr = findChild(spChildren, "p:nvSpPr");
      let isTitleShape = false;
      if (nvSpPr) {
        const nvPr = findChild(nvSpPr["p:nvSpPr"] as unknown[], "p:nvPr");
        if (nvPr) {
          const ph = findChild(nvPr["p:nvPr"] as unknown[], "p:ph");
          if (ph) {
            const phAttrs = parseAttributes(ph);
            if (phAttrs.type === "title" || phAttrs.type === "ctrTitle" || phAttrs.idx === "0") {
              isTitleShape = true;
            }
          }
        }
      }
      if (shapeRole === "title" && !isTitleShape) continue;

      const txBody = findChild(spChildren, "p:txBody");
      if (txBody) {
        for (const pChild of txBody["p:txBody"] as unknown[]) {
          if (pChild && typeof pChild === "object" && "a:p" in pChild) {
            out.push(...parseParagraphNode((pChild as Record<string, unknown>)["a:p"] as unknown[]));
          }
        }
      }
      continue;
    }

    if ("a:p" in obj && shapeRole === "any") {
      out.push(...parseParagraphNode(obj["a:p"] as unknown[]));
      continue;
    }

    for (const key of Object.keys(obj)) {
      if (key === ":@") continue;
      if (Array.isArray(obj[key])) {
        out.push(...extractParagraphsFromSlideTree(obj[key] as unknown[], shapeRole));
      }
    }
  }
  return out;
}

function extractGrammarTargets(text: string, runs: FormattedRun[]): string[] {
  // If the entire line is uniformly formatted (e.g. every non-space run has identical target formatting),
  // it's usually a header/emphasis line rather than an inline grammar target.
  const nonEmptyRuns = runs.filter((r) => r.text.trim().length > 0);
  const allFormatted = nonEmptyRuns.length > 0 && nonEmptyRuns.every((r) => r.isTarget);
  if (allFormatted) {
    return [];
  }

  // Group consecutive runs that have isTarget === true
  const targets: string[] = [];
  let cursor = 0;
  let currentSpanStart: number | null = null;
  let currentSpanEnd: number | null = null;

  const fullFromRuns = runs.map((r) => r.text).join("");
  const leadingTrim = fullFromRuns.length - fullFromRuns.trimStart().length;

  const commitSpan = () => {
    if (currentSpanStart === null || currentSpanEnd === null) return;
    let start = currentSpanStart;
    let end = currentSpanEnd;

    // Trim leading/trailing whitespace inside the formatted span before mid-word expansion
    while (start < end && /\s/.test(fullFromRuns[start])) {
      start++;
    }
    while (end > start && /\s/.test(fullFromRuns[end - 1])) {
      end--;
    }

    // Expand mid-word spans to full word boundaries (e.g. "non esit" + "are" or "Scus" + "are")
    while (start > 0 && /[A-Za-zÀ-ÖØ-öø-ÿ'’]/.test(fullFromRuns[start - 1])) {
      start--;
    }
    while (end < fullFromRuns.length && /[A-Za-zÀ-ÖØ-öø-ÿ'’]/.test(fullFromRuns[end])) {
      end++;
    }

    const snippet = fullFromRuns
      .slice(start, end)
      .replace(/[’‘]/g, "'")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^[,.;:!?()]+|[,.;:!?()]+$/g, "");

    if (snippet && snippet.length >= 2 && snippet.length < text.length * 0.85) {
      if (!targets.includes(snippet)) {
        targets.push(snippet);
      }
    }
    currentSpanStart = null;
    currentSpanEnd = null;
  };

  for (const run of runs) {
    const start = cursor;
    const end = cursor + run.text.length;
    cursor = end;

    if (run.isTarget && run.text.trim().length > 0) {
      if (currentSpanStart === null) {
        currentSpanStart = start;
      }
      currentSpanEnd = end;
    } else if (run.isTarget && currentSpanStart !== null && run.text.trim().length === 0) {
      currentSpanEnd = end;
    } else {
      commitSpan();
    }
  }
  commitSpan();
  void leadingTrim;

  return targets;
}

function extractGrammarBreakdowns(text: string): GrammarBreakdown[] {
  const breakdowns: GrammarBreakdown[] = [];
  // Match patterns like "Nella ( in+la )", "Nel (in+il)", "ai ( a+i )"
  const regex = /\b([A-Za-zÀ-ÖØ-öø-ÿ']+)\s*\(\s*([a-z]+\s*\+\s*[a-z]+)\s*\)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const token = match[1];
    const parts = match[2].replace(/\s+/g, "").replace("+", " + ");
    breakdowns.push({ token, explanation: parts });
  }
  return breakdowns;
}

const CLIENT_KEYWORDS: Array<{ keyword: RegExp; intent: ClientIntent }> = [
  { keyword: /\b(riunione|riunion[ei]|settimanale|quotidiana|mensile|annuale|appuntamento)\b/i, intent: "meetings" },
  { keyword: /\b(cliente|clienti|capo|collega|ufficio|lavoro|lavorare|proposta|obiettivo|collaboratore|documentazione)\b/i, intent: "meetings" },
  { keyword: /\b(disponibile|vacanza|ritardo|dopo\s+domani|prossimamente|in\s+questo\s+caso|in\s+ogni\s+caso|urgente|urgenti)\b/i, intent: "availability" },
  { keyword: /\b(ripetere|ascoltiamo|ascoltare|chiaro|chiarimenti|microfono|senti|sentite|connessione|vuol\s+dire|come\s+si\s+dice|come\s+si\s+scrive|esitare|esito|chiedere|domanda|richiesta)\b/i, intent: "clarification" },
  { keyword: /\b(buongiorno|buonasera|buon\s+pomeriggio|buona\s+giornata|buona\s+serata|salve|piacere|come\s+sta|come\s+stai|come\s+si\s+chiama)\b/i, intent: "greetings" },
  { keyword: /\b(grazie|prego|scusa|scusi|scusate|disturbo|interruzione|di\s+niente|di\s+nulla|non\s+c'è\s+problema|non\s+è\s+un\s+problema|certo)\b/i, intent: "polite" },
];

function classifyClientRelevance(text: string): { isClientRelevant: boolean; clientIntent?: ClientIntent } {
  const norm = text.replace(/[’‘]/g, "'");
  for (const rule of CLIENT_KEYWORDS) {
    if (rule.keyword.test(norm)) {
      return { isClientRelevant: true, clientIntent: rule.intent };
    }
  }
  return { isClientRelevant: false };
}

function parseNotesInlineTranslations(notesText: string): {
  cleanedNotes: string;
  inlineMap: Map<string, BilingualText>;
} {
  const inlineMap = new Map<string, BilingualText>();
  const keptLines: string[] = [];

  for (const rawLine of notesText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    // Pattern: "Italian phrase [EN: ...] [AR: ...]" or "[IT: ...] [EN: ...] [AR: ...]"
    const enMatch = line.match(/\[EN:\s*([^\]]+)\]/i);
    const arMatch = line.match(/\[AR:\s*([^\]]+)\]/i);
    if (enMatch || arMatch) {
      const itMatch = line.match(/\[IT:\s*([^\]]+)\]/i);
      const itPhrase = itMatch
        ? itMatch[1].trim()
        : line
            .replace(/\[EN:[^\]]+\]/gi, "")
            .replace(/\[AR:[^\]]+\]/gi, "")
            .trim();
      if (itPhrase) {
        const entry: BilingualText = {
          en: enMatch ? enMatch[1].trim() : "",
          ar: arMatch ? arMatch[1].trim() : "",
        };
        inlineMap.set(normalizeKey(itPhrase), entry);
        inlineMap.set(stripTrailingPunct(normalizeKey(itPhrase)), entry);
      }
    } else {
      keptLines.push(line);
    }
  }

  return { cleanedNotes: keptLines.join("\n"), inlineMap };
}

function detectSlideKind(title: string, lines: RawLine[], imageCount: number): SlideKind {
  const fullText = lines.map((l) => l.text).join(" ").toLowerCase();
  const titleLower = title.toLowerCase();

  if (lines.length === 0 && imageCount > 0) return "image_only";
  if (fullText.includes("corso di lingua italiana") && lines.length <= 3) return "cover";
  if (titleLower.includes("pronuncia") || /sca\s*\/ska\//i.test(fullText)) return "pronunciation";
  if (titleLower.includes("alfabeto") || /a=\s*albero/i.test(fullText)) return "alphabet";
  if (titleLower.includes("numeri") || /0\s*=?\s*zero/i.test(fullText)) return "numbers";
  if (fullText.includes("cosa vuol dire") && fullText.includes("come si dice")) return "questions";
  return "content";
}

function parsePronunciationLines(
  lines: RawLine[],
  lessonId: string,
  allLessonWords: string[]
): PronunciationItem[] {
  const items: PronunciationItem[] = [];
  const defaultExamples: Record<string, string[]> = {
    sca: ["Scarso", "Scusa", "Scala", "Scatola"],
    sco: ["Sconto", "Scorsa", "Scolare", "Scopo"],
    sce: ["Scendere", "Pesce", "Scelta"],
    sci: ["Uscire", "Pesci", "Scienza"],
    au: ["Auto", "Pausa", "Autobus", "Aumentare"],
    ua: ["Quattro", "Quando", "Qualcuno", "Acqua"],
    ue: ["Questo", "Due", "Cinque", "Quest'anno"],
    ui: ["Qui", "Quindi", "Lui", "Guida"],
    "c (tch)": ["Ciao", "Cioccolato", "Cina", "Cena"],
    "c (k)": ["Casa", "Corso", "Cucina", "Chiaro", "Cane"],
    "g (dj)": ["Gelato", "Giro", "Giallo", "Giorno", "Giusto"],
    "g (gh)": ["Gatto", "Gomma", "Gonna", "Ghiaccio", "Gusto"],
  };

  for (const line of lines) {
    // Match `Sca /ska/`, `Sce  /shé/`
    const slashMatch = line.text.match(/^([A-Za-zÀ-ÖØ-öø-ÿ]{2,4})\s+\/([^/]+)\/$/);
    if (slashMatch) {
      const combo = slashMatch[1].trim();
      const phonetic = `/${slashMatch[2].trim()}/`;
      const key = combo.toLowerCase();
      const foundInSlides = allLessonWords.filter((w) => w.toLowerCase().includes(key)).slice(0, 4);
      const examples = foundInSlides.length > 0 ? foundInSlides : defaultExamples[key] ?? [];
      items.push({
        id: `${lessonId}-pron-${slugify(combo)}`,
        combo,
        phonetic,
        examples,
        tip: {
          en: `Pronounce "${combo}" as ${phonetic} in Italian words.`,
          ar: `يُنطق المقطع "${combo}" مثل ${phonetic} في الكلمات الإيطالية.`,
        },
        lessonId,
      });
      continue;
    }

    // Match `C (tch)= Ciao, Cioccolato, Cina, Cena`
    const alphaSoundMatch = line.text.match(/^([CG])\s*\(([^)]+)\)\s*=\s*(.+)$/i);
    if (alphaSoundMatch) {
      const combo = `${alphaSoundMatch[1].toUpperCase()} (${alphaSoundMatch[2].trim()})`;
      const phonetic = `/${alphaSoundMatch[2].trim()}/`;
      const examples = alphaSoundMatch[3]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      items.push({
        id: `${lessonId}-pron-${slugify(combo)}`,
        combo,
        phonetic,
        examples,
        tip: {
          en: `Letter ${alphaSoundMatch[1].toUpperCase()} makes the ${phonetic} sound before these vowels.`,
          ar: `الحرف ${alphaSoundMatch[1].toUpperCase()} يُنطق ${phonetic} في هذه الحالات.`,
        },
        lessonId,
      });
    }
  }
  return items;
}

function buildClozeDistractors(target: string, allTargets: string[]): string[] {
  const norm = target.toLowerCase().replace(/[’‘]/g, "'");
  const curatedSets: Array<string[]> = [
    ["c'è", "ci sono", "è", "sono"],
    ["ha perso", "ha vinto", "è perso", "hanno perso"],
    ["o", "oppure", "ma", "e"],
    ["scusa", "scusi", "scusate", "prego"],
    ["non esitare", "non esito", "non esitate", "esitare"],
    ["il", "lo", "la", "l'"],
    ["i", "gli", "le", "lo"],
    ["un", "uno", "una", "un'"],
    ["ti sento", "ti sentiamo", "mi senti", "mi sentite"],
    ["mi senti", "mi sentite", "ti sento", "non ti sento"],
    ["nella", "nel", "nei", "alla"],
    ["settimanale", "quotidiana", "mensile", "annuale"],
    ["disponibile", "urgente", "corretto", "gentile"],
    ["sto migliorando", "sto meglio", "sto bene", "va bene"],
    ["state imparando", "stai imparando", "imparano", "impariamo"],
    ["ma", "però", "oppure", "quindi"],
    ["abbino", "abbini", "abbina", "abbiniamo"],
    ["tuo", "tua", "suo", "loro"],
    ["nostro", "mio", "tuo", "loro"],
  ];

  for (const set of curatedSets) {
    if (set.some((x) => x.toLowerCase() === norm)) {
      const distractors = set.filter((x) => x.toLowerCase() !== norm).slice(0, 3);
      return [target, ...distractors];
    }
  }

  const pool = allTargets.filter(
    (t) => t.toLowerCase() !== norm && t.length >= 2 && t.length <= 24
  );
  const picked: string[] = [];
  for (const candidate of pool) {
    if (!picked.some((p) => p.toLowerCase() === candidate.toLowerCase())) {
      picked.push(candidate);
    }
    if (picked.length === 3) break;
  }

  const fallbacks = ["c'è", "ci sono", "va bene", "grazie"];
  for (const fb of fallbacks) {
    if (picked.length >= 3) break;
    if (fb.toLowerCase() !== norm && !picked.includes(fb)) {
      picked.push(fb);
    }
  }
  return [target, ...picked.slice(0, 3)];
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function parsePptxFile(
  filePath: string,
  lessonId: string,
  order: number,
  normDict: Map<string, BilingualText>,
  missingTracker: Map<string, { display: string }>
): Promise<LessonData> {
  const filename = path.basename(filePath);
  const title = buildLessonTitle(filename, order);
  const zipBuffer = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(zipBuffer);

  // Check companion .extra.json (by filename stem or lessonId)
  const stem = filename.replace(/\.pptx$/i, "");
  const extraCandidates = [
    path.join(COURSES_DIR, `${stem}.extra.json`),
    path.join(COURSES_DIR, `${lessonId}.extra.json`),
  ];
  let extraData: ExtraLessonFile | null = null;
  for (const cand of extraCandidates) {
    if (fs.existsSync(cand)) {
      extraData = JSON.parse(fs.readFileSync(cand, "utf8")) as ExtraLessonFile;
      break;
    }
  }

  // Prepare lesson public image directory
  const lessonImgDir = path.join(PUBLIC_COURSES_DIR, lessonId);
  if (fs.existsSync(lessonImgDir)) {
    fs.rmSync(lessonImgDir, { recursive: true, force: true });
  }

  const slideKeys = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/)![1], 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/)![1], 10);
      return na - nb;
    });

  const slides: SlideData[] = [];
  const allItems: SentenceItem[] = [];
  const allWords: string[] = [];
  const pronunciations: PronunciationItem[] = [];
  let imageCount = 0;

  const trackAndTranslate = (phrase: string, inlineMap: Map<string, BilingualText>): BilingualText => {
    const dummyMap = new Map<string, BilingualText>();
    const res = lookupTranslation(phrase, normDict, inlineMap, dummyMap);
    if (!res.en && !res.ar) {
      const norm = normalizeKey(phrase);
      if (norm && !missingTracker.has(norm)) {
        missingTracker.set(norm, {
          display: phrase.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim(),
        });
      }
    }
    return res;
  };

  for (const slideKey of slideKeys) {
    const slideNumber = parseInt(slideKey.match(/slide(\d+)\.xml/)![1], 10);
    const slideXml = await zip.files[slideKey].async("string");
    const parsedSlide = xmlParser.parse(slideXml);

    // Resolve rels for images and notesSlides
    const relsKey = `ppt/slides/_rels/slide${slideNumber}.xml.rels`;
    const slideImages: string[] = [];
    let notesFileKey: string | null = null;

    if (zip.files[relsKey]) {
      const relsXml = await zip.files[relsKey].async("string");
      const relMatches = [...relsXml.matchAll(/Type="([^"]+)"\s+Target="([^"]+)"/g)];
      for (const m of relMatches) {
        const relType = m[1];
        const target = m[2];
        if (relType.endsWith("/image")) {
          const mediaZipPath = path.posix.normalize(path.posix.join("ppt/slides", target));
          if (zip.files[mediaZipPath]) {
            fs.mkdirSync(lessonImgDir, { recursive: true });
            const baseImg = path.basename(mediaZipPath);
            const outImgName = `slide-${slideNumber}-${baseImg}`;
            const imgData = await zip.files[mediaZipPath].async("nodebuffer");
            fs.writeFileSync(path.join(lessonImgDir, outImgName), imgData);
            slideImages.push(`/courses/${lessonId}/${outImgName}`);
            imageCount++;
          }
        } else if (relType.endsWith("/notesSlide")) {
          const noteZipPath = path.posix.normalize(path.posix.join("ppt/slides", target));
          if (zip.files[noteZipPath]) {
            notesFileKey = noteZipPath;
          }
        }
      }
    }

    // Parse speaker notes if present
    let cleanedNotes: string | undefined;
    let inlineNotesMap = new Map<string, BilingualText>();
    if (notesFileKey && zip.files[notesFileKey]) {
      const notesXml = await zip.files[notesFileKey].async("string");
      const parsedNotes = xmlParser.parse(notesXml);
      const noteLines = extractParagraphsFromSlideTree(parsedNotes, "any");
      const notesRaw = noteLines.map((l) => l.text).join("\n");
      const parsedNotesResult = parseNotesInlineTranslations(notesRaw);
      cleanedNotes = parsedNotesResult.cleanedNotes || undefined;
      inlineNotesMap = parsedNotesResult.inlineMap;
    }

    // Extract slide title & lines
    const titleLines = extractParagraphsFromSlideTree(parsedSlide, "title");
    const allLines = extractParagraphsFromSlideTree(parsedSlide, "any");
    const slideTitle =
      titleLines[0]?.text ??
      (allLines.length > 0 && allLines[0].text.length < 48 ? allLines[0].text : `Slide ${slideNumber}`);

    const kind = detectSlideKind(slideTitle, allLines, slideImages.length);

    // Collect words for pronunciation example matching
    for (const l of allLines) {
      for (const w of l.text.split(/[\s,.;:!?()/=]+/)) {
        if (w.length >= 3) allWords.push(w);
      }
    }

    if (kind === "pronunciation") {
      pronunciations.push(...parsePronunciationLines(allLines, lessonId, allWords));
    } else if (kind === "alphabet") {
      pronunciations.push(...parsePronunciationLines(allLines, lessonId, allWords));
    }

    const slideItems: SentenceItem[] = [];

    // Skip boilerplate cover or generic repeated footer slides from cluttering phrase lists,
    // EXCEPT still keep Questions slide phrases in Lesson 1 so learners learn them!
    const isCover = kind === "cover";
    const isRepeatedQuestions = kind === "questions" && order > 1;
    const isRepeatedPronuncia = kind === "pronunciation" && order > 1;

    if (!isCover && !isRepeatedQuestions && !isRepeatedPronuncia) {
      // Check for sequence slides (days of week, numbers, time line)
      const isDaysSlide = allLines.some((l) => /giorni della settimana/i.test(l.text));
      const isNumbersSlide = kind === "numbers";
      const isVerbTableSlide =
        allLines.some((l) => /^io\s+\w+/i.test(l.text)) &&
        allLines.some((l) => /^noi\s+\w+/i.test(l.text));

      if (isDaysSlide) {
        const days = allLines.filter((l) => !/giorni della settimana/i.test(l.text));
        const seqItems: SequenceItem[] = days.map((d) => ({
          it: d.text,
          translation: trackAndTranslate(d.text, inlineNotesMap),
        }));
        const fullIt = days.map((d) => d.text).join(" · ");
        slideItems.push({
          id: `${lessonId}-s${slideNumber}-seq-days`,
          it: `I giorni della settimana: ${fullIt}`,
          runs: [{ text: `I giorni della settimana: ${fullIt}` }],
          grammarTargets: [],
          grammarBreakdowns: [],
          translation: {
            en: "Days of the week: Monday to Sunday",
            ar: "أيام الأسبوع: من الإثنين إلى الأحد",
          },
          category: "sequence",
          isClientRelevant: true,
          clientIntent: "meetings",
          sequenceItems: seqItems,
          slideNumber,
          lessonId,
        });
      } else if (isNumbersSlide) {
        const numLines = allLines.filter((l) => /^\d+\s*=?\s*\w+/i.test(l.text));
        const seqItems: SequenceItem[] = numLines.map((nl) => {
          const clean = nl.text.replace("=", " = ").replace(/\s+/g, " ").trim();
          const wordOnly = nl.text.replace(/^\d+\s*=?\s*/, "").trim();
          return {
            it: clean,
            translation: trackAndTranslate(wordOnly, inlineNotesMap),
          };
        });
        slideItems.push({
          id: `${lessonId}-s${slideNumber}-seq-numbers`,
          it: "I numeri da 0 a 10",
          runs: [{ text: "I numeri da 0 a 10" }],
          grammarTargets: [],
          grammarBreakdowns: [],
          translation: {
            en: "Numbers from 0 to 10",
            ar: "الأرقام من 0 إلى 10",
          },
          category: "number",
          isClientRelevant: false,
          sequenceItems: seqItems,
          slideNumber,
          lessonId,
        });
      } else if (isVerbTableSlide) {
        const titleLine = allLines[0]?.text ?? "Coniugazione";
        const conjLines = allLines.slice(1);
        const seqItems: SequenceItem[] = conjLines.map((cl) => ({
          it: cl.text,
          translation: trackAndTranslate(cl.text, inlineNotesMap),
        }));
        slideItems.push({
          id: `${lessonId}-s${slideNumber}-seq-verb`,
          it: `${titleLine}: ${conjLines.map((c) => c.text).join(" · ")}`,
          runs: [{ text: `${titleLine}: ${conjLines.map((c) => c.text).join(" · ")}` }],
          grammarTargets: [],
          grammarBreakdowns: [],
          translation: trackAndTranslate(titleLine, inlineNotesMap),
          category: "grammar",
          isClientRelevant: false,
          sequenceItems: seqItems,
          slideNumber,
          lessonId,
        });
      } else {
        // Walk lines and group Q&A / Dialogue pairs and standalone lines
        let i = 0;
        while (i < allLines.length) {
          const cur = allLines[i];
          const text = cur.text;

          // Skip pure title-only header lines if they equal slideTitle and there are many lines
          if (i === 0 && allLines.length > 2 && text === slideTitle && kind === "alphabet") {
            i++;
            continue;
          }

          // Detect Q&A or Dialogue pair: current ends with `?` or `!` or `:` and next line(s) start with `-` / `–`
          const nextStartsDash =
            i + 1 < allLines.length && /^[-–]\s*/.test(allLines[i + 1].text);

          if (nextStartsDash) {
            const promptText = text;
            const replies: Array<{ it: string; translation: BilingualText; rawLine: RawLine }> = [];
            let j = i + 1;
            while (j < allLines.length && /^[-–]\s*/.test(allLines[j].text)) {
              const replyClean = allLines[j].text.replace(/^[-–]\s*/, "").trim();
              replies.push({
                it: replyClean,
                translation: trackAndTranslate(replyClean, inlineNotesMap),
                rawLine: allLines[j],
              });
              j++;
            }

            const promptTrans = trackAndTranslate(promptText, inlineNotesMap);
            const combinedIt = `${promptText} ${replies.map((r) => `— ${r.it}`).join(" ")}`;
            const targets = extractGrammarTargets(promptText, cur.runs);
            const breakdowns = extractGrammarBreakdowns(combinedIt);
            const client = classifyClientRelevance(combinedIt);

            slideItems.push({
              id: `${lessonId}-s${slideNumber}-i${i}`,
              it: combinedIt,
              runs: cur.runs,
              grammarTargets: targets,
              grammarBreakdowns: breakdowns,
              translation: {
                en: promptTrans.en
                  ? `${promptTrans.en} ${replies.map((r) => `— ${r.translation.en || r.it}`).join(" ")}`
                  : "",
                ar: promptTrans.ar
                  ? `${promptTrans.ar} ${replies.map((r) => `— ${r.translation.ar || r.it}`).join(" ")}`
                  : "",
              },
              category: "dialogue",
              isClientRelevant: client.isClientRelevant,
              clientIntent: client.clientIntent,
              dialoguePair: {
                prompt: promptText,
                promptTranslation: promptTrans,
                replies: replies.map((r) => ({ it: r.it, translation: r.translation })),
              },
              slideNumber,
              lessonId,
            });
            i = j;
            continue;
          }

          // Detect `=` vocabulary / definition / SMS shorthand / grammar pattern
          const eqIdx = text.indexOf("=");
          if (eqIdx > 0 && !text.startsWith("=") && !/^[\d]/.test(text)) {
            const term = text.slice(0, eqIdx).trim();
            const def = text.slice(eqIdx + 1).trim();
            const trans = trackAndTranslate(text, inlineNotesMap);
            const targets = extractGrammarTargets(text, cur.runs);
            const breakdowns = extractGrammarBreakdowns(text);
            const client = classifyClientRelevance(text);

            slideItems.push({
              id: `${lessonId}-s${slideNumber}-i${i}`,
              it: text,
              runs: cur.runs,
              grammarTargets: targets,
              grammarBreakdowns: breakdowns,
              translation: trans,
              category: kind === "alphabet" ? "alphabet" : "vocabulary",
              isClientRelevant: client.isClientRelevant,
              clientIntent: client.clientIntent,
              vocabEntry: {
                term,
                definition: def,
                translation: trans,
              },
              slideNumber,
              lessonId,
            });
            i++;
            continue;
          }

          // Detect sequence line like "ieri - Oggi - Domani - Dopo domani"
          if (/ieri\s*-\s*oggi/i.test(text)) {
            const parts = text.split(/\s*-\s*/).map((p) => p.trim()).filter(Boolean);
            const seqItems: SequenceItem[] = parts.map((p) => ({
              it: p,
              translation: trackAndTranslate(p, inlineNotesMap),
            }));
            slideItems.push({
              id: `${lessonId}-s${slideNumber}-i${i}`,
              it: text,
              runs: cur.runs,
              grammarTargets: [],
              grammarBreakdowns: [],
              translation: trackAndTranslate(text, inlineNotesMap),
              category: "sequence",
              isClientRelevant: true,
              clientIntent: "availability",
              sequenceItems: seqItems,
              slideNumber,
              lessonId,
            });
            i++;
            continue;
          }

          // Detect `/` alternatives (e.g., "Grazie mille/ Grazie infinite")
          const hasSlashAlts =
            text.includes("/") &&
            !text.includes("http") &&
            !/^Lui\/\s*Lei/i.test(text) &&
            !/\/[a-z]+\//i.test(text);

          const cleanIt = text.replace(/^[-–]\s*/, "").trim();
          const trans = trackAndTranslate(cleanIt, inlineNotesMap);
          const targets = extractGrammarTargets(cleanIt, cur.runs);
          const breakdowns = extractGrammarBreakdowns(cleanIt);
          const client = classifyClientRelevance(cleanIt);

          const category: SentenceCategory =
            kind === "alphabet"
              ? "alphabet"
              : kind === "pronunciation"
              ? "pronunciation"
              : targets.length > 0 || breakdowns.length > 0 || /articolo determinativo/i.test(cleanIt)
              ? "grammar"
              : "phrase";

          slideItems.push({
            id: `${lessonId}-s${slideNumber}-i${i}`,
            it: cleanIt,
            runs: cur.runs,
            grammarTargets: targets,
            grammarBreakdowns: breakdowns,
            translation: trans,
            category,
            isClientRelevant: client.isClientRelevant,
            clientIntent: client.clientIntent,
            ...(hasSlashAlts
              ? {
                  vocabEntry: {
                    term: cleanIt.split("/")[0].trim(),
                    definition: cleanIt,
                    alternatives: cleanIt.split("/").map((s) => s.trim()).filter(Boolean),
                    translation: trans,
                  },
                }
              : {}),
            slideNumber,
            lessonId,
          });
          i++;
        }
      }
    }

    // Merge .extra.json slide overrides/additions if present
    let trueFalseExercises: TrueFalseExercise[] | undefined;
    const extraPatch = extraData?.slides?.find((s) => s.slideNumber === slideNumber);
    if (extraPatch) {
      if (extraPatch.items) {
        extraPatch.items.forEach((ex, idx) => {
          const trans: BilingualText = {
            en: ex.en ?? trackAndTranslate(ex.it, inlineNotesMap).en,
            ar: ex.ar ?? trackAndTranslate(ex.it, inlineNotesMap).ar,
          };
          const client = classifyClientRelevance(ex.it);
          slideItems.push({
            id: `${lessonId}-s${slideNumber}-extra${idx}`,
            it: ex.it,
            runs: [{ text: ex.it }],
            grammarTargets: [],
            grammarBreakdowns: extractGrammarBreakdowns(ex.it),
            translation: trans,
            category: ex.category ?? (ex.dialoguePair ? "dialogue" : "phrase"),
            isClientRelevant: ex.isClientRelevant ?? client.isClientRelevant,
            clientIntent: ex.clientIntent ?? client.clientIntent,
            dialoguePair: ex.dialoguePair,
            slideNumber,
            lessonId,
          });
        });
      }
      if (extraPatch.trueFalseExercises) {
        trueFalseExercises = extraPatch.trueFalseExercises.map((tf, idx) => ({
          id: `${lessonId}-s${slideNumber}-tf${idx}`,
          statement: tf.statement,
          answer: tf.answer,
          translation: {
            en: tf.en ?? trackAndTranslate(tf.statement, inlineNotesMap).en,
            ar: tf.ar ?? trackAndTranslate(tf.statement, inlineNotesMap).ar,
          },
        }));
      }
    }

    allItems.push(...slideItems);
    slides.push({
      slideNumber,
      title: extraPatch?.title ?? slideTitle,
      kind,
      images: slideImages,
      items: slideItems,
      ...(cleanedNotes ? { notes: cleanedNotes } : {}),
      ...(trueFalseExercises ? { trueFalseExercises } : {}),
    });
  }

  // Generate quizzes for this lesson
  const allTargetsInLesson = allItems.flatMap((it) => it.grammarTargets);
  const quizzes: QuizQuestion[] = [];

  // 1. Cloze questions from grammarTargets
  for (const item of allItems) {
    if (item.grammarTargets.length === 0) continue;
    const target = item.grammarTargets[0];
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    if (!regex.test(item.it)) continue;
    const blankSentence = item.it.replace(regex, "___");
    if (blankSentence === item.it) continue;

    const rawOptions = buildClozeDistractors(target, allTargetsInLesson);
    const options = deterministicShuffle(rawOptions, item.id);
    quizzes.push({
      id: `${item.id}-q-cloze`,
      type: "cloze",
      lessonId,
      promptIt: item.it,
      promptTranslation: item.translation,
      blankSentence,
      options,
      correctAnswer: target,
      explanation:
        item.grammarBreakdowns.length > 0
          ? {
              en: item.grammarBreakdowns.map((b) => `${b.token} = ${b.explanation}`).join(", "),
              ar: item.grammarBreakdowns.map((b) => `${b.token} = ${b.explanation}`).join("، "),
            }
          : undefined,
    });
  }

  // 2. Q&A match questions from dialoguePairs
  const dialogueItems = allItems.filter((it) => it.dialoguePair && it.dialoguePair.replies.length > 0);
  for (const item of dialogueItems) {
    const pair = item.dialoguePair!;
    const correctReply = pair.replies[0].it;
    const otherReplies = dialogueItems
      .filter((d) => d.id !== item.id && d.dialoguePair?.replies[0]?.it !== correctReply)
      .map((d) => d.dialoguePair!.replies[0].it);
    const fallbackReplies = [
      "Sì, tutto è chiaro.",
      "Non c'è problema!",
      "Sto bene, grazie.",
      "Prego!",
    ];
    const distractors: string[] = [];
    for (const r of [...otherReplies, ...fallbackReplies]) {
      if (r !== correctReply && !distractors.includes(r)) {
        distractors.push(r);
      }
      if (distractors.length === 3) break;
    }
    quizzes.push({
      id: `${item.id}-q-qa`,
      type: "qa_match",
      lessonId,
      promptIt: pair.prompt,
      promptTranslation: pair.promptTranslation,
      options: deterministicShuffle([correctReply, ...distractors], `${item.id}-qa`),
      correctAnswer: correctReply,
    });
  }

  // 3. True/False from extra.json if present
  for (const slide of slides) {
    if (!slide.trueFalseExercises) continue;
    for (const tf of slide.trueFalseExercises) {
      quizzes.push({
        id: `${tf.id}-q-tf`,
        type: "true_false",
        lessonId,
        promptIt: tf.statement,
        promptTranslation: tf.translation,
        options: ["Vero", "Falso"],
        correctAnswer: tf.answer ? "Vero" : "Falso",
      });
    }
  }

  // 4. Translation choice fallback if a lesson has few cloze/QA questions
  if (quizzes.length < 4) {
    const phrasePool = allItems.filter((it) => it.translation.en && it.it.length > 4);
    for (const item of phrasePool.slice(0, 6)) {
      if (quizzes.some((q) => q.promptIt === item.it)) continue;
      const distractors = phrasePool
        .filter((p) => p.id !== item.id && p.translation.en !== item.translation.en)
        .slice(0, 3)
        .map((p) => p.translation.en);
      if (distractors.length >= 2) {
        quizzes.push({
          id: `${item.id}-q-choice`,
          type: "choice",
          lessonId,
          promptIt: item.it,
          promptTranslation: item.translation,
          options: deterministicShuffle([item.translation.en, ...distractors], `${item.id}-ch`),
          correctAnswer: item.translation.en,
        });
      }
    }
  }

  const wordSet = new Set(
    allItems.flatMap((it) =>
      it.it
        .toLowerCase()
        .split(/[\s,.;:!?()"/=—–-]+/)
        .filter((w) => w.length > 1)
    )
  );

  // Derive a descriptive bilingual subtitle from top topics in the lesson
  const subtitle = extraData?.subtitle ?? deriveLessonSubtitle(order, allItems);

  return {
    id: lessonId,
    order,
    title,
    subtitle,
    sourceFile: filename,
    slideCount: slides.length,
    wordCount: wordSet.size,
    clientPhraseCount: allItems.filter((i) => i.isClientRelevant).length,
    imageCount,
    slides,
    items: allItems,
    pronunciations,
    quizzes,
  };
}

function deriveLessonSubtitle(order: number, items: SentenceItem[]): BilingualText {
  const text = items.map((i) => i.it.toLowerCase()).join(" ");
  if (order === 1) {
    return {
      en: "Greetings, Alphabet, Numbers & Pronunciation",
      ar: "التحيات والأبجدية والأرقام والنطق",
    };
  }
  if (order === 2) {
    return {
      en: "Polite Requests, Apologies & Everyday Phrases",
      ar: "الطلبات المهذبة والاعتذار والعبارات اليومية",
    };
  }
  if (text.includes("buona giornata") || text.includes("interruzione")) {
    return {
      en: "Office Calls, Interruptions & Preferences",
      ar: "مكالمات المكتب والمقاطعة المهذبة والتفضيلات",
    };
  }
  if (text.includes("articoli determinativi")) {
    return {
      en: "Definite Articles (il, lo, la, l') & Call Audio Checks",
      ar: "أدوات التعريف والتحقق من الصوت في المكالمات",
    };
  }
  if (text.includes("chiarimenti") || text.includes("in ritardo")) {
    return {
      en: "Clarifications, Plural Nouns & Chat Shorthand",
      ar: "الاستيضاح والجمع واختصارات الدردشة",
    };
  }
  if (text.includes("microfono") || text.includes("abbinare")) {
    return {
      en: "Possessives, Impersonal 'si' & Call Mic Checks",
      ar: "ضمائر الملكية والمبني للمجهول وفحص الميكروفون",
    };
  }
  if (text.includes("formale") && text.includes("riunione")) {
    return {
      en: "Formal vs Informal (Lei/Tu) & Weekly Meetings",
      ar: "الصيغة الرسمية وغير الرسمية والاجتماعات الأسبوعية",
    };
  }
  if (text.includes("disponibile") || text.includes("giorni della settimana")) {
    return {
      en: "Availability, Days of Week & Client Meetings",
      ar: "التفرغ وأيام الأسبوع واجتماعات العملاء",
    };
  }
  if (text.includes("scusi il ritardo") || text.includes("comunicazione")) {
    return {
      en: "Polite Apologies, Schedules & Client Communication",
      ar: "الاعتذار المهذب والمواعيد والتواصل مع العملاء",
    };
  }
  return {
    en: "Italian Client & Classroom Essentials",
    ar: "أساسيات الإيطالية للعملاء والصف",
  };
}

async function main() {
  console.log("🇮🇹  Starting deterministic PPTX -> Course JSON generator...");

  if (!fs.existsSync(COURSES_DIR)) {
    fs.mkdirSync(COURSES_DIR, { recursive: true });
  }
  fs.mkdirSync(GENERATED_LESSONS_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_COURSES_DIR, { recursive: true });

  const rawDict: DictionaryMap = fs.existsSync(DICTIONARY_PATH)
    ? (JSON.parse(fs.readFileSync(DICTIONARY_PATH, "utf8")) as DictionaryMap)
    : {};
  const normDict = makeNormalizedDict(rawDict);

  const pptxFiles = fs
    .readdirSync(COURSES_DIR)
    .filter((f) => f.toLowerCase().endsWith(".pptx") && !f.startsWith("~$"))
    .sort((a, b) => {
      const na = extractLessonNumber(a);
      const nb = extractLessonNumber(b);
      if (na !== nb) return na - nb;
      return a.localeCompare(b);
    });

  if (pptxFiles.length === 0) {
    console.log("⚠️  No .pptx files found in content/courses/. Nothing to regenerate.");
    return;
  }

  const missingTracker = new Map<string, { display: string }>();
  const lessons: LessonData[] = [];

  for (let idx = 0; idx < pptxFiles.length; idx++) {
    const file = pptxFiles[idx];
    const order = idx + 1;
    const lessonId = slugify(file);
    console.log(`  📄 Parsing [${order}/${pptxFiles.length}] ${file} -> ${lessonId}`);
    const lesson = await parsePptxFile(
      path.join(COURSES_DIR, file),
      lessonId,
      order,
      normDict,
      missingTracker
    );
    lessons.push(lesson);

    fs.writeFileSync(
      path.join(GENERATED_LESSONS_DIR, `${lessonId}.json`),
      JSON.stringify(lesson, null, 2),
      "utf8"
    );
  }

  // Write missing-translations.json (always refresh so user knows exact gaps)
  const missingObj: Record<string, BilingualText> = {};
  for (const [, val] of [...missingTracker.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    missingObj[val.display] = { en: "", ar: "" };
  }
  fs.writeFileSync(MISSING_PATH, JSON.stringify(missingObj, null, 2), "utf8");

  // Deduplicate pronunciations globally
  const seenCombos = new Set<string>();
  const allPronunciations: PronunciationItem[] = [];
  for (const lesson of lessons) {
    for (const p of lesson.pronunciations) {
      const k = p.combo.toLowerCase();
      if (!seenCombos.has(k)) {
        seenCombos.add(k);
        allPronunciations.push(p);
      }
    }
  }

  // Aggregate client-relevant phrases (deduplicated by normalized Italian text)
  const seenClient = new Set<string>();
  const clientPhrases: SentenceItem[] = [];
  for (const lesson of lessons) {
    for (const item of lesson.items) {
      if (!item.isClientRelevant) continue;
      const k = normalizeKey(item.it);
      if (!seenClient.has(k)) {
        seenClient.add(k);
        clientPhrases.push(item);
      }
    }
  }

  const summaries: LessonSummary[] = lessons.map((l) => {
    const firstThumb = l.slides.find((s) => s.images.length > 0)?.images[0];
    return {
      id: l.id,
      order: l.order,
      title: l.title,
      subtitle: l.subtitle,
      sourceFile: l.sourceFile,
      slideCount: l.slideCount,
      wordCount: l.wordCount,
      clientPhraseCount: l.clientPhraseCount,
      imageCount: l.imageCount,
      quizCount: l.quizzes.length,
      ...(firstThumb ? { thumbnailImage: firstThumb } : {}),
    };
  });

  const courseIndex: CourseIndex = {
    generatedAt: new Date().toISOString(),
    totalLessons: lessons.length,
    totalPhrases: lessons.reduce((acc, l) => acc + l.items.length, 0),
    totalClientPhrases: clientPhrases.length,
    missingTranslationsCount: Object.keys(missingObj).length,
    lessons: summaries,
    allPronunciations,
    clientPhrases,
  };

  fs.writeFileSync(
    path.join(GENERATED_DIR, "course-index.json"),
    JSON.stringify(courseIndex, null, 2),
    "utf8"
  );

  // Generate static TypeScript barrel so Next.js `output: "export"` imports JSONs cleanly
  const imports = lessons
    .map((l, idx) => `import lesson_${idx} from "./lessons/${l.id}.json";`)
    .join("\n");
  const arrayEntries = lessons.map((_, idx) => `lesson_${idx} as LessonData`).join(",\n  ");
  const barrel = `// AUTO-GENERATED BY scripts/generate-courses.ts — DO NOT EDIT MANUALLY
import type { CourseIndex, LessonData } from "@/types/course";
import courseIndexJson from "./course-index.json";
${imports}

export const courseIndex = courseIndexJson as CourseIndex;

export const lessonsList: LessonData[] = [
  ${arrayEntries}
];

export const lessonsById: Record<string, LessonData> = Object.fromEntries(
  lessonsList.map((lesson) => [lesson.id, lesson])
);
`;

  fs.writeFileSync(path.join(GENERATED_DIR, "index.ts"), barrel, "utf8");

  console.log(`✅ Generated ${lessons.length} lessons (${courseIndex.totalPhrases} items, ${courseIndex.totalClientPhrases} client phrases).`);
  console.log(`🖼️  Extracted ${lessons.reduce((a, l) => a + l.imageCount, 0)} embedded textbook images to /public/courses/.`);
  console.log(`📝 Missing translations written to content/missing-translations.json: ${courseIndex.missingTranslationsCount}`);
}

main().catch((err) => {
  console.error("❌ Failed to generate courses:", err);
  process.exit(1);
});
