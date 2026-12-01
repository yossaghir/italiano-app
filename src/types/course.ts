export interface BilingualText {
  en: string;
  ar: string;
}

export interface FormattedRun {
  text: string;
  bold?: boolean;
  underline?: boolean;
  color?: string;
  highlight?: string;
  isTarget?: boolean;
}

export interface GrammarBreakdown {
  token: string;
  explanation: string;
}

export type SentenceCategory =
  | "dialogue"
  | "vocabulary"
  | "sequence"
  | "pronunciation"
  | "grammar"
  | "phrase"
  | "number"
  | "alphabet";

export type ClientIntent =
  | "greetings"
  | "meetings"
  | "clarification"
  | "polite"
  | "availability";

export interface DialogueReply {
  it: string;
  translation: BilingualText;
}

export interface DialoguePair {
  prompt: string;
  promptTranslation: BilingualText;
  replies: DialogueReply[];
}

export interface VocabEntry {
  term: string;
  definition: string;
  alternatives?: string[];
  translation: BilingualText;
}

export interface SequenceItem {
  it: string;
  translation: BilingualText;
}

export interface SentenceItem {
  id: string;
  it: string;
  runs: FormattedRun[];
  grammarTargets: string[];
  grammarBreakdowns: GrammarBreakdown[];
  translation: BilingualText;
  category: SentenceCategory;
  isClientRelevant: boolean;
  clientIntent?: ClientIntent;
  dialoguePair?: DialoguePair;
  vocabEntry?: VocabEntry;
  sequenceItems?: SequenceItem[];
  slideNumber: number;
  lessonId: string;
}

export interface PronunciationItem {
  id: string;
  combo: string;
  phonetic: string;
  examples: string[];
  tip: BilingualText;
  lessonId: string;
}

export type QuizType = "cloze" | "qa_match" | "true_false" | "choice";

export interface QuizQuestion {
  id: string;
  type: QuizType;
  lessonId: string;
  promptIt: string;
  promptTranslation: BilingualText;
  blankSentence?: string;
  options: string[];
  correctAnswer: string;
  explanation?: BilingualText;
}

export interface TrueFalseExercise {
  id: string;
  statement: string;
  answer: boolean;
  translation: BilingualText;
}

export type SlideKind =
  | "cover"
  | "content"
  | "pronunciation"
  | "numbers"
  | "alphabet"
  | "questions"
  | "image_only";

export interface SlideData {
  slideNumber: number;
  title: string;
  kind: SlideKind;
  images: string[];
  items: SentenceItem[];
  notes?: string;
  trueFalseExercises?: TrueFalseExercise[];
}

export interface LessonData {
  id: string;
  order: number;
  title: string;
  subtitle: BilingualText;
  sourceFile: string;
  slideCount: number;
  wordCount: number;
  clientPhraseCount: number;
  imageCount: number;
  slides: SlideData[];
  items: SentenceItem[];
  pronunciations: PronunciationItem[];
  quizzes: QuizQuestion[];
}

export interface LessonSummary {
  id: string;
  order: number;
  title: string;
  subtitle: BilingualText;
  sourceFile: string;
  slideCount: number;
  wordCount: number;
  clientPhraseCount: number;
  imageCount: number;
  quizCount: number;
  thumbnailImage?: string;
}

export interface CourseIndex {
  generatedAt: string;
  totalLessons: number;
  totalPhrases: number;
  totalClientPhrases: number;
  missingTranslationsCount: number;
  lessons: LessonSummary[];
  allPronunciations: PronunciationItem[];
  clientPhrases: SentenceItem[];
}
