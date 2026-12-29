# IC2 Master · Integrated Chinese Vol. 2 (L11–L20)

Suite educativa modular en **3 bloques (3 + 3 + 4)** construida con **Vite + React + TypeScript**, preparada para funcionar **100% offline (PWA)** en tablet Android y desplegarse automáticamente en **GitHub Pages**.

## Arquitectura en 3 capas
1. **Contenido (`src/data/lessons/l11.json`…`l20.json`):**
   - Bloque A: L11–L13 (`El Clima`, `De Comida`, `Pedir Direcciones`)
   - Bloque B: L14–L16 (`Cumpleaños`, `Ir al Médico`, `Citas`) + hito *Keeping It Casual (L11–L15)*
   - Bloque C: L17–L20 (`Alquilar Apartamento`, `Deportes`, `Viajes`, `Aeropuerto`)
   - Regla estricta de ejercicios: **81 por lección** (`27` por nivel × `3` niveles = `9 D1 + 9 D2 + 9 Gramática`, cada grupo con `3 ZH→ES + 3 ES→ZH + 3 Contexto/Escucha`).
2. **Memoria y Adaptación Offline (`src/core/brain.ts`):**
   - Un único estado global (`XP`, nivel, racha, combo, precisión, SRS SM-2 simplificado, recursos y mazos de NotebookLM).
   - Respaldo manual **Exportar / Importar `.json`** desde la pestaña *Guía*.
3. **Puente IA Contextual (`src/core/tutorBridge.ts`):**
   - Genera un *System Prompt* con los fallos reales registrados en `brain.ts` y lo copia al portapapeles para pegarlo en Gemini / Google AI Studio.

## Comandos
```bash
npm install
npm run validate   # Verifica la regla de 81 ejercicios por lección
npm run dev        # Vista previa local
npm run build      # Compila para producción (carpeta dist/)
```

## Publicación en GitHub Pages
El archivo `.github/workflows/deploy.yml` ejecuta automáticamente `npm run validate` y `npm run build` cada vez que subes cambios a la rama `main`, y publica la app en GitHub Pages.
