"use client";

import React, { useMemo, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  MessageSquare,
  PhoneCall,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import { courseIndex } from "@/data/generated";
import { useI18n } from "@/lib/i18n";
import { useProgress } from "@/lib/progress-store";
import { useSpeech } from "@/lib/speech-context";
import { soundEffects } from "@/lib/sound-effects";
import type { BilingualText, ClientIntent } from "@/types/course";

interface RoleplayTurn {
  clientIt: string;
  clientTranslation: BilingualText;
  options: Array<{
    it: string;
    translation: BilingualText;
    isBest: boolean;
  }>;
}

interface RoleplayScenario {
  id: string;
  title: BilingualText;
  context: BilingualText;
  turns: RoleplayTurn[];
}

const CLIENT_SCENARIOS: RoleplayScenario[] = [
  {
    id: "call-opening",
    title: {
      en: "1. Call Opening & Audio Check",
      ar: "1. بدء المكالمة وفحص الصوت",
    },
    context: {
      en: "A client joins the video call and checks if you can hear them.",
      ar: "ينضم العميل إلى مكالمة الفيديو ويتحقق مما إذا كنت تسمعه.",
    },
    turns: [
      {
        clientIt: "Buongiorno! Come sta? Mi sente bene?",
        clientTranslation: {
          en: "Good morning! How are you? Can you hear me well?",
          ar: "صباح الخير! كيف حالك؟ هل تسمعني جيداً؟",
        },
        options: [
          {
            it: "Buongiorno! Sto bene grazie, sì, la sento molto bene.",
            translation: {
              en: "Good morning! I'm well thanks, yes, I hear you very well.",
              ar: "صباح الخير! أنا بخير شكراً، نعم أسمعك جيداً جداً.",
            },
            isBest: true,
          },
          {
            it: "No, non sono in vacanza.",
            translation: {
              en: "No, I am not on vacation.",
              ar: "لا، لست في عطلة.",
            },
            isBest: false,
          },
          {
            it: "La macchina è rossa.",
            translation: {
              en: "The car is red.",
              ar: "السيارة حمراء.",
            },
            isBest: false,
          },
        ],
      },
      {
        clientIt: "Scusi il ritardo, ho avuto un problema di connessione in ufficio.",
        clientTranslation: {
          en: "Excuse the delay, I had a connection issue at the office.",
          ar: "المعذرة على التأخير، كانت لدي مشكلة في الاتصال بالمكتب.",
        },
        options: [
          {
            it: "Non c'è problema! Tutto è chiaro, possiamo iniziare.",
            translation: {
              en: "No problem! Everything is clear, we can start.",
              ar: "لا توجد مشكلة! كل شيء واضح، يمكننا البدء.",
            },
            isBest: true,
          },
          {
            it: "Il tuo microfono è grande.",
            translation: {
              en: "Your microphone is big.",
              ar: "الميكروفون الخاص بك كبير.",
            },
            isBest: false,
          },
          {
            it: "Ho sette giochi.",
            translation: {
              en: "I have seven games.",
              ar: "لديّ سبع ألعاب.",
            },
            isBest: false,
          },
        ],
      },
      {
        clientIt: "Perfetto. Se qualcosa non è chiaro, non esiti a chiedere.",
        clientTranslation: {
          en: "Perfect. If something isn't clear, don't hesitate to ask.",
          ar: "ممتاز. إذا لم يكن شيء واضحاً، لا تتردد في السؤال.",
        },
        options: [
          {
            it: "Va bene, non esito a chiedere. Grazie mille!",
            translation: {
              en: "Okay, I won't hesitate to ask. Thanks a lot!",
              ar: "حسناً، لن أتردد في السؤال. شكراً جزيلاً!",
            },
            isBest: true,
          },
          {
            it: "Di nulla, arrivederci ieri.",
            translation: {
              en: "You're welcome, goodbye yesterday.",
              ar: "عفواً، وداعاً أمس.",
            },
            isBest: false,
          },
          {
            it: "Sono scarso in matematica.",
            translation: {
              en: "I am weak in math.",
              ar: "أنا ضعيف في الرياضيات.",
            },
            isBest: false,
          },
        ],
      },
    ],
  },
  {
    id: "weekly-meeting",
    title: {
      en: "2. Scheduling Weekly Meetings",
      ar: "2. جدولة الاجتماعات الأسبوعية",
    },
    context: {
      en: "Align with Claudio on meeting cadence and availability.",
      ar: "التنسيق مع كلاوديو حول وتيرة الاجتماعات والتفرغ.",
    },
    turns: [
      {
        clientIt: "Quando possiamo fare la riunione settimanale?",
        clientTranslation: {
          en: "When can we have the weekly meeting?",
          ar: "متى يمكننا عقد الاجتماع الأسبوعي؟",
        },
        options: [
          {
            it: "In questo caso possiamo fare la riunione domani. Sono disponibile.",
            translation: {
              en: "In this case we can have the meeting tomorrow. I am available.",
              ar: "في هذه الحالة يمكننا عقد الاجتماع غداً. أنا متاح.",
            },
            isBest: true,
          },
          {
            it: "Oggi piove a Casablanca.",
            translation: {
              en: "Today it rains in Casablanca.",
              ar: "اليوم تمطر في الدار البيضاء.",
            },
            isBest: false,
          },
          {
            it: "Mi piace il caffè.",
            translation: {
              en: "I like coffee.",
              ar: "أحب القهوة.",
            },
            isBest: false,
          },
        ],
      },
      {
        clientIt: "Benissimo! Facciamo due riunioni alla settimana: lunedì e mercoledì?",
        clientTranslation: {
          en: "Great! Shall we do two meetings per week: Monday and Wednesday?",
          ar: "رائع! هل نجعلها اجتماعين في الأسبوع: الإثنين والأربعاء؟",
        },
        options: [
          {
            it: "Sì, va bene! In ogni caso, sono disponibile per voi.",
            translation: {
              en: "Yes, sounds good! In any case, I am available for you.",
              ar: "نعم، مناسب! على أي حال، أنا متاح لكم.",
            },
            isBest: true,
          },
          {
            it: "Scusi l'altro ieri.",
            translation: {
              en: "Excuse the day before yesterday.",
              ar: "عذراً أول أمس.",
            },
            isBest: false,
          },
          {
            it: "Non ho capito il giardino.",
            translation: {
              en: "I didn't understand the garden.",
              ar: "لم أفهم الحديقة.",
            },
            isBest: false,
          },
        ],
      },
    ],
  },
  {
    id: "clarification-call",
    title: {
      en: "3. Asking to Repeat & Clarify",
      ar: "3. طلب الإعادة والتوضيح",
    },
    context: {
      en: "You missed a detail during a fast client explanation.",
      ar: "فاتتك تفصيلة أثناء شرح سريع من العميل.",
    },
    turns: [
      {
        clientIt: "Ho mandato tutta la documentazione urgente al gruppo di chat.",
        clientTranslation: {
          en: "I sent all the urgent documentation to the chat group.",
          ar: "أرسلت جميع المستندات العاجلة إلى مجموعة الدردشة.",
        },
        options: [
          {
            it: "Scusi l'interruzione! Può aggiungermi al gruppo, perché non ho ricevuto la documentazione?",
            translation: {
              en: "Excuse the interruption! Can you add me to the group, because I haven't received the documentation?",
              ar: "عذراً على المقاطعة! هل يمكنك إضافتي للمجموعة لأنني لم أستلم المستندات؟",
            },
            isBest: true,
          },
          {
            it: "Buona guarigione al gruppo.",
            translation: {
              en: "Get well soon to the group.",
              ar: "شفاءً عاجلاً للمجموعة.",
            },
            isBest: false,
          },
          {
            it: "Voglio bere un po' d'acqua.",
            translation: {
              en: "I want to drink some water.",
              ar: "أريد أن أشرب بعض الماء.",
            },
            isBest: false,
          },
        ],
      },
      {
        clientIt: "Certo, subito! È chiaro per tutti adesso?",
        clientTranslation: {
          en: "Of course, right away! Is everything clear for everyone now?",
          ar: "بالتأكيد، فوراً! هل كل شيء واضح للجميع الآن؟",
        },
        options: [
          {
            it: "Sì, tutto è chiaro. Grazie per i chiarimenti!",
            translation: {
              en: "Yes, everything is clear. Thank you for the clarifications!",
              ar: "نعم، كل شيء واضح. شكراً على التوضيحات!",
            },
            isBest: true,
          },
          {
            it: "No, non ti sentiamo per favore.",
            translation: {
              en: "No, we don't hear you please.",
              ar: "لا، لا نسمعك من فضلك.",
            },
            isBest: false,
          },
          {
            it: "Domani è domenica.",
            translation: {
              en: "Tomorrow is Sunday.",
              ar: "غداً هو الأحد.",
            },
            isBest: false,
          },
        ],
      },
    ],
  },
];

export function ClientKit() {
  const { lang, t, pickText } = useI18n();
  const { state, addXp, recordGameWin } = useProgress();
  const speech = useSpeech();

  const [tab, setTab] = useState<"cheatsheet" | "simulator">("simulator");

  // Cheat sheet state
  const [query, setQuery] = useState("");
  const [intentFilter, setIntentFilter] = useState<ClientIntent | "all">("all");

  // Simulator state
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [turnIdx, setTurnIdx] = useState(0);
  const [pickedOptIdx, setPickedOptIdx] = useState<number | null>(null);
  const [scenarioDone, setScenarioDone] = useState(false);

  const scenario = CLIENT_SCENARIOS[scenarioIdx];
  const turn = scenario.turns[turnIdx];

  const filteredPhrases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courseIndex.clientPhrases.filter((item) => {
      if (intentFilter !== "all" && item.clientIntent !== intentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.it.toLowerCase().includes(q) ||
        item.translation.en.toLowerCase().includes(q) ||
        item.translation.ar.toLowerCase().includes(q)
      );
    });
  }, [query, intentFilter]);

  const intentTabs: Array<{ id: ClientIntent | "all"; label: string }> = [
    { id: "all", label: t("intentAll") },
    { id: "greetings", label: t("intentGreetings") },
    { id: "meetings", label: t("intentMeetings") },
    { id: "clarification", label: t("intentClarification") },
    { id: "availability", label: t("intentAvailability") },
    { id: "polite", label: t("intentPolite") },
  ];

  const handleSelectOption = (optIdx: number) => {
    if (pickedOptIdx !== null) return;
    setPickedOptIdx(optIdx);
    const chosen = turn.options[optIdx];
    if (chosen.isBest) {
      soundEffects.correct(state.soundMuted);
      addXp(10);
    } else {
      soundEffects.wrong(state.soundMuted);
    }
    speech.speak(chosen.it);
  };

  const handleNextTurn = () => {
    if (turnIdx + 1 >= scenario.turns.length) {
      soundEffects.fanfare(state.soundMuted);
      recordGameWin(25);
      setScenarioDone(true);
    } else {
      const next = turnIdx + 1;
      setTurnIdx(next);
      setPickedOptIdx(null);
      speech.speak(scenario.turns[next].clientIt);
    }
  };

  const resetScenario = (nextScenarioIdx = scenarioIdx) => {
    setScenarioIdx(nextScenarioIdx);
    setTurnIdx(0);
    setPickedOptIdx(null);
    setScenarioDone(false);
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setTab("simulator")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            tab === "simulator"
              ? "bg-white text-teal-800 shadow-xs"
              : "text-slate-600"
          }`}
        >
          <PhoneCall className="h-3.5 w-3.5" />
          {t("simulatorTitle")}
        </button>
        <button
          type="button"
          onClick={() => setTab("cheatsheet")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            tab === "cheatsheet"
              ? "bg-white text-teal-800 shadow-xs"
              : "text-slate-600"
          }`}
        >
          <Briefcase className="h-3.5 w-3.5" />
          {t("cheatSheetTitle")}
        </button>
      </div>

      {tab === "simulator" ? (
        <div className="space-y-4">
          {/* Scenario selector pills */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {CLIENT_SCENARIOS.map((sc, sIdx) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => resetScenario(sIdx)}
                className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  sIdx === scenarioIdx
                    ? "bg-teal-700 text-white shadow-xs"
                    : "bg-white text-slate-700 border border-slate-200 hover:border-teal-300"
                }`}
              >
                {pickText(sc.title)}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">{pickText(scenario.title)}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{pickText(scenario.context)}</p>
            </div>

            {scenarioDone ? (
              <div className="py-4 text-center space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <Sparkles className="h-7 w-7" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    {t("scenarioComplete")}
                  </h4>
                  <p className="mt-1 text-xs font-semibold text-amber-700">
                    +25 {t("xp")}
                  </p>
                </div>
                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    onClick={() => resetScenario(scenarioIdx)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("playAgain")}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      resetScenario((scenarioIdx + 1) % CLIENT_SCENARIOS.length)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    {t("nextQuestion")}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Turn progress */}
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                  <span>
                    Turn {turnIdx + 1} / {scenario.turns.length}
                  </span>
                </div>

                {/* Client Bubble */}
                <div className="rounded-2xl rounded-tl-sm border border-teal-200 bg-teal-50/70 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-teal-800">
                      <MessageSquare className="h-3 w-3" />
                      {t("clientSays")}
                    </span>
                    <button
                      type="button"
                      onClick={() => speech.speak(turn.clientIt, { id: `sim-${turnIdx}` })}
                      className="rounded-full bg-teal-700 p-1.5 text-white hover:bg-teal-800"
                      aria-label="Hear client"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p dir="ltr" className="text-sm font-bold text-slate-900">
                    {turn.clientIt}
                  </p>
                  <p className="text-xs text-slate-600">{pickText(turn.clientTranslation)}</p>
                </div>

                {/* Reply Options */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-500">{t("yourReply")}:</div>
                  {turn.options.map((opt, oIdx) => {
                    const answered = pickedOptIdx !== null;
                    const picked = pickedOptIdx === oIdx;

                    let style =
                      "border-slate-200 bg-white hover:border-teal-400";
                    if (answered) {
                      if (opt.isBest) {
                        style = "border-emerald-500 bg-emerald-50 text-emerald-950";
                      } else if (picked) {
                        style = "border-rose-400 bg-rose-50 text-rose-950";
                      } else {
                        style = "border-slate-200 bg-slate-50 opacity-60";
                      }
                    }

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectOption(oIdx)}
                        className={`w-full rounded-xl border p-3 text-start transition active:scale-[0.99] ${style}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <p dir="ltr" className="text-sm font-semibold text-slate-900">
                              {opt.it}
                            </p>
                            <p className="text-xs text-slate-500">
                              {pickText(opt.translation)}
                            </p>
                          </div>
                          {answered && opt.isBest && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                          )}
                          {answered && picked && !opt.isBest && (
                            <XCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {pickedOptIdx !== null && (
                  <button
                    type="button"
                    onClick={handleNextTurn}
                    className="w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800"
                  >
                    {t("nextQuestion")}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Search + Intent Filter */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 ps-9 pe-3 text-sm text-slate-900 outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {intentTabs.map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setIntentFilter(tabItem.id)}
                  className={`shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                    intentFilter === tabItem.id
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>

          {/* 1-Tap Cheat Sheet Cards */}
          <div className="space-y-2">
            {filteredPhrases.map((phrase) => {
              const speakingThis =
                speech.isSpeaking && speech.activeId === `cs-${phrase.id}`;
              return (
                <button
                  key={phrase.id}
                  type="button"
                  onClick={() => speech.speak(phrase.it, { id: `cs-${phrase.id}` })}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-start transition active:scale-[0.99] ${
                    speakingThis
                      ? "border-teal-500 bg-teal-50 shadow-xs"
                      : "border-slate-200/90 bg-white hover:border-teal-300"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      speakingThis
                        ? "bg-teal-700 text-white"
                        : "bg-teal-50 text-teal-700"
                    }`}
                  >
                    <Volume2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p dir="ltr" className="text-sm font-bold text-slate-900">
                        {phrase.it}
                      </p>
                      {phrase.clientIntent && (
                        <span className="shrink-0 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                          {phrase.clientIntent}
                        </span>
                      )}
                    </div>
                    {lang === "ar" ? (
                      <>
                        <p className="text-xs font-medium text-slate-700">
                          {phrase.translation.ar}
                        </p>
                        <p dir="ltr" className="text-[11px] text-slate-400">
                          {phrase.translation.en}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-medium text-slate-700">
                          {phrase.translation.en}
                        </p>
                        <p dir="rtl" className="text-xs text-slate-500">
                          {phrase.translation.ar}
                        </p>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
