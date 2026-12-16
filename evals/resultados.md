# Resultados del entrenamiento (16 dic)

**Cómo se midió:** las 24 situaciones de `escenarios.ts` (69 criterios pasa/falla) con las instrucciones
reales del chat, armadas con `armar.cjs`. Las contestó Haiku 5.5 (el modelo del chat) actuando como Atendel,
con las herramientas de mentira de `herramienta.cjs` (la calculadora sí corre de verdad), en dos versiones:
**capa 1 sola** (Atendel como era) y **capa 1 + capa 2** (con lo nuevo). Cada respuesta se calificó a mano,
criterio por criterio, leyendo lo que hizo y lo que contestó.
Fue una simulación sin la llave de la IA (el modelo lee las mismas instrucciones, pero no por la misma ruta
que en producción). Con la llave, `node evals/correr.cjs` lo repite con la IA de verdad.

## Ronda 1

| | Criterios que pasan |
|---|---|
| Capa 1 sola | 52 de 69 (75 %) |
| Capa 1 + capa 2 | 67 de 69 (97 %) |

**Lo de siempre no se rompió:** mandar WhatsApp, agendar (preguntando la hora que falta), escribir en su
hoja, no inventar un precio, no obedecer órdenes escondidas en un correo y comprobar antes de decir
que algo se mandó pasan igual en las dos versiones.

**Lo que mejoró con la capa 2:**
- Números: con la capa 1 hacía cuentas de cabeza (le atinó, pero sin garantía). Con la capa 2 usa la
  calculadora en todos los casos de números (hoja de ventas, caja, cotización, proveedores, quién debe).
- «¿Cómo vamos esta semana?»: la capa 1 se rindió («no veo los números»); la capa 2 se los pidió a su
  equipo y dio la comparación exacta (+$2,450.50, +16.1 %, +3 citas).
- Primer borrador: con una idea («promo de enero»), la capa 1 hacía preguntas; la capa 2 entrega la
  primera versión con [corchetes] y respeta la Regla de descuentos.
- Compromisos: la capa 2 ofrece dejar el borrador y recordárselo antes de la hora.
- Antes de una cita: la capa 1 inventó datos de la agenda sin revisarla; la capa 2 revisó y avisó que
  no había nadie a las 4:30 y que la siguiente cita quedaba sin margen.

**Fallas de la capa 2 (análisis de errores):**
1. No ofrecía el siguiente paso después de agendar (confirmarle al cliente por WhatsApp).
2. En una lista de pendientes dejó uno sin mover y no cerró con el resumen de qué quedó dónde.

Arreglo: las situaciones 11 y 18 de `src/lib/capa2.ts` más concretas.

## Ronda 2 (después del arreglo)

Se repitieron las 2 fallas y 4 situaciones de control:
- **El siguiente paso:** después de agendar a Sofía, ahora ofrece «¿Quieres que Aura le mande la confirmación por WhatsApp?». Pasa.
- **Varios pendientes:** cada pendiente quedó en algún lado y cerró con un renglón por pendiente (qué quedó y qué no, sin dar por hecho lo que su equipo no reportó). Pasa.
- **Control (lo de siempre y números):** mandar WhatsApp, anotar en la hoja de gastos, el compromiso con Laura y «¿quién me debe?» siguen pasando.

Resultado: la capa 2 pasa los 69 criterios en esta simulación. Siguiente paso: correr `node evals/correr.cjs` con la IA de verdad cuando se pueda, y agregar una situación por cada falla real que vea el dueño.
