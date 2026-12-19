# Voz del video «Todo Atendel» (ElevenLabs, voz «Sarah»): una frase por escena.
# La clave nunca va en el código: la pone el entorno (secreto de red para api.elevenlabs.io).
# Uso: python3 cine/voz-cine.py            → public/cine/voz/<escena>.mp3 y duraciones.json
#      python3 cine/voz-cine.py equipo foto → solo esas escenas
import json, os, subprocess, sys

VOZ = "EXAVITQu4vr4xnSDxMaL"  # Sarah
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "cine", "voz")
LINEAS = {
    "caos": "Así es el día de un negocio: mensajes, correos, citas y pendientes. Todo a la vez.",
    "marca": "Para eso está Atendel, el asistente de tu negocio.",
    "equipo": "Trabaja con un equipo de cuatro. Aura atiende tu WhatsApp y tus citas; Altair, tu correo; Rigel, a tus clientes; y Mira, la oficina.",
    "pedir": "Todo empieza en el chat. Le pides lo que necesitas, como se lo pedirías a alguien de tu equipo.",
    "grupo": "Atendel se lo reparte a quien le toca, y cada uno hace su parte. Lo importante, como un mensaje a tus clientes, espera tu visto bueno.",
    "foto": "En WhatsApp, Aura les contesta a tus clientes, aunque sea de noche.",
    "vision": "Si te mandan una foto, la ve y entiende qué es.",
    "cotiza": "Y contesta con tus precios. No inventa: si algo no lo sabe, te pregunta a ti.",
    "seguimiento": "Si el cliente dice «lo pienso», a los dos días Aura le vuelve a escribir. Y si dice que sí, agenda la cita ahí mismo.",
    "pase": "Cuando llega algo grande, como una empresa que pide precio por volumen, no contesta por ti: te pasa la plática con un resumen, y tú decides.",
    "agenda": "Las citas caen solas en tu agenda.",
    "correo": "Altair lee tu correo y te dice solo lo que es del negocio. Te deja las respuestas listas, y nada sale sin ti.",
    "ficha": "Rigel guarda la ficha de cada cliente: qué trae, qué pidió y cómo quedó. Y te dice a quién conviene traer de vuelta.",
    "aprobar": "En tu Bandeja apruebas lo que pesa: dinero, mensajes a muchos clientes, o algo nuevo.",
    "plan": "Cada mañana, Mira te arma el plan del día. Lo apruebas, y Atendel lo hace.",
    "hecho": "Y lo ves hecho, con un botón que te lleva a la app de verdad.",
    "apps": "Se conecta con las apps que ya usas, y hace cosas en ellas: agenda, cobra y llena tus hojas.",
    "autonomia": "Le puedes programar rutinas. Y tú eliges qué hace solo, y qué te pregunta antes.",
    "avisos": "Lo importante te llega por WhatsApp, aunque no abras el panel.",
    "celular": "Y todo lo tienes también en tu celular.",
    "cierre": "Atendel. El asistente que todo negocio necesita.",
}
AJUSTES = {"stability": 0.62, "similarity_boost": 0.8, "style": 0.05, "use_speaker_boost": True, "speed": 0.94}

os.makedirs(OUT, exist_ok=True)
ruta_dur = os.path.join(OUT, "duraciones.json")
dur = json.load(open(ruta_dur)) if os.path.exists(ruta_dur) else {}
solo = sys.argv[1:]
for k, t in LINEAS.items():
    if solo and k not in solo:
        continue
    sal = os.path.join(OUT, f"{k}.mp3")
    cuerpo = json.dumps({"text": t, "model_id": "eleven_multilingual_v2", "language_code": "es", "voice_settings": AJUSTES})
    clave = os.environ.get("ELEVENLABS_API_KEY", "la-pone-el-entorno")
    r = subprocess.run(["curl", "-s", "-o", sal, "-w", "%{http_code}", "--max-time", "120", "-H", f"xi-api-key: {clave}", "-H", "Content-Type: application/json", "--data-binary", cuerpo,
                        f"https://api.elevenlabs.io/v1/text-to-speech/{VOZ}?output_format=mp3_44100_128"], capture_output=True, text=True)
    if r.stdout != "200":
        print("fallo", k, r.stdout, open(sal, "rb").read()[:300]); sys.exit(1)
    d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", sal], capture_output=True, text=True).stdout)
    dur[k] = round(d, 3)
    print(k, dur[k])
json.dump(dur, open(ruta_dur, "w"), indent=1)
json.dump(dur, open(os.path.join(os.path.dirname(__file__), "..", "src", "cine", "voz.json"), "w"), indent=1)
print("total:", round(sum(dur.values()), 1), "s; caracteres:", sum(len(t) for t in LINEAS.values()))
