export type BlockId = 'A' | 'B' | 'C';
export type DifficultyLevel = 'basic' | 'intermediate' | 'advanced';
export type ExercisePart = 'd1' | 'd2' | 'grammar';
export type ExerciseDirection = 'zh-es' | 'es-zh' | 'context';
export type ExerciseType = 'mcq' | 'fill' | 'order' | 'listen';
export type ErrorType = 'hanzi' | 'pinyin' | 'meaning' | 'grammar' | 'listening';

export interface BlockMeta {
  id: BlockId;
  title: string;
  subtitle: string;
  lessonRange: string;
  lessonIds: string[];
  accentColor: string;
  accentSoft: string;
  bonusNote?: string;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  speakerPinyin?: string;
  hanzi: string;
  pinyin: string;
  translation: string;
}

export interface DialoguePart {
  title: string;
  subtitle: string;
  kind: 'dialogue' | 'narrative';
  context?: string;
  lines: DialogueLine[];
}

export interface VocabItem {
  id: string;
  part: 'd1' | 'd2';
  hanzi: string;
  pinyin: string;
  meaning: string;
  pos: string;
  exampleHanzi?: string;
  examplePinyin?: string;
  exampleMeaning?: string;
}

export interface GrammarPoint {
  id: string;
  part: 'd1' | 'd2';
  pattern: string;
  title: string;
  explanation: string;
  examples: Array<{
    hanzi: string;
    pinyin: string;
    meaning: string;
  }>;
}

export interface ExtraCapsule {
  title: string;
  items: Array<{
    heading: string;
    hanzi?: string;
    pinyin?: string;
    note: string;
  }>;
}

export interface ExerciseItem {
  id: string;
  lessonId: string;
  level: DifficultyLevel;
  part: ExercisePart;
  direction: ExerciseDirection;
  type: ExerciseType;
  prompt: string;
  hint?: string;
  audioText?: string;
  options?: string[];
  tokens?: string[]; // For 'order' exercises
  answer: string;
  explanation: string;
  targetId: string; // Links directly to vocab or grammar ID for brain.ts
}

export interface LessonResource {
  id: string;
  title: string;
  type: 'pdf' | 'notebooklm-json' | 'audio' | 'video' | 'infographic' | 'link';
  url?: string;
  cards?: NotebookLMCard[];
  addedAt: string;
  isUserAdded?: boolean;
}

export interface NotebookLMCard {
  id: string;
  front: string;
  back: string;
  pinyin?: string;
  note?: string;
}

export interface LessonData {
  id: string; // e.g., 'l11'
  number: number; // 11..20
  blockId: BlockId;
  titleEs: string;
  titleEn: string;
  titleZh: string;
  titlePinyin: string;
  mission: string;
  status: 'ready' | 'skeleton';
  dialogue1: DialoguePart;
  dialogue2: DialoguePart;
  vocab: VocabItem[];
  grammar: GrammarPoint[];
  culture: {
    title: string;
    summary: string;
    highlights: string[];
  };
  extras: {
    getReal?: ExtraCapsule;
    howAboutYou?: ExtraCapsule;
    characterizeIt?: ExtraCapsule;
    chineseChat?: ExtraCapsule;
    wrapUp?: string[];
  };
  exercises: ExerciseItem[];
  resources: LessonResource[];
}

export interface ItemMemory {
  id: string;
  lessonId: string;
  category: 'vocab' | 'grammar' | 'notebooklm';
  label: string;
  hits: number;
  misses: number;
  streak: number;
  ease: number;
  interval: number; // days
  nextReview: string; // YYYY-MM-DD
  lastErrorType?: ErrorType;
  lastReviewedAt?: string;
}

export interface BrainState {
  version: number;
  xp: number;
  activeDays: number;
  frozenDays: number;
  lastActiveDate: string | null;
  currentCombo: number;
  bestCombo: number;
  totalAttempts: number;
  totalHits: number;
  lastLessonId: string;
  items: Record<string, ItemMemory>;
  userResources: Record<string, LessonResource[]>;
  recentMistakes: Array<{
    targetId: string;
    lessonId: string;
    label: string;
    errorType: ErrorType;
    timestamp: string;
  }>;
  preferences: {
    theme: 'light' | 'dark';
    showPinyin: boolean;
    showTranslation: boolean;
    speechRate: number;
    fontSize: 'normal' | 'large';
  };
}

export interface SessionSummary {
  lessonIds: string[];
  total: number;
  hits: number;
  accuracy: number;
  xpEarned: number;
  weakItems: Array<{ id: string; label: string; errorType?: ErrorType }>;
  date: string;
}

export interface PracticeConfig {
  mode: 'practice' | 'listening' | 'exam';
  lessonIds: string[];
  part: 'all' | ExercisePart;
  direction: 'all' | ExerciseDirection;
  level: 'all' | DifficultyLevel;
  questionCount: 10 | 15 | 20 | 30 | 'all';
  timerEnabled: boolean;
}
