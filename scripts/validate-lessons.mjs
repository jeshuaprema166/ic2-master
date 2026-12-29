import fs from 'node:fs';
import path from 'node:path';

const lessonsDir = path.resolve(process.cwd(), 'src/data/lessons');

if (!fs.existsSync(lessonsDir)) {
  console.error('No se encontró la carpeta src/data/lessons');
  process.exit(1);
}

const files = fs
  .readdirSync(lessonsDir)
  .filter((f) => f.endsWith('.json'))
  .sort();

if (files.length === 0) {
  console.error('No se encontraron archivos de lección (.json)');
  process.exit(1);
}

const levels = ['basic', 'intermediate', 'advanced'];
const parts = ['d1', 'd2', 'grammar'];
const directions = ['zh-es', 'es-zh', 'context'];

let hasErrors = false;

for (const file of files) {
  const fullPath = path.join(lessonsDir, file);
  const lesson = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));

  if (lesson.status === 'skeleton') {
    console.log(`ℹ️  ${file} (${lesson.titleEs}): esqueleto listo para cargar contenido.`);
    continue;
  }

  const errors = [];
  const validTargets = new Set([
    ...lesson.vocab.map((v) => v.id),
    ...lesson.grammar.map((g) => g.id),
  ]);

  // Rule 1: 81 exercises total (27 per level = 9 d1 + 9 d2 + 9 grammar)
  if (!Array.isArray(lesson.exercises) || lesson.exercises.length !== 81) {
    errors.push(`Total de ejercicios = ${lesson.exercises?.length ?? 0} (esperado: 81)`);
  }

  const seenIds = new Set();
  for (const ex of lesson.exercises || []) {
    if (seenIds.has(ex.id)) errors.push(`ID duplicado: ${ex.id}`);
    seenIds.add(ex.id);
    if (!validTargets.has(ex.targetId)) {
      errors.push(`targetId no encontrado en vocab/grammar: ${ex.id} -> ${ex.targetId}`);
    }
    if (!ex.prompt || !ex.answer) {
      errors.push(`Ejercicio incompleto (prompt/answer): ${ex.id}`);
    }
  }

  // Rule 2: 3 zh-es + 3 es-zh + 3 context per (level, part)
  for (const level of levels) {
    const byLevel = (lesson.exercises || []).filter((e) => e.level === level);
    if (byLevel.length !== 27) {
      errors.push(`Nivel ${level}: ${byLevel.length} ejercicios (esperado: 27)`);
    }
    for (const part of parts) {
      const byPart = byLevel.filter((e) => e.part === part);
      if (byPart.length !== 9) {
        errors.push(`Nivel ${level} / ${part}: ${byPart.length} ejercicios (esperado: 9)`);
      }
      for (const dir of directions) {
        const count = byPart.filter((e) => e.direction === dir).length;
        if (count !== 3) {
          errors.push(`Nivel ${level} / ${part} / ${dir}: ${count} ejercicios (esperado: 3)`);
        }
      }
    }
  }

  if (errors.length > 0) {
    hasErrors = true;
    console.error(`❌ ${file} (${lesson.titleEs}) tiene ${errors.length} errores:`);
    for (const err of errors.slice(0, 15)) console.error(`   - ${err}`);
    if (errors.length > 15) console.error(`   ... y ${errors.length - 15} más`);
  } else {
    console.log(
      `✅ ${file} (${lesson.titleEs}): 81 ejercicios válidos (27/nivel · 3 ZH→ES + 3 ES→ZH + 3 Contexto/Escucha)`
    );
  }
}

process.exit(hasErrors ? 1 : 0);
