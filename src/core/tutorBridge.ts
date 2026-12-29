import type { BrainState, SessionSummary } from './types';

/**
 * Capa de Conexión con IA (Nivel 2 — tutor-bridge.ts)
 * Funciona sin servidor: genera un prompt pedagógico estructurado a partir
 * de los fallos reales registrados en brain.ts y lo copia al portapapeles.
 */
export function buildContextualTutorPrompt(params: {
  state: BrainState;
  lessonTitle?: string;
  lessonId?: string;
  sessionSummary?: SessionSummary | null;
}): string {
  const { state, lessonTitle, lessonId, sessionSummary } = params;

  const sourceMistakes =
    sessionSummary && sessionSummary.weakItems.length > 0
      ? sessionSummary.weakItems.map((w) => `- ${w.label} (${w.errorType ?? 'repaso'})`)
      : state.recentMistakes
          .filter((m) => !lessonId || m.lessonId === lessonId)
          .slice(0, 8)
          .map((m) => `- ${m.label} (${m.errorType})`);

  const contextLines =
    sourceMistakes.length > 0
      ? sourceMistakes.join('\n')
      : '- Aún no hay errores recientes registrados; enfócate en el vocabulario y la gramática clave de la lección.';

  const scopeText = lessonTitle
    ? `Lección activa: ${lessonTitle} (Integrated Chinese Vol. 2).`
    : 'Alcance: Integrated Chinese Vol. 2 (Lecciones 11–20).';

  return [
    'Eres un tutor paciente y claro de chino mandarín para un estudiante hispanohablante de nivel intermedio bajo (HSK 2–3 / Integrated Chinese Vol. 2).',
    'Regla estricta: usa principalmente vocabulario ya estudiado en Integrated Chinese Vol. 1 y las lecciones indicadas de Vol. 2.',
    scopeText,
    '',
    'Contexto real de mis fallos recientes en IC2 Master:',
    contextLines,
    '',
    'Misión de hoy:',
    '1. Escribe una explicación breve y amable (en español) de por qué suelen confundirse estos puntos.',
    '2. Crea un mini-diálogo natural de 4 líneas que integre esos términos (Hanzi, Pinyin con tonos y espacio para que yo intente traducirlo).',
    '3. Propón 3 preguntas de práctica (1 ZH→ES, 1 ES→ZH y 1 de completar hueco), SIN darme todavía las respuestas hasta que yo responda.',
  ].join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Punto de extensión opcional para futura sincronización con Google Sheets / Apps Script
 * (mismo patrón serverless de respaldo en Google Drive).
 */
export interface CloudSyncConfig {
  endpointUrl: string;
  enabled: boolean;
}
