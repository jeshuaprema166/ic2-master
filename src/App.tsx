import { useEffect, useMemo, useState } from 'react';
import {
  Home,
  BookMarked,
  RefreshCw,
  GraduationCap,
  HelpCircle,
  BarChart3,
  Sun,
  Moon,
  Download,
  Upload,
  Sparkles,
  Headphones,
  Brain,
  Layers,
  Type,
} from 'lucide-react';
import type { BlockId, BrainState, ErrorType, LessonResource } from './core/types';
import {
  addUserResource,
  exportBrainJSON,
  getLevelInfo,
  getPendingCountForLessons,
  importBrainJSON,
  loadBrainState,
  recordAnswer,
  removeUserResource,
  saveBrainState,
} from './core/brain';
import { buildContextualTutorPrompt, copyTextToClipboard } from './core/tutorBridge';
import { BLOCKS, getBlockById } from './data/blocks';
import { LESSONS, getLessonById } from './data';
import { LessonView } from './components/LessonView';
import { PracticeEngine } from './components/PracticeEngine';
import { FlashcardsSRS } from './components/FlashcardsSRS';

type View =
  | 'home'
  | 'modules'
  | 'practice'
  | 'listening'
  | 'exam'
  | 'flashcards'
  | 'guide'
  | 'stats';

export default function App() {
  const [brain, setBrain] = useState<BrainState>(() => loadBrainState());
  const [view, setView] = useState<View>('home');
  const [activeBlockId, setActiveBlockId] = useState<BlockId>('A');
  const [activeLessonId, setActiveLessonId] = useState<string>(brain.lastLessonId || 'l11');
  const [practiceLessonId, setPracticeLessonId] = useState<string | undefined>(undefined);
  const [flashcardLessonId, setFlashcardLessonId] = useState<string | undefined>(undefined);
  const [flashcardOnlyDue, setFlashcardOnlyDue] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);

  const activeBlock = getBlockById(activeBlockId);
  const activeLesson = getLessonById(activeLessonId) ?? LESSONS[0];
  const levelInfo = getLevelInfo(brain.xp);
  const pendingCount = useMemo(() => getPendingCountForLessons(brain, LESSONS), [brain]);
  const accuracy =
    brain.totalAttempts === 0 ? 0 : Math.round((brain.totalHits / brain.totalAttempts) * 100);
  const totalExercises = useMemo(
    () => LESSONS.reduce((sum, l) => sum + l.exercises.length, 0),
    []
  );

  useEffect(() => {
    saveBrainState(brain);
  }, [brain]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', brain.preferences.theme);
    document.documentElement.setAttribute('data-font', brain.preferences.fontSize);
    document.documentElement.style.setProperty('--accent', activeBlock.accentColor);
    document.documentElement.style.setProperty('--accent-soft', activeBlock.accentSoft);
  }, [brain.preferences.theme, brain.preferences.fontSize, activeBlock]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  const handleRecordAnswer = (params: {
    targetId: string;
    lessonId: string;
    category: 'vocab' | 'grammar' | 'notebooklm';
    label: string;
    correct: boolean;
    errorType?: ErrorType;
    xpGain?: number;
  }) => {
    setBrain((prev) => recordAnswer(prev, params));
  };

  const handleAddResource = (lessonId: string, resource: LessonResource) => {
    setBrain((prev) => addUserResource(prev, lessonId, resource));
  };

  const handleRemoveResource = (lessonId: string, resourceId: string) => {
    setBrain((prev) => removeUserResource(prev, lessonId, resourceId));
    showToast('Recurso eliminado.');
  };

  const handleExport = () => {
    const json = exportBrainJSON(brain);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ic2-master-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo .json descargado.');
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const restored = importBrainJSON(text);
      setBrain(restored);
      showToast('Progreso restaurado correctamente.');
    } catch {
      showToast('El archivo no es un respaldo válido de IC2 Master.');
    }
  };

  const handleTutorGlobal = async () => {
    const prompt = buildContextualTutorPrompt({ state: brain });
    const ok = await copyTextToClipboard(prompt);
    showToast(ok ? 'Prompt para tu Tutor IA copiado' : 'No se pudo copiar');
  };

  const openBlock = (blockId: BlockId) => {
    setActiveBlockId(blockId);
    const blk = getBlockById(blockId);
    setActiveLessonId(blk.lessonIds[0]);
    setView('modules');
  };

  const blockLessons = LESSONS.filter((l) => l.blockId === activeBlockId);

  return (
    <div className="app-shell">
      {toast && <div className="toast">{toast}</div>}

      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand" onClick={() => setView('home')}>
            <img src="./icon-512.jpg" alt="IC2 Master" className="brand-logo" />
            <div>
              <div className="brand-title">IC2 Master</div>
              <div className="brand-sub">Integrated Chinese Vol. 2 · L11–L20</div>
            </div>
          </div>

          <div className="topbar-actions">
            <span className="pill-xp">
              Nv {levelInfo.level} · {brain.xp} XP
            </span>
            <button
              className="icon-btn"
              title="Cambiar tamaño de letra"
              onClick={() =>
                setBrain((p) => ({
                  ...p,
                  preferences: {
                    ...p.preferences,
                    fontSize: p.preferences.fontSize === 'large' ? 'normal' : 'large',
                  },
                }))
              }
            >
              <Type size={18} />
            </button>
            <button
              className="icon-btn"
              title="Cambiar tema claro/oscuro"
              onClick={() =>
                setBrain((p) => ({
                  ...p,
                  preferences: {
                    ...p.preferences,
                    theme: p.preferences.theme === 'dark' ? 'light' : 'dark',
                  },
                }))
              }
            >
              {brain.preferences.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {view === 'home' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card">
              <div className="tile-header" style={{ flexWrap: 'wrap' }}>
                <div>
                  <h1 className="section-title">¡Bienvenido a IC2 Master!</h1>
                  <p className="muted">
                    Tu progreso, XP, SRS y recursos están unificados en los 3 bloques (100% offline).
                  </p>
                </div>
                <button className="btn btn-amber btn-sm" onClick={handleTutorGlobal}>
                  <Sparkles size={16} /> Tutor IA
                </button>
              </div>

              <div className="chip-row" style={{ marginTop: 14 }}>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    const l = getLessonById(brain.lastLessonId) ?? LESSONS[0];
                    setActiveBlockId(l.blockId);
                    setActiveLessonId(l.id);
                    setView('modules');
                  }}
                >
                  ▶ Continuar · L{activeLesson.number} ({activeLesson.titleEs})
                </button>
                {BLOCKS.map((b) => (
                  <button
                    key={b.id}
                    className="btn btn-secondary"
                    onClick={() => openBlock(b.id)}
                  >
                    {b.title} ({b.lessonRange})
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 16 }}>
                <div className="tile-header" style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                  <span>Nivel {levelInfo.level}</span>
                  <span className="muted">{levelInfo.toNext} XP para Nv {levelInfo.level + 1}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${levelInfo.percent}%` }} />
                </div>
              </div>

              <div className="grid-4" style={{ marginTop: 14 }}>
                <div className="stat-box">
                  <div className="stat-num">{brain.activeDays}</div>
                  <div className="stat-label">Días activos</div>
                </div>
                <div className="stat-box">
                  <div className="stat-num">{brain.currentCombo}</div>
                  <div className="stat-label">Combo</div>
                </div>
                <div className="stat-box">
                  <div className="stat-num">{brain.bestCombo}</div>
                  <div className="stat-label">Mejor combo</div>
                </div>
                <div className="stat-box">
                  <div className="stat-num">{accuracy}%</div>
                  <div className="stat-label">Precisión</div>
                </div>
              </div>
            </div>

            <div className="grid-2">
              <button
                className="tile"
                onClick={() => {
                  setPracticeLessonId(undefined);
                  setView('practice');
                }}
              >
                <div className="tile-header">
                  <Brain size={24} color="var(--accent)" />
                  <span className="badge">{totalExercises} ejercicios</span>
                </div>
                <strong style={{ fontSize: '1.08rem' }}>Práctica inteligente</strong>
                <span className="muted" style={{ fontSize: '0.88rem' }}>
                  Filtrable por lección, D1/D2/Gramática, dirección y nivel.
                </span>
              </button>

              <button
                className="tile"
                onClick={() => {
                  setPracticeLessonId(undefined);
                  setView('listening');
                }}
              >
                <div className="tile-header">
                  <Headphones size={24} color="var(--accent)" />
                  <span className="badge">zh-CN</span>
                </div>
                <strong style={{ fontSize: '1.08rem' }}>Modo escucha</strong>
                <span className="muted" style={{ fontSize: '0.88rem' }}>
                  Comprensión auditiva con velocidad ajustable.
                </span>
              </button>

              <button
                className="tile"
                onClick={() => {
                  setFlashcardLessonId(undefined);
                  setFlashcardOnlyDue(true);
                  setView('flashcards');
                }}
              >
                <div className="tile-header">
                  <Layers size={24} color="var(--accent)" />
                  <span className="badge badge-danger">{pendingCount} pendientes</span>
                </div>
                <strong style={{ fontSize: '1.08rem' }}>Flashcards SRS</strong>
                <span className="muted" style={{ fontSize: '0.88rem' }}>
                  Vocabulario, gramática y mazos de NotebookLM.
                </span>
              </button>

              <button
                className="tile"
                onClick={() => {
                  setPracticeLessonId(undefined);
                  setView('exam');
                }}
              >
                <div className="tile-header">
                  <GraduationCap size={24} color="var(--accent)" />
                  <span className="badge badge-amber">Temporizador</span>
                </div>
                <strong style={{ fontSize: '1.08rem' }}>Quiz personalizado</strong>
                <span className="muted" style={{ fontSize: '0.88rem' }}>
                  Combina lecciones, cantidad y dificultad a tu ritmo.
                </span>
              </button>
            </div>
          </div>
        )}

        {view === 'modules' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card">
              <div className="chip-row">
                {BLOCKS.map((b) => (
                  <button
                    key={b.id}
                    className={`chip ${activeBlockId === b.id ? 'active' : ''}`}
                    onClick={() => openBlock(b.id)}
                  >
                    {b.title} · {b.lessonRange}
                  </button>
                ))}
              </div>
              <p className="muted" style={{ marginTop: 10 }}>
                <strong>{activeBlock.title}:</strong> {activeBlock.subtitle}
                {activeBlock.bonusNote ? ` — ${activeBlock.bonusNote}` : ''}
              </p>

              <div className="grid-2" style={{ marginTop: 12 }}>
                {blockLessons.map((l) => (
                  <button
                    key={l.id}
                    className="tile"
                    style={{
                      borderColor: activeLessonId === l.id ? 'var(--accent)' : undefined,
                      background: activeLessonId === l.id ? 'var(--accent-soft)' : undefined,
                    }}
                    onClick={() => setActiveLessonId(l.id)}
                  >
                    <div className="tile-header">
                      <strong className="hanzi">
                        L{l.number}: {l.titleEs} ({l.titleZh})
                      </strong>
                      <span className={`badge ${l.status === 'ready' ? 'badge-success' : 'badge-amber'}`}>
                        {l.status === 'ready' ? 'Lista' : 'Pendiente'}
                      </span>
                    </div>
                    <span className="muted" style={{ fontSize: '0.84rem' }}>
                      {l.vocab.length} vocab · {l.grammar.length} gram · {l.exercises.length} ejerc.
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <LessonView
              lesson={activeLesson}
              brain={brain}
              onTogglePref={(key) =>
                setBrain((p) => ({
                  ...p,
                  preferences: { ...p.preferences, [key]: !p.preferences[key] },
                }))
              }
              onAddResource={handleAddResource}
              onRemoveResource={handleRemoveResource}
              onOpenPractice={(lid) => {
                setPracticeLessonId(lid);
                setView('practice');
              }}
              onOpenFlashcards={(lid) => {
                setFlashcardLessonId(lid);
                setFlashcardOnlyDue(false);
                setView('flashcards');
              }}
              onToast={showToast}
            />
          </div>
        )}

        {(view === 'practice' || view === 'listening' || view === 'exam') && (
          <PracticeEngine
            mode={view}
            lessons={LESSONS}
            brain={brain}
            defaultLessonId={practiceLessonId}
            onAnswer={handleRecordAnswer}
            onBack={() => setView('home')}
            onToast={showToast}
          />
        )}

        {view === 'flashcards' && (
          <FlashcardsSRS
            lessons={LESSONS}
            brain={brain}
            filterLessonId={flashcardLessonId}
            onlyDue={flashcardOnlyDue}
            onRate={handleRecordAnswer}
            onBack={() => setView('home')}
          />
        )}

        {view === 'guide' && (
          <div className="card">
            <h1 className="section-title">Guía y Respaldo Offline</h1>
            <p className="muted" style={{ marginTop: 6 }}>
              IC2 Master funciona sin Internet en tu tablet Android. Todo tu historial vive en un único almacén local unificado.
            </p>
            <hr className="divider" />
            <h3>Velocidad de audio (zh-CN)</h3>
            <div className="chip-row">
              {[0.75, 0.9, 1.0, 1.25].map((rate) => (
                <button
                  key={rate}
                  className={`chip ${brain.preferences.speechRate === rate ? 'active' : ''}`}
                  onClick={() =>
                    setBrain((p) => ({ ...p, preferences: { ...p.preferences, speechRate: rate } }))
                  }
                >
                  {rate}x
                </button>
              ))}
            </div>
            <hr className="divider" />
            <h3>Seguridad de tu progreso (.json)</h3>
            <p className="muted" style={{ fontSize: '0.9rem', marginTop: 4 }}>
              Guarda una copia periódica para no perder tu historial ni tus recursos si cambias de tablet o limpias el navegador.
            </p>
            <div className="grid-2" style={{ marginTop: 12 }}>
              <button className="btn btn-primary" onClick={handleExport}>
                <Download size={18} /> Exportar respaldo (.json)
              </button>
              <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                <Upload size={18} /> Importar respaldo (.json)
                <input
                  type="file"
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImport(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <hr className="divider" />
            <h3>Regla de ejercicios de Vol. 2</h3>
            <p className="muted" style={{ marginTop: 4 }}>
              Cada lección completa incluye exactamente <strong>81 ejercicios</strong>: 27 por nivel (Básico, Intermedio y Avanzado), divididos en <strong>9 de Diálogo 1 + 9 de Diálogo 2 + 9 de Gramática</strong>, con <strong>3 ZH→ES + 3 ES→ZH + 3 Contexto/Escucha</strong> en cada grupo.
            </p>
          </div>
        )}

        {view === 'stats' && (
          <div className="card">
            <h1 className="section-title">Estadísticas globales (L11–L20)</h1>
            <div className="grid-4" style={{ marginTop: 14 }}>
              <div className="stat-box">
                <div className="stat-num">{brain.totalAttempts}</div>
                <div className="stat-label">Intentos</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">{brain.totalHits}</div>
                <div className="stat-label">Aciertos</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">{accuracy}%</div>
                <div className="stat-label">Precisión</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">{Object.keys(brain.items).length}</div>
                <div className="stat-label">Ítems vistos</div>
              </div>
            </div>

            <hr className="divider" />
            <h3>Fallos recientes para reforzar</h3>
            {brain.recentMistakes.length === 0 ? (
              <p className="muted" style={{ marginTop: 6 }}>
                Aún no hay fallos registrados. ¡Sigue practicando!
              </p>
            ) : (
              <div className="chip-row" style={{ marginTop: 8 }}>
                {brain.recentMistakes.slice(0, 12).map((m) => (
                  <span key={`${m.targetId}-${m.timestamp}`} className="badge badge-danger hanzi">
                    {m.label} ({m.errorType})
                  </span>
                ))}
              </div>
            )}
            <button className="btn btn-amber" style={{ marginTop: 16 }} onClick={handleTutorGlobal}>
              <Sparkles size={18} /> Copiar prompt para mi Tutor IA
            </button>
          </div>
        )}
      </main>

      <nav className="bottom-nav">
        <div className="bottom-nav-inner">
          {[
            { id: 'home', label: 'Inicio', icon: Home },
            { id: 'modules', label: 'Módulos', icon: BookMarked },
            { id: 'flashcards', label: 'Repaso', icon: RefreshCw },
            { id: 'exam', label: 'Examen', icon: GraduationCap },
            { id: 'guide', label: 'Guía', icon: HelpCircle },
            { id: 'stats', label: 'Stats', icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => {
                  if (item.id === 'flashcards') {
                    setFlashcardLessonId(undefined);
                    setFlashcardOnlyDue(true);
                  }
                  setView(item.id as View);
                }}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
