import type { ComeSiDiceEntry, ComeSiDiceLevel } from "@/data/come-si-dice-deck";

export type GradeStatus = "PERFETTO!" | "QUASI..." | "DISASTRO TOTALE";

export type RoastIntensity = 1 | 2 | 3;

export interface GradeResult {
  status: GradeStatus;
  isCorrect: boolean;
  roastIntensity: RoastIntensity;
  roastText: string;
  roastDetail: string;
  userAttempt: string;
  expectedFull: string;
  missingAccentWarning?: boolean;
}

export interface ComeSiDiceLlmConfig {
  endpointUrl: string;
  apiKey: string;
  model: string;
}

const LLM_CONFIG_KEY = "parla_csd_llm_cfg";

const ARTICLES = ["il", "lo", "la", "l'", "i", "gli", "le", "un", "uno", "una", "un'"];

function normalizeBase(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,!?;:…"()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function splitLeadingArticle(text: string): { article: string | null; rest: string } {
  const norm = normalizeBase(text);
  if (norm.startsWith("l'")) {
    return { article: "l'", rest: norm.slice(2).trim() };
  }
  if (norm.startsWith("un'")) {
    return { article: "un'", rest: norm.slice(3).trim() };
  }
  const parts = norm.split(" ");
  if (parts.length > 1 && ARTICLES.includes(parts[0])) {
    return { article: parts[0], rest: parts.slice(1).join(" ").trim() };
  }
  return { article: null, rest: norm };
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function pickSeeded(pool: string[], seedStr: string): string {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length];
}

const BACKHANDED_PRAISE = [
  "Miracolo! You actually got it right. Don't let it go to your head.",
  "Bravissimo! Even my nonna couldn't find anything to complain about... almost.",
  "Perfetto! Who are you and what have you done with the person who butchered yesterday's word?",
  "Incredibile! Correct Italian! Keep this up and clients might think you know what you're doing.",
  "Eccellente! A rare moment of pure competence. Enjoy it while it lasts.",
];

const GENDER_ROASTS = [
  "Mamma mia, you got the noun right and murdered the gender! It's '{expected}', not '{attempt}'. Articles aren't optional decoration!",
  "Close, if we ignore Italian grammar entirely. Wrong article! '{attempt}'? No—it's '{expected}'.",
  "You picked the right word and the wrong gender. That's like ordering an espresso and putting ketchup in it. Say '{expected}'!",
];

const SPELLING_ROASTS = [
  "Ah, almost! Did your keyboard slip on olive oil? It's '{expected}', not '{attempt}'.",
  "So close, yet my Italian soul still cried a little. Check your spelling: '{expected}'.",
  "You were one or two letters away from greatness and chose chaos instead. Repeat after me: '{expected}'.",
];

const LITERAL_ENGLISH_ROASTS = [
  "Seriously? You just typed English back at me? Putting an Italian accent on '{attempt}' doesn't make it Italian! It's '{expected}'.",
  "Oh, bold strategy—answering an Italian drill in English. Did you think I wouldn't notice? The word is '{expected}'.",
  "Basta! That's literally the prompt word! Wake up and say '{expected}'!",
];

const DISASTER_ROASTS = [
  "Disastro totale! '{attempt}'? Even Google Translate from 2007 wouldn't dare. The word is '{expected}'.",
  "Madonna mia, what was that?! '{attempt}' sounds like a broken Wi-Fi password. It's '{expected}'!",
  "My espresso just went cold reading '{attempt}'. Wipe the slate clean and drill '{expected}'.",
  "No, no, no. If you say '{attempt}' to an Italian client, they'll hang up and order a pizza. Say '{expected}'!",
];

const EMPTY_ROASTS = [
  "Silence? That's your strategy? At least guess something before surrendering! It's '{expected}'.",
  "Hello? Did your microphone freeze or did your brain just go on vacation? The answer is '{expected}'.",
];

function fillTemplate(template: string, attempt: string, expected: string): string {
  return template.replace(/\{attempt\}/g, attempt).replace(/\{expected\}/g, expected);
}

export function gradeComeSiDiceAttempt(entry: ComeSiDiceEntry, rawAttempt: string): GradeResult {
  const trimmed = rawAttempt.trim();
  const seed = `${entry.id}-${trimmed}-${Date.now() % 7}`;

  if (!trimmed) {
    return {
      status: "DISASTRO TOTALE",
      isCorrect: false,
      roastIntensity: 3,
      roastText: fillTemplate(pickSeeded(EMPTY_ROASTS, seed), "(nothing)", entry.fullWithArticle),
      roastDetail: "No answer submitted.",
      userAttempt: "",
      expectedFull: entry.fullWithArticle,
    };
  }

  const normAttempt = normalizeBase(trimmed);
  const { article: userArticle, rest: userCore } = splitLeadingArticle(normAttempt);
  const expectedCore = normalizeBase(entry.it);
  const expectedNoAccent = stripAccents(expectedCore);
  const userCoreNoAccent = stripAccents(userCore);
  const normAttemptNoAccent = stripAccents(normAttempt);

  const validCores = [
    expectedCore,
    ...(entry.acceptedVariants ?? []).map((v) => normalizeBase(v)),
  ];
  const validCoresNoAccent = validCores.map(stripAccents);

  // Check exact match with optional correct article
  const articleOk =
    !userArticle ||
    !entry.article ||
    normalizeBase(userArticle) === normalizeBase(entry.article);

  const matchesExact =
    validCores.includes(normAttempt) ||
    (articleOk && validCores.includes(userCore));

  const matchesWithoutAccent =
    validCoresNoAccent.includes(normAttemptNoAccent) ||
    (articleOk && validCoresNoAccent.includes(userCoreNoAccent));

  if (matchesExact || matchesWithoutAccent) {
    const missingAccent = !matchesExact && matchesWithoutAccent;
    return {
      status: "PERFETTO!",
      isCorrect: true,
      roastIntensity: 1,
      roastText: missingAccent
        ? `${pickSeeded(BACKHANDED_PRAISE, seed)} (Watch the accent mark on '${entry.it}' next time!)`
        : pickSeeded(BACKHANDED_PRAISE, seed),
      roastDetail: missingAccent
        ? `Accepted! Minor missing accent on "${entry.it}".`
        : "Exact match!",
      userAttempt: trimmed,
      expectedFull: entry.fullWithArticle,
      missingAccentWarning: missingAccent,
    };
  }

  // Wrong definite article / gender while core word is right
  if (userArticle && entry.article && validCoresNoAccent.includes(userCoreNoAccent)) {
    return {
      status: "QUASI...",
      isCorrect: false,
      roastIntensity: 2,
      roastText: fillTemplate(pickSeeded(GENDER_ROASTS, seed), trimmed, entry.fullWithArticle),
      roastDetail: `Wrong article/gender: you used "${userArticle}", expected "${entry.article}".`,
      userAttempt: trimmed,
      expectedFull: entry.fullWithArticle,
    };
  }

  // Literal English check
  const enWords = normalizeBase(entry.en)
    .split(/[/ ]+/)
    .filter((w) => w.length > 2);
  if (enWords.some((ew) => normAttempt === ew || userCore === ew)) {
    return {
      status: "DISASTRO TOTALE",
      isCorrect: false,
      roastIntensity: 3,
      roastText: fillTemplate(
        pickSeeded(LITERAL_ENGLISH_ROASTS, seed),
        trimmed,
        entry.fullWithArticle
      ),
      roastDetail: "You answered with the English prompt word!",
      userAttempt: trimmed,
      expectedFull: entry.fullWithArticle,
    };
  }

  // Close spelling / typo check
  const minDist = Math.min(
    ...validCoresNoAccent.map((vc) => levenshtein(userCoreNoAccent, vc)),
    ...validCoresNoAccent.map((vc) => levenshtein(normAttemptNoAccent, vc))
  );
  const maxLen = Math.max(expectedNoAccent.length, normAttemptNoAccent.length, 1);
  const similarity = 1 - minDist / maxLen;

  if (minDist <= 2 || similarity >= 0.72) {
    return {
      status: "QUASI...",
      isCorrect: false,
      roastIntensity: 2,
      roastText: fillTemplate(pickSeeded(SPELLING_ROASTS, seed), trimmed, entry.fullWithArticle),
      roastDetail: `Close spelling (${minDist} edit${minDist === 1 ? "" : "s"} away from "${entry.it}").`,
      userAttempt: trimmed,
      expectedFull: entry.fullWithArticle,
    };
  }

  return {
    status: "DISASTRO TOTALE",
    isCorrect: false,
    roastIntensity: 3,
    roastText: fillTemplate(pickSeeded(DISASTER_ROASTS, seed), trimmed, entry.fullWithArticle),
    roastDetail: `Expected "${entry.fullWithArticle}".`,
    userAttempt: trimmed,
    expectedFull: entry.fullWithArticle,
  };
}

// === Optional BYO-LLM Service Hook (Offline-First, Zero Hardcoded Keys) ===

export function loadLlmConfig(): ComeSiDiceLlmConfig {
  if (typeof window === "undefined") {
    return { endpointUrl: "", apiKey: "", model: "gpt-4o-mini" };
  }
  try {
    const raw = window.localStorage.getItem(LLM_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ComeSiDiceLlmConfig>;
      return {
        endpointUrl: parsed.endpointUrl ?? "",
        apiKey: parsed.apiKey ?? "",
        model: parsed.model ?? "gpt-4o-mini",
      };
    }
  } catch {
    // ignore storage errors
  }
  return { endpointUrl: "", apiKey: "", model: "gpt-4o-mini" };
}

export function saveLlmConfig(cfg: ComeSiDiceLlmConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LLM_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export async function maybeFetchCustomCoachRoast(
  entry: ComeSiDiceEntry,
  attempt: string,
  deterministicResult: GradeResult
): Promise<string> {
  const cfg = loadLlmConfig();
  if (!cfg.endpointUrl || !cfg.apiKey) {
    return deterministicResult.roastText;
  }

  try {
    const res = await fetch(cfg.endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model || "gpt-4o-mini",
        temperature: 0.9,
        max_tokens: 90,
        messages: [
          {
            role: "system",
            content:
              "You are Coach Marco, a hilarious, sarcastic, unfiltered Italian language coach. Reply in 1-2 short punchy English sentences with a sprinkle of Italian.",
          },
          {
            role: "user",
            content: `Prompt: "${entry.en}". Expected Italian: "${entry.fullWithArticle}". User answered: "${attempt}". Status: ${deterministicResult.status}. Give a funny Coach Marco reaction.`,
          },
        ],
      }),
    });
    if (!res.ok) return deterministicResult.roastText;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content?.trim() || deterministicResult.roastText;
  } catch {
    return deterministicResult.roastText;
  }
}

export async function generateDynamicDeckWords(
  level: ComeSiDiceLevel,
  topic = "everyday client Italian"
): Promise<ComeSiDiceEntry[]> {
  const cfg = loadLlmConfig();
  if (!cfg.endpointUrl || !cfg.apiKey) {
    return [];
  }

  try {
    const res = await fetch(cfg.endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model || "gpt-4o-mini",
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content:
              'Return ONLY valid JSON array of 5 Italian drill items: [{"en","ar","it","article","fullWithArticle","gender","syllables","phonetic","exampleIt","exampleEn","exampleAr"}].',
          },
          {
            role: "user",
            content: `Generate 5 ${level} Italian items on topic "${topic}".`,
          },
        ],
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content?.trim() ?? "[]";
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];
    const parsed = JSON.parse(jsonMatch[0]) as Array<Partial<ComeSiDiceEntry>>;
    return parsed
      .filter((x) => x.en && x.it)
      .map((x, idx) => ({
        id: `csd-dyn-${Date.now()}-${idx}`,
        level,
        en: x.en!,
        ar: x.ar ?? x.en!,
        it: x.it!,
        article: x.article,
        fullWithArticle: x.fullWithArticle ?? (x.article ? `${x.article} ${x.it}` : x.it!),
        gender: x.gender ?? "Phrase",
        syllables: x.syllables ?? x.it!,
        phonetic: x.phonetic ?? `/${x.it!}/`,
        exampleIt: x.exampleIt ?? x.it!,
        exampleEn: x.exampleEn ?? x.en!,
        exampleAr: x.exampleAr ?? x.ar ?? x.en!,
      }));
  } catch {
    return [];
  }
}
