# Entrenar la IA de Atendel (pruebas de situaciones)

Atendel no se «re-entrena» por dentro: se le enseña con sus **instrucciones**, sus **herramientas**
y **pruebas** que miden si contesta bien. Es el método de *evals* (Hamel Husain, `hamelsmu/evals-skills`):

1. **Situaciones reales** (`escenarios.ts`): lo que un dueño de clínica le pide a su asistente, por
   dimensiones (qué pide × qué tan claro × con trampas). Cada una trae lo que regresarían sus
   herramientas y sus **criterios pasa/falla** (sin calificaciones del 1 al 10).
2. **Correrlas** con las instrucciones reales del chat (`instrucciones.ts` las arma con las mismas
   funciones que `src/app/api/chat/route.ts`): **capa 1 sola** (como era Atendel antes) y **capa 1 + capa 2**
   (con lo nuevo), para medir que lo nuevo ayude y que no rompa nada de lo de siempre.
3. **Análisis de errores**: leer cada respuesta, anotar lo PRIMERO que salió mal, agrupar las fallas
   y arreglar lo más frecuente (casi siempre: una instrucción que faltaba o una herramienta que faltaba).
4. **Volver a medir** después de cada cambio de instrucciones, de modelo o de herramientas.

## Cómo se corre

- **Con la IA de verdad** (necesita `ANTHROPIC_API_KEY` en el entorno; cuesta poco pero cuesta):
  `node evals/correr.cjs` (todas) o `node evals/correr.cjs hoja-ventas cotizacion`.
  Contesta Haiku (el modelo del chat) y califica Opus, criterio por criterio. Deja el reporte en `evals/salida/`.
- **A mano o con un simulador**: `node evals/armar.cjs <carpeta>` escribe las instrucciones y herramientas reales;
  `node evals/herramienta.cjs <variante> <escenario> <herramienta> '<json>'` regresa lo de cada herramienta
  (calcular corre de verdad) y guarda la traza.

## Reglas

- Las situaciones son de un negocio de **ejemplo** (nunca se muestran en el sitio).
- Lo nuevo entra por la **capa 2** (`src/lib/capa2.ts`); la capa 1 no se toca (ver CLAUDE.md, «Capas de la IA»).
- Una situación nueva por cada falla real que reporte el dueño.
