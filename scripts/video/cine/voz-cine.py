# Voz del video «Todo Atendel» (ElevenLabs, voz «Sarah»): una frase por escena.
# La clave nunca va en el código: la pone el entorno (secreto de red para api.elevenlabs.io).
# Uso: python3 cine/voz-cine.py            → public/cine/voz/<escena>.mp3 y duraciones.json
#      python3 cine/voz-cine.py equipo foto → solo esas escenas
import json, os, subprocess, sys

VOZ = "EXAVITQu4vr4xnSDxMaL"  # Sarah
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "cine", "voz")
LINEAS = {
    "marca": "Esto es Atendel, el asistente de tu negocio. Contesta a tus clientes, agenda tus citas y se encarga del trabajo de todos los días.",
    "cotiza": "Contesta el WhatsApp de tu negocio a cualquier hora, y con tus precios. Si algo no lo sabe, te pregunta a ti.",
    "seguimiento": "Si un cliente te dice «lo pienso», le vuelve a escribir a los dos días, y agenda la cita.",
    "pase": "Y si es algo grande, te lo pasa a ti con un resumen, para que tú decidas.",
    "pedir": "Todo lo ves en tu panel. En el chat le pides lo que sea, como a alguien de tu equipo.",
    "r_agenda": "En Agenda están tus citas, ya confirmadas.",
    "r_clientes": "En Clientes, la ficha de cada uno: qué trae, qué pidió y cómo quedó.",
    "r_bandeja": "En Bandeja apruebas lo importante, ves lo que tiene programado y todo lo que ya hizo.",
    "r_negocio": "Y en Tu negocio le enseñas tus precios, tus horarios y tus reglas.",
    "apps": "Además, trabaja con las apps que ya usas: llena tus hojas, cobra y agenda.",
    "correo": "Lee tu correo, te dice solo lo importante del negocio y te deja las respuestas listas.",
    "avisos": "Te avisa por WhatsApp de lo importante.",
    "rutinas": "Y lo que se repite, como el reporte de cada lunes, lo hace solo.",
    "celular": "Todo, también desde tu celular.",
    "cierre": "Atendel. El asistente que todo negocio necesita.",
}
AJUSTES = {"stability": 0.62, "similarity_boost": 0.8, "style": 0.05, "use_speaker_boost": True, "speed": 1.0}

os.makedirs(OUT, exist_ok=True)
ruta_dur = os.path.join(OUT, "duraciones.json")
dur = {k: v for k, v in (json.load(open(ruta_dur)) if os.path.exists(ruta_dur) else {}).items() if k in LINEAS}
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
