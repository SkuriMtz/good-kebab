# Revisión nocturna de Atendel (15 dic 2026)

Lo que revisé, lo que cambié y lo que nos toca. Escrito en español sencillo.

## 1. El mensaje: «Atendel, el asistente de tu negocio»

**Lo que encontré:** el sitio decía «Tu socio de IA» y, en la segunda pantalla de la portada,
«Tu negocio necesita más que un asistente», justo lo contrario de lo que queremos decir. El video sí
decía «El asistente de tu negocio».

**Lo que cambié (en los 7 idiomas):**
- Título grande de la portada: **«El asistente de tu negocio.»**
- Segunda pantalla: «Que ningún cliente se quede sin respuesta.» (la frase que antes era el título).
- Debajo de las caras del equipo: «Con su equipo, siempre en línea» (antes «Tu equipo de IA, en línea»).
- Título de la pestaña y descripción para Google, lema del pie de página y el cierre: «Tu negocio ya tiene asistente. Deja que Atendel atienda.»
- La guía «Cómo se usa»: «Escríbele como a tu asistente» (antes «como a un socio»).
- Lo que la IA dice de sí misma en informes, cosechas y tareas: «el asistente de tu negocio» (antes «socio de IA»).

## 2. Textos que no eran correctos

- **«Cómo se usa» decía que al entrar «te llega un enlace».** En realidad llega un **código de 6 dígitos**. Corregido en los 7 idiomas, con los pasos reales (Entrar → Crea una).
- **«Preguntas frecuentes»** en la página de privacidad (la lección 16 dice: nada de «preguntas frecuentes» mientras no haya clientes). Ahora: «Preguntas sobre privacidad». En francés, la página de ayuda también decía «Questions fréquentes».
- **La portada mostraba conectores técnicos** («Conector MCP» y «Zapier, Make o n8n») junto a las apps normales. Confundían: ya no salen en la portada (siguen en Tu negocio → Apps).

## 3. Funciones nuevas

### Notas de voz de WhatsApp
**Antes:** si un cliente mandaba un audio, Atendel solo veía «[Mandó un audio]» y no sabía qué pedía.
**Ahora:** antes de contestar, Aura pasa a texto las notas de voz del cliente (con ElevenLabs, el mismo
proveedor de voz que ya usa el modo plática) y contesta a lo que dijo. El audio no se guarda; en tu
Bandeja ves «[Nota de voz] …» con lo que dijo. Topes: 3 por respuesta, 60 por hora, audios de hasta 8 MB.
Se avisa en Proveedores (los 7 idiomas). Migración 0053 aplicada.

### Recordatorios de un toque y recordatorio del mismo día
**Antes:** Atendel mandaba un recordatorio el día anterior, como texto, y el cliente tenía que escribir.
**Ahora:**
- El recordatorio del día antes trae dos botones: **«Confirmo»** y **«Cambiar cita»**.
- Si toca «Confirmo», la cita queda **confirmada** y Aura le contesta «¡Gracias! Quedó confirmada tu cita…» al momento, sin gastar IA.
- Si toca «Cambiar cita», Aura le pregunta el nuevo horario y la mueve, como cualquier cambio.
- **Nuevo: un segundo recordatorio el mismo día**, entre 1 y 4 horas antes de la cita (solo de 8:00 a 21:00), también con los botones.
- Sigue tus reglas de siempre: «Autonomía», tus Reglas y la ventana de 24 horas de WhatsApp (fuera de ella, con la plantilla de recordatorio, que ahora también trae los botones).
Migración 0054 aplicada.
