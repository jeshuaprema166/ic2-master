import { useMemo, useState } from 'react';
import { Volume2, Eye, ArrowLeft, CheckCircle2, RotateCcw } from 'lucide-react';
import type { BrainState, LessonData } from '../core/types';
import { todayISO } from '../core/brain';
import { speakChinese } from '../core/speech';

interface CardEntry {
  id: string;
  lessonId: string;
  category: 'vocab' | 'grammar' | 'notebooklm';
  badge: string;
  front: string;
  pinyin?: string;
  back: string;
  note?: string;
}

interface FlashcardsSRSProps {
  lessons: LessonData[];
  brain: BrainState;
  filterLessonId?: string;
  onlyDue?: boolean;
  onRate: (params: {
    targetId: string;
    lessonId: string;
    category: 'vocab' | 'grammar' | 'notebooklm';
    label: string;
    correct: boolean;
  }) => void;
  onBack: () => void;
}

export function FlashcardsSRS({
  lessons,
  brain,
  filterLessonId,
  onlyDue = false,
  onRate,
  onBack,
}: FlashcardsSRSProps) {
  const today = todayISO();
  const deck = useMemo<CardEntry[]>(() => {
    const out: CardEntry[] = [];
    for (const lesson of lessons) {
      if (filterLessonId && lesson.id !== filterLessonId) continue;
      for (const v of lesson.vocab) {
        out.push({
          id: v.id,
          lessonId: lesson.id,
          category: 'vocab',
          badge: `Vocab · L${lesson.number}`,
          front: v.hanzi,
          pinyin: v.pinyin,
          back: v.meaning,
          note: v.exampleHanzi ? `${v.exampleHanzi} — ${v.exampleMeaning}` : undefined,
        });
      }
      for (const g of lesson.grammar) {
        out.push({
          id: g.id,
          lessonId: lesson.id,
          category: 'grammar',
          badge: `Gramática · L${lesson.number}`,
          front: g.pattern,
          back: g.title,
          note: g.explanation,
        });
      }
      const userRes = brain.userResources[lesson.id] ?? [];
      for (const r of userRes) {
        if (r.cards) {
          for (const c of r.cards) {
            out.push({
              id: c.id,
              lessonId: lesson.id,
              category: 'notebooklm',
              badge: `NotebookLM · L${lesson.number}`,
              front: c.front,
              pinyin: c.pinyin,
              back: c.back,
              note: c.note,
            });
          }
        }
      }
    }

    if (!onlyDue) return out;
    return out.filter((c) => {
      const mem = brain.items[c.id];
      return !mem || mem.nextReview <= today;
    });
  }, [lessons, brain.items, brain.userResources, filterLessonId, onlyDue, today]);

  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const card = deck[index];

  if (!card) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <CheckCircle2 size={44} color="var(--success)" style={{ marginBottom: 10 }} />
        <h2 className="section-title">¡Todo al día!</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          No tienes flashcards pendientes en este filtro por ahora.
        </p>
        <button className="btn btn-primary" style={{ marginTop: 18 }} onClick={onBack}>
          <ArrowLeft size={18} /> Volver
        </button>
      </div>
    );
  }

  const handleRate = (correct: boolean) => {
    onRate({
      targetId: card.id,
      lessonId: card.lessonId,
      category: card.category,
      label: card.front,
      correct,
    });
    setRevealed(false);
    setIndex((i) => (i + 1 >= deck.length ? 0 : i + 1));
  };

  return (
    <div>
      <div className="tile-header" style={{ marginBottom: 12 }}>
        <h1 className="section-title">
          {onlyDue ? '🔁 Repaso Inteligente de Hoy' : '🗂️ Flashcards SRS'}
        </h1>
        <span className="badge badge-amber">
          {index + 1} / {deck.length}
        </span>
      </div>

      <div className="flashcard" onClick={() => setRevealed((r) => !r)}>
        <span className="badge" style={{ marginBottom: 14 }}>
          {card.badge}
        </span>
        <div className="flashcard-front hanzi">{card.front}</div>
        {!revealed ? (
          <p className="muted" style={{ marginTop: 16 }}>
            Toca la tarjeta para revelar
          </p>
        ) : (
          <div style={{ marginTop: 8 }}>
            {card.pinyin && <div className="flashcard-pinyin">{card.pinyin}</div>}
            <div className="flashcard-meaning">{card.back}</div>
            {card.note && (
              <p className="muted hanzi" style={{ marginTop: 10, maxWidth: 520, fontSize: '0.94rem' }}>
                {card.note}
              </p>
            )}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
        <button className="btn btn-secondary" onClick={() => speakChinese(card.front, brain.preferences.speechRate)}>
          <Volume2 size={18} /> Escuchar
        </button>
        <button className="btn btn-primary" onClick={() => setRevealed((r) => !r)}>
          <Eye size={18} /> {revealed ? 'Ocultar' : 'Revelar'}
        </button>
      </div>

      {revealed && (
        <div className="grid-2" style={{ marginTop: 14 }}>
          <button className="btn btn-danger" onClick={() => handleRate(false)}>
            <RotateCcw size={18} /> Repasar hoy (fallé)
          </button>
          <button className="btn btn-primary" onClick={() => handleRate(true)}>
            <CheckCircle2 size={18} /> La recordé bien
          </button>
        </div>
      )}

      <button className="btn btn-secondary" style={{ width: '100%', marginTop: 16 }} onClick={onBack}>
        <ArrowLeft size={18} /> Volver
      </button>
    </div>
  );
}
