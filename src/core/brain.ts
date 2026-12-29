import type {
  BrainState,
  ErrorType,
  ItemMemory,
  LessonData,
  LessonResource,
  SessionSummary,
} from './types';

const STORAGE_KEY = 'ic2_master_brain_v1';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function createInitialBrainState(): BrainState {
  return {
    version: 1,
    xp: 0,
    activeDays: 0,
    frozenDays: 0,
    lastActiveDate: null,
    currentCombo: 0,
    bestCombo: 0,
    totalAttempts: 0,
    totalHits: 0,
    lastLessonId: 'l11',
    items: {},
    userResources: {},
    recentMistakes: [],
    preferences: {
      theme: 'light',
      showPinyin: true,
      showTranslation: true,
      speechRate: 0.9,
      fontSize: 'large',
    },
  };
}

export function loadBrainState(): BrainState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialBrainState();
    const parsed = JSON.parse(raw) as Partial<BrainState>;
    const base = createInitialBrainState();
    return {
      ...base,
      ...parsed,
      items: parsed.items ?? {},
      userResources: parsed.userResources ?? {},
      recentMistakes: Array.isArray(parsed.recentMistakes) ? parsed.recentMistakes : [],
      preferences: { ...base.preferences, ...(parsed.preferences ?? {}) },
    };
  } catch {
    return createInitialBrainState();
  }
}

export function saveBrainState(state: BrainState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

// Level calculation: every 400 XP advances 1 level
export function getLevelInfo(xp: number): { level: number; intoLevel: number; toNext: number; percent: number } {
  const step = 400;
  const level = Math.floor(xp / step) + 1;
  const intoLevel = xp % step;
  return {
    level,
    intoLevel,
    toNext: step - intoLevel,
    percent: Math.min(100, Math.round((intoLevel / step) * 100)),
  };
}

function nextInterval(prevStreak: number): number {
  const schedule = [1, 3, 7, 14, 30, 60];
  return schedule[Math.min(prevStreak, schedule.length - 1)] ?? 30;
}

/**
 * Records an answer for any vocab, grammar, or NotebookLM item using simplified SM-2/Leitner.
 */
export function recordAnswer(
  state: BrainState,
  params: {
    targetId: string;
    lessonId: string;
    category: 'vocab' | 'grammar' | 'notebooklm';
    label: string;
    correct: boolean;
    errorType?: ErrorType;
    xpGain?: number;
  }
): BrainState {
  const today = todayISO();
  const isNewDay = state.lastActiveDate !== today;
  const activeDays = isNewDay ? state.activeDays + 1 : state.activeDays;

  const existing: ItemMemory = state.items[params.targetId] ?? {
    id: params.targetId,
    lessonId: params.lessonId,
    category: params.category,
    label: params.label,
    hits: 0,
    misses: 0,
    streak: 0,
    ease: 2.5,
    interval: 1,
    nextReview: today,
  };

  let updatedItem: ItemMemory;
  if (params.correct) {
    const newStreak = existing.streak + 1;
    const interval = nextInterval(newStreak - 1);
    updatedItem = {
      ...existing,
      label: params.label,
      hits: existing.hits + 1,
      streak: newStreak,
      ease: Math.min(3.0, Number((existing.ease + 0.08).toFixed(2))),
      interval,
      nextReview: addDays(today, interval),
      lastReviewedAt: new Date().toISOString(),
    };
  } else {
    updatedItem = {
      ...existing,
      label: params.label,
      misses: existing.misses + 1,
      streak: 0,
      ease: Math.max(1.3, Number((existing.ease - 0.2).toFixed(2))),
      interval: 1,
      nextReview: today, // Due again immediately / tomorrow
      lastErrorType: params.errorType ?? 'meaning',
      lastReviewedAt: new Date().toISOString(),
    };
  }

  const currentCombo = params.correct ? state.currentCombo + 1 : 0;
  const bestCombo = Math.max(state.bestCombo, currentCombo);
  const xpEarned = params.correct ? (params.xpGain ?? 12) : 2;

  const recentMistakes = params.correct
    ? state.recentMistakes
    : [
        {
          targetId: params.targetId,
          lessonId: params.lessonId,
          label: params.label,
          errorType: params.errorType ?? 'meaning',
          timestamp: new Date().toISOString(),
        },
        ...state.recentMistakes.filter((m) => m.targetId !== params.targetId),
      ].slice(0, 25);

  return {
    ...state,
    xp: state.xp + xpEarned,
    activeDays,
    lastActiveDate: today,
    currentCombo,
    bestCombo,
    totalAttempts: state.totalAttempts + 1,
    totalHits: state.totalHits + (params.correct ? 1 : 0),
    lastLessonId: params.lessonId,
    items: {
      ...state.items,
      [params.targetId]: updatedItem,
    },
    recentMistakes,
  };
}

export function getDueItems(state: BrainState, lessonIds?: string[]): ItemMemory[] {
  const today = todayISO();
  const filterSet = lessonIds && lessonIds.length > 0 ? new Set(lessonIds) : null;
  return Object.values(state.items)
    .filter((item) => (!filterSet || filterSet.has(item.lessonId)) && item.nextReview <= today)
    .sort((a, b) => {
      // Prioritize items with more misses and older review dates
      const missDiff = b.misses - a.misses;
      if (missDiff !== 0) return missDiff;
      return a.nextReview.localeCompare(b.nextReview);
    });
}

export function getPendingCountForLessons(state: BrainState, lessons: LessonData[]): number {
  const today = todayISO();
  let count = 0;
  for (const lesson of lessons) {
    if (lesson.status === 'skeleton') continue;
    for (const v of lesson.vocab) {
      const mem = state.items[v.id];
      if (!mem || mem.nextReview <= today) count++;
    }
    for (const g of lesson.grammar) {
      const mem = state.items[g.id];
      if (!mem || mem.nextReview <= today) count++;
    }
    const extraRes = state.userResources[lesson.id] ?? [];
    for (const res of extraRes) {
      if (res.cards) {
        for (const c of res.cards) {
          const mem = state.items[c.id];
          if (!mem || mem.nextReview <= today) count++;
        }
      }
    }
  }
  return count;
}

export function buildSessionSummary(
  lessonIds: string[],
  results: Array<{ targetId: string; label: string; correct: boolean; errorType?: ErrorType; xp: number }>
): SessionSummary {
  const total = results.length;
  const hits = results.filter((r) => r.correct).length;
  const xpEarned = results.reduce((sum, r) => sum + r.xp, 0);
  const weakMap = new Map<string, { id: string; label: string; errorType?: ErrorType }>();
  for (const r of results) {
    if (!r.correct && !weakMap.has(r.targetId)) {
      weakMap.set(r.targetId, { id: r.targetId, label: r.label, errorType: r.errorType });
    }
  }
  return {
    lessonIds,
    total,
    hits,
    accuracy: total === 0 ? 0 : Math.round((hits / total) * 100),
    xpEarned,
    weakItems: Array.from(weakMap.values()),
    date: todayISO(),
  };
}

export function addUserResource(state: BrainState, lessonId: string, resource: LessonResource): BrainState {
  const existing = state.userResources[lessonId] ?? [];
  return {
    ...state,
    userResources: {
      ...state.userResources,
      [lessonId]: [resource, ...existing],
    },
  };
}

export function removeUserResource(state: BrainState, lessonId: string, resourceId: string): BrainState {
  const existing = state.userResources[lessonId] ?? [];
  return {
    ...state,
    userResources: {
      ...state.userResources,
      [lessonId]: existing.filter((r) => r.id !== resourceId),
    },
  };
}

export function exportBrainJSON(state: BrainState): string {
  return JSON.stringify(
    {
      app: 'IC2 Master',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function importBrainJSON(raw: string): BrainState {
  const parsed = JSON.parse(raw) as { app?: string; data?: BrainState } | BrainState;
  const candidate = 'data' in parsed && parsed.data ? parsed.data : (parsed as BrainState);
  if (!candidate || typeof candidate.xp !== 'number' || typeof candidate.items !== 'object') {
    throw new Error('El archivo no tiene un formato válido de respaldo de IC2 Master.');
  }
  const base = createInitialBrainState();
  return {
    ...base,
    ...candidate,
    preferences: { ...base.preferences, ...(candidate.preferences ?? {}) },
  };
}
