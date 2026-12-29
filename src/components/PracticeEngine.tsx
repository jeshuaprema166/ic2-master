import { useEffect, useMemo, useState } from 'react';
import { Volume2, Clock, Sparkles, ArrowLeft, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import type {
  BrainState,
  DifficultyLevel,
  ErrorType,
  ExerciseDirection,
  ExerciseItem,
  ExercisePart,
  LessonData,
  PracticeConfig,
  SessionSummary,
} from '../core/types';
import { buildSessionSummary } from '../core/brain';
import { speakChinese } from '../core/speech';
import { buildContextualTutorPrompt, copyTextToClipboard } from '../core/tutorBridge';

interface PracticeEngineProps {
  mode: 'practice' | 'listening' | 'exam';
  lessons: LessonData[];
  brain: BrainState;
  defaultLessonId?: string;
  onAnswer: (params: {
    targetId: string;
    lessonId: string;
    category: 'vocab' | 'grammar';
    label: string;
    correct: boolean;
    errorType: ErrorType;
    xpGain: number;
  }) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export function PracticeEngine({
  mode,
  lessons,
  brain,
  defaultLessonId,
  onAnswer,
  onBack,
  onToast,
}: PracticeEngineProps) {
  const readyLessons = useMemo(() => lessons.filter((l) => l.status === 'ready'), [lessons]);

  const [config, setConfig] = useState<PracticeConfig>({
    mode,
    lessonIds: defaultLessonId ? [defaultLessonId] : readyLessons.map((l) => l.id),
    part: 'all',
    direction: mode === 'listening' ? 'context' : 'all',
    level: 'all',
    questionCount: 15,
    timerEnabled: mode === 'exam',
  });

  const [sessionItems, setSessionItems] = useState<ExerciseItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [orderedTokens, setOrderedTokens] = useState<string[]>([]);
  const [results, setResults] = useState<
    Array<{ targetId: string; label: string; correct: boolean; errorType?: ErrorType; xp: number }>
  >([]);
  const [timeLeft, setTimeLeft] = useState(60);
  const [summary, setSummary] = useState<SessionSummary | null>(null);

  const availablePool = useMemo(() => {
    const selectedIds = new Set(config.lessonIds);
    return lessons
      .filter((l) => selectedIds.has(l.id))
      .flatMap((l) => l.exercises)
      .filter((ex) => {
        if (config.part !== 'all' && ex.part !== config.part) return false;
        if (config.level !== 'all' && ex.level !== config.level) return false;
        if (mode === 'listening') {
          return ex.type === 'listen' || Boolean(ex.audioText);
        }
        if (config.direction !== 'all' && ex.direction !== config.direction) return false;
        return true;
      });
  }, [lessons, config, mode]);

  const currentItem = sessionItems?.[index] ?? null;

  useEffect(() => {
    if (!sessionItems || !currentItem || selected !== null || !config.timerEnabled || summary) return;
    setTimeLeft(60);
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          handleSubmitAnswer('__TIMEOUT__');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, sessionItems, selected, config.timerEnabled, summary]);

  const startSession = () => {
    const shuffled = [...availablePool].sort(() => Math.random() - 0.5);
    const sliced = config.questionCount === 'all' ? shuffled : shuffled.slice(0, config.questionCount);
    if (sliced.length === 0) {
      onToast('No hay ejercicios disponibles con esos filtros.');
      return;
    }
    setSessionItems(sliced);
    setIndex(0);
    setSelected(null);
    setOrderedTokens([]);
    setResults([]);
    setSummary(null);
  };

  const handleSubmitAnswer = (chosen: string) => {
    if (!currentItem || selected !== null) return;
    const isCorrect =
      currentItem.type === 'order'
        ? orderedTokens.join(' ').trim() === currentItem.answer.trim()
        : chosen === currentItem.answer;

    setSelected(chosen);
    const errorType: ErrorType =
      currentItem.type === 'listen'
        ? 'listening'
        : currentItem.part === 'grammar'
        ? 'grammar'
        : currentItem.direction === 'es-zh'
        ? 'hanzi'
        : 'meaning';

    const xpGain = currentItem.level === 'advanced' ? 18 : currentItem.level === 'intermediate' ? 14 : 10;
    const label = currentItem.audioText ?? currentItem.prompt.slice(0, 32);

    onAnswer({
      targetId: currentItem.targetId,
      lessonId: currentItem.lessonId,
      category: currentItem.part === 'grammar' ? 'grammar' : 'vocab',
      label,
      correct: isCorrect,
      errorType,
      xpGain,
    });

    setResults((prev) => [
      ...prev,
      { targetId: currentItem.targetId, label, correct: isCorrect, errorType, xp: isCorrect ? xpGain : 2 },
    ]);
  };

  const nextQuestion = () => {
    if (!sessionItems) return;
    if (index + 1 >= sessionItems.length) {
      setSummary(buildSessionSummary(config.lessonIds, results));
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
    setOrderedTokens([]);
  };

  const toggleLesson = (id: string) => {
    setConfig((prev) => {
      const exists = prev.lessonIds.includes(id);
      const next = exists ? prev.lessonIds.filter((x) => x !== id) : [...prev.lessonIds, id];
      return { ...prev, lessonIds: next };
    });
  };

  const handleCopyTutorPrompt = async () => {
    const prompt = buildContextualTutorPrompt({
      state: brain,
      sessionSummary: summary,
      lessonId: config.lessonIds.length === 1 ? config.lessonIds[0] : undefined,
    });
    const ok = await copyTextToClipboard(prompt);
    onToast(ok ? 'Prompt para tu Tutor IA copiado al portapapeles' : 'No se pudo copiar el prompt');
  };

  const titleMap = {
    practice: '🧠 Práctica Inteligente',
    listening: '🎧 Modo Escucha (zh-CN)',
    exam: '🎯 Quiz / Examen Personalizado',
  };

  // Summary / Automatic Diagnosis view
  if (summary) {
    return (
      <div className="card">
        <div className="tile-header">
          <h2 className="section-title">Diagnóstico de la sesión</h2>
          <span className="badge badge-success">+{summary.xpEarned} XP</span>
        </div>
        <div className="grid-3" style={{ marginTop: 14 }}>
          <div className="stat-box">
            <div className="stat-num">{summary.accuracy}%</div>
            <div className="stat-label">Precisión</div>
          </div>
          <div className="stat-box">
            <div className="stat-num">
              {summary.hits}/{summary.total}
            </div>
            <div className="stat-label">Aciertos</div>
          </div>
          <div className="stat-box">
            <div className="stat-num">{summary.weakItems.length}</div>
            <div className="stat-label">Por reforzar</div>
          </div>
        </div>

        <hr className="divider" />
        <p style={{ fontWeight: 700, marginBottom: 8 }}>
          {summary.weakItems.length === 0
            ? '¡Excelente dominio! No quedaron puntos débiles en esta sesión.'
            : 'Puntos detectados para tu próximo repaso inteligente:'}
        </p>
        {summary.weakItems.length > 0 && (
          <div className="chip-row" style={{ marginBottom: 14 }}>
            {summary.weakItems.map((w) => (
              <span key={w.id} className="badge badge-danger hanzi">
                {w.label}
              </span>
            ))}
          </div>
        )}

        <div className="grid-2" style={{ marginTop: 14 }}>
          <button className="btn btn-amber" onClick={handleCopyTutorPrompt}>
            <Sparkles size={18} /> Pedir Práctica a mi Tutor IA
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              setSessionItems(null);
              setSummary(null);
            }}
          >
            <RotateCcw size={18} /> Nueva sesión
          </button>
        </div>
        <button className="btn btn-secondary" style={{ width: '100%', marginTop: 10 }} onClick={onBack}>
          <ArrowLeft size={18} /> Volver
        </button>
      </div>
    );
  }

  // Active Quiz / Practice view
  if (sessionItems && currentItem) {
    const pct = Math.round(((index + 1) / sessionItems.length) * 100);
    const isCorrect =
      selected !== null &&
      (currentItem.type === 'order'
        ? orderedTokens.join(' ').trim() === currentItem.answer.trim()
        : selected === currentItem.answer);

    return (
      <div className="card">
        <div className="tile-header">
          <span className="badge">
            Pregunta {index + 1} de {sessionItems.length}
          </span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="badge badge-amber">
              {currentItem.level === 'basic'
                ? 'Básico'
                : currentItem.level === 'intermediate'
                ? 'Intermedio'
                : 'Avanzado'}
            </span>
            {config.timerEnabled && (
              <span className={`badge ${timeLeft < 15 ? 'badge-danger' : ''}`}>
                <Clock size={14} style={{ marginRight: 4 }} /> {timeLeft}s
              </span>
            )}
          </div>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <p style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: 18 }} className="hanzi">
          {currentItem.prompt}
        </p>
        {currentItem.hint && <p className="muted" style={{ marginTop: 4 }}>Pista: {currentItem.hint}</p>}

        {currentItem.audioText && (
          <button
            className="btn btn-outline btn-sm"
            style={{ marginTop: 12 }}
            onClick={() => speakChinese(currentItem.audioText!, brain.preferences.speechRate)}
          >
            <Volume2 size={18} /> Escuchar audio (zh-CN)
          </button>
        )}

        {currentItem.type === 'order' && currentItem.tokens ? (
          <div style={{ marginTop: 14 }}>
            <div
              className="stat-box hanzi"
              style={{ minHeight: 58, fontSize: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}
            >
              {orderedTokens.length === 0 ? (
                <span className="muted" style={{ fontSize: '0.92rem' }}>
                  Toca las piezas en el orden correcto
                </span>
              ) : (
                orderedTokens.map((tk, i) => (
                  <button
                    key={`${tk}-${i}`}
                    className="chip active hanzi"
                    disabled={selected !== null}
                    onClick={() => setOrderedTokens((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    {tk}
                  </button>
                ))
              )}
            </div>
            <div className="chip-row">
              {currentItem.tokens
                .filter((tk) => orderedTokens.filter((x) => x === tk).length < currentItem.tokens!.filter((x) => x === tk).length)
                .map((tk, i) => (
                  <button
                    key={`pool-${tk}-${i}`}
                    className="chip hanzi"
                    disabled={selected !== null}
                    onClick={() => setOrderedTokens((prev) => [...prev, tk])}
                  >
                    {tk}
                  </button>
                ))}
            </div>
            {selected === null && (
              <button
                className="btn btn-primary"
                style={{ width: '100%', marginTop: 14 }}
                disabled={orderedTokens.length !== currentItem.tokens.length}
                onClick={() => handleSubmitAnswer(orderedTokens.join(' '))}
              >
                Comprobar orden
              </button>
            )}
          </div>
        ) : (
          <div style={{ marginTop: 12 }}>
            {(currentItem.options ?? []).map((opt) => {
              let cls = 'option-btn hanzi';
              if (selected !== null) {
                if (opt === currentItem.answer) cls += ' correct';
                else if (opt === selected) cls += ' wrong';
              }
              return (
                <button
                  key={opt}
                  className={cls}
                  disabled={selected !== null}
                  onClick={() => handleSubmitAnswer(opt)}
                >
                  <span>{opt}</span>
                  {selected !== null && opt === currentItem.answer && <CheckCircle2 size={20} />}
                  {selected !== null && opt === selected && opt !== currentItem.answer && <XCircle size={20} />}
                </button>
              );
            })}
          </div>
        )}

        {selected !== null && (
          <div
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 12,
              background: isCorrect ? 'var(--success-soft)' : 'var(--danger-soft)',
              color: isCorrect ? 'var(--success)' : 'var(--danger)',
            }}
          >
            <strong>{isCorrect ? '¡Muy bien! ' : 'Para recordar: '}</strong>
            <span className="hanzi">{currentItem.explanation}</span>
          </div>
        )}

        <div className="grid-2" style={{ marginTop: 16 }}>
          <button
            className="btn btn-secondary"
            onClick={() => {
              setSessionItems(null);
              setSelected(null);
            }}
          >
            <ArrowLeft size={18} /> Cambiar filtros
          </button>
          <button className="btn btn-primary" disabled={selected === null} onClick={nextQuestion}>
            {index + 1 >= sessionItems.length ? 'Ver diagnóstico' : 'Siguiente pregunta →'}
          </button>
        </div>
      </div>
    );
  }

  // Filter / Setup view (matches user's IC1M screenshots + D1/D2/Grammar & Direction filters)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <h1 className="section-title">{titleMap[mode]}</h1>
        <p className="muted">{availablePool.length} ejercicios disponibles con tus filtros actuales (regla 81/lección).</p>
      </div>

      <div className="card">
        <div className="tile-header">
          <strong>1. Selector de lecciones</strong>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setConfig((p) => ({ ...p, lessonIds: readyLessons.map((l) => l.id) }))}
          >
            Todas listas
          </button>
        </div>
        <div className="chip-row">
          {lessons.map((l) => (
            <button
              key={l.id}
              className={`chip ${config.lessonIds.includes(l.id) ? 'active' : ''}`}
              disabled={l.status === 'skeleton'}
              onClick={() => toggleLesson(l.id)}
              title={l.status === 'skeleton' ? 'Pendiente de cargar desde NotebookLM' : l.titleEs}
            >
              L{l.number}: {l.titleEs} {l.status === 'skeleton' ? '· pronto' : ''}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <strong>2. Alcance y Dirección</strong>
        <div className="chip-row">
          {(['all', 'd1', 'd2', 'grammar'] as Array<'all' | ExercisePart>).map((p) => (
            <button
              key={p}
              className={`chip ${config.part === p ? 'active' : ''}`}
              onClick={() => setConfig((prev) => ({ ...prev, part: p }))}
            >
              {p === 'all' ? 'Todo' : p === 'd1' ? 'Diálogo 1' : p === 'd2' ? 'Diálogo 2' : 'Solo Gramática'}
            </button>
          ))}
        </div>
        {mode !== 'listening' && (
          <div className="chip-row">
            {(['all', 'zh-es', 'es-zh', 'context'] as Array<'all' | ExerciseDirection>).map((d) => (
              <button
                key={d}
                className={`chip ${config.direction === d ? 'active' : ''}`}
                onClick={() => setConfig((prev) => ({ ...prev, direction: d }))}
              >
                {d === 'all' ? 'Ambas + Contexto' : d === 'zh-es' ? 'ZH → ES' : d === 'es-zh' ? 'ES → ZH' : 'Contexto / Escucha'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <strong>3. Número de preguntas y Dificultad</strong>
        <div className="chip-row">
          {([10, 15, 20, 30, 'all'] as const).map((n) => (
            <button
              key={String(n)}
              className={`chip ${config.questionCount === n ? 'active' : ''}`}
              onClick={() => setConfig((prev) => ({ ...prev, questionCount: n }))}
            >
              {n === 'all' ? 'Todas' : n}
            </button>
          ))}
        </div>
        <div className="chip-row">
          {(['basic', 'intermediate', 'advanced', 'all'] as Array<'all' | DifficultyLevel>).map((lv) => (
            <button
              key={lv}
              className={`chip ${config.level === lv ? 'active' : ''}`}
              onClick={() => setConfig((prev) => ({ ...prev, level: lv }))}
            >
              {lv === 'basic' ? 'Básico' : lv === 'intermediate' ? 'Intermedio' : lv === 'advanced' ? 'Avanzado' : 'Mixto (incluir)'}
            </button>
          ))}
        </div>
      </div>

      {mode === 'exam' && (
        <div className="card">
          <div className="tile-header">
            <div>
              <strong>4. Temporizador</strong>
              <p className="muted" style={{ fontSize: '0.88rem' }}>
                1 minuto por pregunta
              </p>
            </div>
            <button
              className={`btn btn-sm ${config.timerEnabled ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setConfig((prev) => ({ ...prev, timerEnabled: !prev.timerEnabled }))}
            >
              {config.timerEnabled ? 'Activado' : 'Desactivado'}
            </button>
          </div>
        </div>
      )}

      <button className="btn btn-primary" style={{ width: '100%' }} onClick={startSession}>
        ▶ Iniciar ({availablePool.length} disponibles)
      </button>
      <button className="btn btn-secondary" style={{ width: '100%' }} onClick={onBack}>
        <ArrowLeft size={18} /> Volver al inicio
      </button>
    </div>
  );
}
