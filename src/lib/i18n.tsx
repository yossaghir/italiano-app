"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { BilingualText } from "@/types/course";

export type AppLang = "en" | "ar";

const UI_STRINGS = {
  appName: { en: "ParlaSubito", ar: "تكلّم فوراً" },
  appTagline: { en: "Client-Ready Italian", ar: "الإيطالية للعملاء بسرعة" },
  tabLearn: { en: "Learn", ar: "تعلّم" },
  tabPractice: { en: "Practice", ar: "تدرّب" },
  tabClientKit: { en: "Client Kit", ar: "عدة العميل" },
  tabProgress: { en: "Progress", ar: "التقدم" },
  xp: { en: "XP", ar: "نقطة" },
  streak: { en: "Streak", ar: "سلسلة" },
  days: { en: "days", ar: "أيام" },
  mastered: { en: "Mastered", ar: "مُتقَن" },
  lessons: { en: "Lessons", ar: "الدروس" },
  slides: { en: "Slides", ar: "شرائح" },
  words: { en: "Words", ar: "كلمات" },
  clientPhrases: { en: "Client Phrases", ar: "عبارات العملاء" },
  normalSpeed: { en: "1.0x", ar: "1.0x" },
  slowSpeed: { en: "0.7x Slow", ar: "0.7x بطيء" },
  soundOn: { en: "SFX On", ar: "المؤثرات مفعلة" },
  soundOff: { en: "Muted", ar: "صامت" },
  noItalianVoiceTitle: {
    en: "No Italian (it-IT) voice found on this device",
    ar: "لم يتم العثور على صوت إيطالي (it-IT) على هذا الجهاز",
  },
  noItalianVoiceDesc: {
    en: "Visual word-by-word highlighting and sound effects still work. Install an Italian TTS voice in OS settings for spoken audio.",
    ar: "لا يزال التمييز البصري كلمة بكلمة والمؤثرات الصوتية يعملان. ثبّت صوتاً إيطالياً في إعدادات الجهاز لتفعيل النطق.",
  },
  courseMap: { en: "Course Map", ar: "خريطة الدروس" },
  courseMapSub: {
    en: "Tap any lesson to explore slides, audio & textbook pages",
    ar: "اضغط على أي درس لاستعراض الشرائح والصوت وصفحات الكتاب",
  },
  backToMap: { en: "All Lessons", ar: "كل الدروس" },
  textbookPages: { en: "Slide & Textbook Reference", ar: "مرجع الشرائح والكتاب" },
  tapToZoom: { en: "Tap image to zoom", ar: "اضغط للتكبير" },
  tapToListen: { en: "Tap to listen", ar: "اضغط للاستماع" },
  grammarFocus: { en: "Grammar focus", ar: "تركيز نحوي" },
  clientReady: { en: "Client-ready", ar: "جاهز للعميل" },
  flashcards: { en: "Smart Flashcards", ar: "بطاقات ذكية" },
  flashcardsDesc: {
    en: "Flip cards, hear Italian audio & mark mastery",
    ar: "اقلب البطاقات واستمع للنطق وحدد مستوى إتقانك",
  },
  quizzes: { en: "Grammar & Q&A Quiz", ar: "اختبار القواعد والمحادثة" },
  quizzesDesc: {
    en: "Fill-in-the-blank targets & logical replies",
    ar: "أكمل الفراغ واختر الرد المنطقي الصحيح",
  },
  sentenceBuilder: { en: "Sentence Builder", ar: "بناء الجمل" },
  sentenceBuilderDesc: {
    en: "Tap scrambled tiles to build client sentences",
    ar: "رتّب الكلمات لبناء جمل احترافية للعملاء",
  },
  memoryMatch: { en: "Speed Match", ar: "تحدي المطابقة" },
  memoryMatchDesc: {
    en: "Timed Italian ↔ translation & phonetic match",
    ar: "طابق الإيطالية مع الترجمة أو النطق قبل انتهاء الوقت",
  },
  pronunciationStudio: { en: "Pronunciation Studio", ar: "استوديو النطق" },
  pronunciationStudioDesc: {
    en: "Drill Sca/Sce/Sci/Ua sounds & speak aloud",
    ar: "تدرّب على مخارج الحروف الإيطالية واختبر نطقك",
  },
  stillLearning: { en: "Still Learning", ar: "لا زلت أتعلّم" },
  gotIt: { en: "Got It", ar: "أتقنتها" },
  flipCard: { en: "Tap card to reveal translation", ar: "اضغط لكشف الترجمة" },
  nextQuestion: { en: "Next", ar: "التالي" },
  checkAnswer: { en: "Check", ar: "تحقق" },
  correct: { en: "Bravo! Correct!", ar: "أحسنت! إجابة صحيحة" },
  incorrect: { en: "Not quite — see the right answer", ar: "ليست دقيقة — راجع الإجابة الصحيحة" },
  quizComplete: { en: "Session Complete!", ar: "اكتملت الجلسة!" },
  playAgain: { en: "Play Again", ar: "العب مجدداً" },
  speakAndCheck: { en: "Speak & Check", ar: "تحدّث وتحقق" },
  listening: { en: "Listening...", ar: "جارٍ الاستماع..." },
  simulatorTitle: { en: "Client Call Simulator", ar: "محاكي مكالمة العميل" },
  simulatorDesc: {
    en: "Practice realistic Italian client scenarios step-by-step",
    ar: "تدرّب على سيناريوهات حقيقية مع العملاء خطوة بخطوة",
  },
  cheatSheetTitle: { en: "Live Call Cheat Sheet", ar: "ورقة الغش السريعة للمكالمات" },
  cheatSheetDesc: {
    en: "1-tap audio & instant phrases during a real client call",
    ar: "استماع بضغطة واحدة وعبارات جاهزة أثناء المكالمة",
  },
  searchPlaceholder: {
    en: "Search Italian, English or Arabic...",
    ar: "ابحث بالإيطالية أو الإنجليزية أو العربية...",
  },
  intentAll: { en: "All", ar: "الكل" },
  intentGreetings: { en: "Greetings", ar: "التحيات" },
  intentMeetings: { en: "Meetings & Time", ar: "الاجتماعات والوقت" },
  intentClarification: { en: "Clarification", ar: "طلب التوضيح" },
  intentPolite: { en: "Polite Replies", ar: "الردود المهذبة" },
  intentAvailability: { en: "Availability", ar: "التفرغ والمواعيد" },
  allLessonsFilter: { en: "All Lessons", ar: "جميع الدروس" },
  clientOnlyFilter: { en: "Client Kit Only", ar: "عبارات العملاء فقط" },
  resetProgress: { en: "Reset Progress", ar: "إعادة تعيين التقدم" },
  resetConfirm: {
    en: "Reset all XP, streaks, and mastered cards?",
    ar: "هل تريد تصفير النقاط وسلسلة الأيام والبطاقات المتقنة؟",
  },
  dailyGoal: { en: "Daily Goal", ar: "الهدف اليومي" },
  lessonMastery: { en: "Lesson Mastery", ar: "إتقان الدروس" },
  youSaid: { en: "You said:", ar: "ما قلته:" },
  matchScore: { en: "Match", ar: "نسبة التطابق" },
  clearTiles: { en: "Clear", ar: "مسح" },
  timer: { en: "Time", ar: "الوقت" },
  moves: { en: "Moves", ar: "الحركات" },
  pairsLeft: { en: "Pairs Left", ar: "الأزواج المتبقية" },
  startScenario: { en: "Start Roleplay", ar: "ابدأ المحاكاة" },
  clientSays: { en: "Client says", ar: "العميل يقول" },
  yourReply: { en: "Choose your reply", ar: "اختر ردّك" },
  scenarioComplete: { en: "Call Completed Successfully!", ar: "تمت المكالمة بنجاح!" },
  playDialogue: { en: "Play Dialogue", ar: "تشغيل الحوار" },
  notesTitle: { en: "Instructor Notes", ar: "ملاحظات المعلم" },
  comeSiDice: { en: "Come si dice?", ar: "كيف نقول بالإيطالية؟" },
  comeSiDiceDesc: {
    en: "Active recall drill with voice input & Coach Giulia roasts",
    ar: "تدريب التذكر النشط بالكتابة والصوت مع تعليقات المدربة جوليا",
  },
  csdPromptPrefix: { en: "How do you say in Italian...", ar: "كيف تقول بالإيطالية..." },
  csdListen1x: { en: "Listen (1.0x)", ar: "استمع (1.0x)" },
  csdSlow065x: { en: "Slow (0.65x)", ar: "بطيء (0.65x)" },
  csdInputPlaceholder: {
    en: "Type or speak Italian...",
    ar: "اكتب أو انطق بالإيطالية...",
  },
  csdCoachMuted: { en: "Coach Muted", ar: "المدربة صامتة" },
  csdCoachVoiceOn: { en: "Coach Voice", ar: "صوت المدربة" },
  csdLevelWords: { en: "Words (A0)", ar: "كلمات (A0)" },
  csdLevelPhrases: { en: "Phrases (A1)", ar: "عبارات (A1)" },
  csdLevelSentences: { en: "Sentences (A2+)", ar: "جمل (A2+)" },
  csdRoastedFilter: { en: "Roasted", ar: "الأخطاء" },
  csdNoRoastedTitle: { en: "Zero Roasted Words!", ar: "لا توجد أخطاء!" },
  csdNoRoastedDesc: {
    en: "Coach Giulia has nothing to roast you for yet. Practice a deck or keep your streak alive!",
    ar: "لا توجد كلمات أخطأت فيها بعد. تدرب على البطاقات أو حافظ على سلسلتك!",
  },
  csdBackToDeck: { en: "Back to Deck", ar: "العودة للبطاقات" },
  csdRoastLevel: { en: "Heat", ar: "الحدة" },
  csdYourAttempt: { en: "Your Attempt", ar: "محاولتك" },
  csdCorrectItalian: { en: "Correct Italian", ar: "الإيطالية الصحيحة" },
  csdContextExample: { en: "Context Example", ar: "مثال في جملة" },
} as const;

export type UiKey = keyof typeof UI_STRINGS;

interface I18nContextValue {
  lang: AppLang;
  dir: "ltr" | "rtl";
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
  t: (key: UiKey) => string;
  pickText: (bilingual: BilingualText | undefined, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const LANG_STORAGE_KEY = "parla_lang";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "ar" || saved === "en") {
        setLangState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const setLang = (next: AppLang) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === "en" ? "ar" : "en"));

  const t = (key: UiKey): string => UI_STRINGS[key][lang];

  const pickText = (bilingual: BilingualText | undefined, fallback = ""): string => {
    if (!bilingual) return fallback;
    if (lang === "ar") {
      return bilingual.ar || bilingual.en || fallback;
    }
    return bilingual.en || bilingual.ar || fallback;
  };

  return (
    <I18nContext.Provider
      value={{
        lang,
        dir: lang === "ar" ? "rtl" : "ltr",
        setLang,
        toggleLang,
        t,
        pickText,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
