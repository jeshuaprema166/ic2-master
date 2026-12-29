import { useState } from 'react';
import {
  Volume2,
  Square,
  Eye,
  EyeOff,
  ExternalLink,
  Trash2,
  Upload,
  Plus,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import type { BrainState, LessonData, LessonResource, NotebookLMCard } from '../core/types';
import { speakChinese, speakDialogueSequence, stopSpeech } from '../core/speech';
import { buildContextualTutorPrompt, copyTextToClipboard } from '../core/tutorBridge';

type LessonTab = 'd1' | 'd2' | 'vocab' | 'grammar' | 'practice' | 'culture' | 'flashcards' | 'resources';

interface LessonViewProps {
  lesson: LessonData;
  brain: BrainState;
  onTogglePref: (key: 'showPinyin' | 'showTranslation') => void;
  onAddResource: (lessonId: string, resource: LessonResource) => void;
  onRemoveResource: (lessonId: string, resourceId: string) => void;
  onOpenPractice: (lessonId: string) => void;
  onOpenFlashcards: (lessonId: string) => void;
  onToast: (msg: string) => void;
}

export function LessonView({
  lesson,
  brain,
  onTogglePref,
  onAddResource,
  onRemoveResource,
  onOpenPractice,
  onOpenFlashcards,
  onToast,
}: LessonViewProps) {
  const [tab, setTab] = useState<LessonTab>('d1');
  const [speakingLineId, setSpeakingLineId] = useState<string | null>(null);
  const [resTitle, setResTitle] = useState('');
  const [resType, setResType] = useState<LessonResource['type']>('pdf');
  const [resUrl, setResUrl] = useState('');

  const allResources = [...(brain.userResources[lesson.id] ?? []), ...lesson.resources];

  const handlePlayAll = (lines: Array<{ id: string; hanzi: string }>) => {
    if (speakingLineId) {
      stopSpeech();
      setSpeakingLineId(null);
      return;
    }
    speakDialogueSequence(lines, brain.preferences.speechRate, (lineId) => setSpeakingLineId(lineId));
  };

  const handleAddLink = () => {
    if (!resTitle.trim()) {
      onToast('Escribe un título para el recurso.');
      return;
    }
    const resource: LessonResource = {
      id: `res_${Date.now()}`,
      title: resTitle.trim(),
      type: resType,
      url: resUrl.trim() || undefined,
      addedAt: new Date().toISOString(),
      isUserAdded: true,
    };
    onAddResource(lesson.id, resource);
    setResTitle('');
    setResUrl('');
    onToast('Recurso guardado en tu dispositivo.');
  };

  const handleUploadNotebookLM = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawCards: Array<Record<string, unknown>> = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.cards)
        ? parsed.cards
        : Array.isArray(parsed.flashcards)
        ? parsed.flashcards
        : [];
      const cards: NotebookLMCard[] = rawCards.map((c, idx) => ({
        id: `${lesson.id}_nlm_${Date.now()}_${idx}`,
        front: String(c.front ?? c.question ?? c.term ?? c.hanzi ?? `Tarjeta ${idx + 1}`),
        back: String(c.back ?? c.answer ?? c.definition ?? c.meaning ?? ''),
        pinyin: c.pinyin ? String(c.pinyin) : undefined,
        note: c.note ? String(c.note) : undefined,
      }));
      if (cards.length === 0) {
        onToast('El archivo JSON no contiene tarjetas reconocibles.');
        return;
      }
      onAddResource(lesson.id, {
        id: `nlm_${Date.now()}`,
        title: resTitle.trim() || file.name.replace(/\.json$/i, ''),
        type: 'notebooklm-json',
        cards,
        addedAt: new Date().toISOString(),
        isUserAdded: true,
      });
      setResTitle('');
      onToast(`Mazo importado: ${cards.length} flashcards listas en SRS.`);
    } catch {
      onToast('No se pudo leer el archivo JSON de NotebookLM.');
    }
  };

  const handleCopyTutor = async () => {
    const prompt = buildContextualTutorPrompt({
      state: brain,
      lessonId: lesson.id,
      lessonTitle: `L${lesson.number}: ${lesson.titleEs} (${lesson.titleZh})`,
    });
    const ok = await copyTextToClipboard(prompt);
    onToast(ok ? 'Prompt contextual copiado para tu Tutor IA' : 'No se pudo copiar');
  };

  const tabs: Array<{ id: LessonTab; label: string }> = [
    { id: 'd1', label: lesson.dialogue1.kind === 'narrative' ? '📖 Narrativa 1' : '📖 Diálogo 1' },
    { id: 'd2', label: '📄 Parte 2' },
    { id: 'vocab', label: `📚 Vocab (${lesson.vocab.length})` },
    { id: 'grammar', label: `✍️ Gramática (${lesson.grammar.length})` },
    { id: 'practice', label: `🎯 Práctica (${lesson.exercises.length})` },
    { id: 'culture', label: '🏮 Cultura + Extras' },
    { id: 'flashcards', label: '🗂️ Flashcards' },
    { id: 'resources', label: `📎 Recursos (${allResources.length})` },
  ];

  const renderDialogue = (part: LessonData['dialogue1']) => (
    <div>
      <div className="chip-row" style={{ marginBottom: 12 }}>
        <button className="btn btn-primary btn-sm" onClick={() => handlePlayAll(part.lines)} disabled={part.lines.length === 0}>
          {speakingLineId ? <Square size={16} /> : <Volume2 size={16} />}
          {speakingLineId ? 'Detener' : 'Escuchar todo'}
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => onTogglePref('showPinyin')}>
          {brain.preferences.showPinyin ? <EyeOff size={16} /> : <Eye size={16} />}
          {brain.preferences.showPinyin ? 'Ocultar Pinyin' : 'Mostrar Pinyin'}
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => onTogglePref('showTranslation')}>
          {brain.preferences.showTranslation ? <EyeOff size={16} /> : <Eye size={16} />}
          {brain.preferences.showTranslation ? 'Ocultar traducción' : 'Mostrar traducción'}
        </button>
      </div>

      <h3 style={{ fontWeight: 800, fontSize: '1.08rem' }}>{part.title}</h3>
      <p className="muted" style={{ fontSize: '0.9rem' }}>
        {part.context ?? part.subtitle}
      </p>

      {part.lines.length === 0 ? (
        <div className="stat-box" style={{ marginTop: 14, textAlign: 'left', padding: 18 }}>
          <strong>Contenido pendiente de carga</strong>
          <p className="muted" style={{ marginTop: 4 }}>
            Cuando exportes esta lección desde tu cuaderno de NotebookLM de Vol. 2, aquí aparecerán el diálogo, vocabulario, gramática y sus 81 ejercicios.
          </p>
        </div>
      ) : (
        part.lines.map((line) => (
          <div key={line.id} className={`dialogue-line ${speakingLineId === line.id ? 'speaking' : ''}`}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--amber)' }}>
                {line.speaker} {brain.preferences.showPinyin && line.speakerPinyin ? `(${line.speakerPinyin})` : ''}
              </div>
              <div className="line-hanzi hanzi">{line.hanzi}</div>
              {brain.preferences.showPinyin && <div className="line-pinyin">{line.pinyin}</div>}
              {brain.preferences.showTranslation && <div className="line-trans">{line.translation}</div>}
            </div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => speakChinese(line.hanzi, brain.preferences.speechRate)}
            >
              <Volume2 size={16} /> Escuchar
            </button>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="card">
      <div className="tile-header">
        <div>
          <h2 className="section-title hanzi">
            Lección {lesson.number}: {lesson.titleEs} · {lesson.titleZh}
          </h2>
          <p className="muted" style={{ fontSize: '0.92rem' }}>
            {lesson.titlePinyin} · {lesson.mission}
          </p>
        </div>
        <button className="btn btn-amber btn-sm" onClick={handleCopyTutor}>
          <Sparkles size={16} /> Tutor IA
        </button>
      </div>

      <div className="chip-row" style={{ marginTop: 14, marginBottom: 16 }}>
        {tabs.map((t) => (
          <button key={t.id} className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'd1' && renderDialogue(lesson.dialogue1)}
      {tab === 'd2' && renderDialogue(lesson.dialogue2)}

      {tab === 'vocab' && (
        <div>
          {lesson.vocab.length === 0 ? (
            <p className="muted">Aún no se ha cargado vocabulario para esta lección.</p>
          ) : (
            <div className="grid-2">
              {lesson.vocab.map((v) => (
                <div key={v.id} className="stat-box" style={{ textAlign: 'left', padding: 14 }}>
                  <div className="tile-header">
                    <span className="hanzi" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {v.hanzi}
                    </span>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => speakChinese(v.hanzi, brain.preferences.speechRate)}
                    >
                      <Volume2 size={15} />
                    </button>
                  </div>
                  {brain.preferences.showPinyin && (
                    <div style={{ color: 'var(--accent)', fontWeight: 700 }}>{v.pinyin}</div>
                  )}
                  <div style={{ fontWeight: 600, marginTop: 2 }}>{v.meaning}</div>
                  <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                    {v.pos} · {v.part === 'd1' ? 'Diálogo 1' : 'Diálogo 2'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'grammar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {lesson.grammar.length === 0 ? (
            <p className="muted">Aún no se han cargado puntos gramaticales para esta lección.</p>
          ) : (
            lesson.grammar.map((g) => (
              <div key={g.id} className="stat-box" style={{ textAlign: 'left', padding: 16 }}>
                <span className="badge">{g.part === 'd1' ? 'Diálogo 1' : 'Diálogo 2'}</span>
                <h3 style={{ marginTop: 6, fontSize: '1.08rem' }}>{g.title}</h3>
                <div className="hanzi" style={{ color: 'var(--accent)', fontWeight: 700, marginTop: 2 }}>
                  {g.pattern}
                </div>
                <p className="muted" style={{ marginTop: 6 }}>
                  {g.explanation}
                </p>
                {g.examples.map((ex, i) => (
                  <div key={i} style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                    <div className="tile-header">
                      <span className="hanzi" style={{ fontWeight: 700 }}>
                        {ex.hanzi}
                      </span>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => speakChinese(ex.hanzi, brain.preferences.speechRate)}
                      >
                        <Volume2 size={15} />
                      </button>
                    </div>
                    {brain.preferences.showPinyin && <div className="line-pinyin">{ex.pinyin}</div>}
                    <div className="line-trans">{ex.meaning}</div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'practice' && (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <BookOpen size={36} color="var(--accent)" />
          <h3 style={{ marginTop: 8 }}>Banco de {lesson.exercises.length} ejercicios</h3>
          <p className="muted" style={{ marginTop: 6 }}>
            3 niveles × 27 ejercicios (9 D1 + 9 D2 + 9 Gramática), con 3 ZH→ES, 3 ES→ZH y 3 Contexto/Escucha.
          </p>
          <button
            className="btn btn-primary"
            style={{ marginTop: 14 }}
            disabled={lesson.exercises.length === 0}
            onClick={() => onOpenPractice(lesson.id)}
          >
            Abrir Práctica de L{lesson.number}
          </button>
        </div>
      )}

      {tab === 'culture' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="stat-box" style={{ textAlign: 'left', padding: 16 }}>
            <h3>{lesson.culture.title}</h3>
            <p className="muted" style={{ marginTop: 6 }}>
              {lesson.culture.summary}
            </p>
            <ul style={{ marginTop: 8, paddingLeft: 20 }}>
              {lesson.culture.highlights.map((h, i) => (
                <li key={i} style={{ marginTop: 4 }}>
                  {h}
                </li>
              ))}
            </ul>
          </div>
          {(['getReal', 'howAboutYou', 'characterizeIt', 'chineseChat'] as const).map((key) => {
            const capsule = lesson.extras[key];
            if (!capsule) return null;
            return (
              <div key={key} className="stat-box" style={{ textAlign: 'left', padding: 16 }}>
                <h4>{capsule.title}</h4>
                {capsule.items.map((it, i) => (
                  <div key={i} style={{ marginTop: 8 }}>
                    <strong>{it.heading}</strong>
                    {it.hanzi && <div className="hanzi" style={{ color: 'var(--accent)', fontWeight: 700 }}>{it.hanzi}</div>}
                    <p className="muted">{it.note}</p>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'flashcards' && (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <h3>Flashcards SRS de L{lesson.number}</h3>
          <p className="muted" style={{ marginTop: 6 }}>
            Incluye vocabulario, gramática y cualquier mazo `.json` de NotebookLM que subas en Recursos.
          </p>
          <button
            className="btn btn-primary"
            style={{ marginTop: 14 }}
            disabled={lesson.vocab.length === 0 && allResources.every((r) => !r.cards?.length)}
            onClick={() => onOpenFlashcards(lesson.id)}
          >
            Practicar Flashcards de L{lesson.number}
          </button>
        </div>
      )}

      {tab === 'resources' && (
        <div>
          <p className="muted" style={{ marginBottom: 12 }}>
            Añade enlaces externos (PDFs en Drive, videos, infografías) o sube un <strong>mazo .json de NotebookLM</strong>. Todo se guarda en tu tablet.
          </p>
          <div className="stat-box" style={{ textAlign: 'left', padding: 14 }}>
            <div className="grid-2">
              <input
                className="input"
                placeholder="Título del recurso o mazo"
                value={resTitle}
                onChange={(e) => setResTitle(e.target.value)}
              />
              <select
                className="input"
                value={resType}
                onChange={(e) => setResType(e.target.value as LessonResource['type'])}
              >
                <option value="notebooklm-json">Mazo Flashcards NotebookLM (.json)</option>
                <option value="pdf">Presentación / PDF en Drive</option>
                <option value="audio">Audio</option>
                <option value="video">Video</option>
                <option value="infographic">Infografía</option>
                <option value="link">Enlace externo</option>
              </select>
            </div>
            <input
              className="input"
              style={{ marginTop: 10 }}
              placeholder="Enlace https://... (opcional si subes archivo .json)"
              value={resUrl}
              onChange={(e) => setResUrl(e.target.value)}
            />
            <div className="grid-2" style={{ marginTop: 10 }}>
              <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                <Upload size={18} /> Subir .json de NotebookLM
                <input
                  type="file"
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadNotebookLM(f);
                    e.target.value = '';
                  }}
                />
              </label>
              <button className="btn btn-primary" onClick={handleAddLink}>
                <Plus size={18} /> Agregar enlace
              </button>
            </div>
          </div>

          <div className="grid-2" style={{ marginTop: 14 }}>
            {allResources.length === 0 ? (
              <p className="muted">Todavía no hay recursos agregados para L{lesson.number}.</p>
            ) : (
              allResources.map((r) => (
                <div key={r.id} className="stat-box" style={{ textAlign: 'left', padding: 14 }}>
                  <div className="tile-header">
                    <strong>{r.title}</strong>
                    {r.isUserAdded && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => onRemoveResource(lesson.id, r.id)}
                        aria-label="Eliminar recurso"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  <div style={{ marginTop: 6 }}>
                    <span className="badge badge-amber">{r.type === 'notebooklm-json' ? `${r.cards?.length ?? 0} tarjetas SRS` : r.type.toUpperCase()}</span>
                  </div>
                  {r.url && (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-outline btn-sm"
                      style={{ marginTop: 10, textDecoration: 'none' }}
                    >
                      Abrir enlace <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
