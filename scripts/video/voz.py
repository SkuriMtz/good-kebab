import json, os, subprocess, sys
# La clave nunca va en el código: se lee de ELEVENLABS_API_KEY (o la pone el entorno)
S = sys.argv[1]
VOZ = "EXAVITQu4vr4xnSDxMaL"  # Sarah (voz de la cuenta; en el plan gratis la API no deja usar voces de la biblioteca)
LINEAS = [
    "Atendel: el asistente de tu negocio.",
    "Es un equipo de inteligencia artificial: Aura atiende tu WhatsApp y tu agenda; Altair, tu correo; Rigel cuida a tus clientes, y Mira lleva tu oficina.",
    "Pídele lo que necesites, como a un socio. Por ejemplo: confirma por WhatsApp las citas de mañana. Atendel reparte el trabajo y te contesta con lo que hizo y lo que falta.",
    "Altair lee tu correo y te dice solo lo importante. Y si alguien pide cambiar su cita, Aura la mueve y le avisa por WhatsApp.",
    "¿Necesitas un reporte? Mira te arma el del mes, listo en Excel y PDF.",
    "Lo que se repite, déjalo programado: cada lunes a las ocho, que les recuerde su cita a los clientes de la semana. Cuando toca, lo hace y te deja el resultado en tu Bandeja.",
    "Y trabaja aunque no estés: contesta tu WhatsApp, revisa tu correo cada diez minutos, y cada día, a la hora que elijas, te deja el plan del día.",
    "Lo que va a salir a tus clientes espera tu aprobación. Puedes cambiar el mensaje, y al aprobar, tienes unos segundos para deshacer.",
    "Tú decides qué hace solo: automático, o con tu aprobación. Lo de dinero siempre te pregunta.",
    "Enséñale tus reglas, lo que siempre o nunca debe hacer, y Atendel revisa cada mensaje contra ellas.",
    "Y en Cómo va ves todo tu negocio: clientes, citas, correos y lo que hizo tu equipo.",
    "Atendel: el asistente de tu negocio, atendiendo aunque no estés. Empieza gratis.",
]
dur = []
for i, t in enumerate(LINEAS):
    cuerpo = json.dumps({"text": t, "model_id": "eleven_multilingual_v2", "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.12, "use_speaker_boost": True}})
    sal = f"{S}/voz/l{i}.mp3"
    r = subprocess.run(["curl", "-s", "-o", sal, "-w", "%{http_code}", "--max-time", "90", "-H", f"xi-api-key: {os.environ.get('ELEVENLABS_API_KEY', '')}", "-H", "Content-Type: application/json", "--data-binary", cuerpo, f"https://api.elevenlabs.io/v1/text-to-speech/{VOZ}?output_format=mp3_44100_128"], capture_output=True, text=True)
    if r.stdout != "200":
        print("fallo", i, r.stdout, open(sal, "rb").read()[:200]); sys.exit(1)
    d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", sal], capture_output=True, text=True).stdout)
    dur.append(round(d, 2))
json.dump(dur, open(f"{S}/voz/duraciones.json", "w"))
print("duraciones:", dur, "total:", round(sum(dur), 1), "caracteres:", sum(len(t) for t in LINEAS))
