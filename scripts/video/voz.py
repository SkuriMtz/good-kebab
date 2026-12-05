import json, os, subprocess, sys
# La clave nunca va en el código: se lee de ELEVENLABS_API_KEY (o la pone el entorno)
S = sys.argv[1]
VOZ = "EXAVITQu4vr4xnSDxMaL"  # Sarah (voz de la cuenta; en el plan gratis la API no deja usar voces de la biblioteca)
LINEAS = [
    "Atendel es el asistente de tu consultorio, de tu estética, de tu spa, de tu veterinaria, de tu negocio.",
    "Es un equipo de inteligencia artificial: Aura atiende tu WhatsApp y tus citas; Altair, tu correo; Rigel, a tus clientes; y Mira, tus documentos y tus cuentas.",
    "¿Cómo funciona? Le escribes lo que necesitas, como a un socio, y tu equipo se encarga.",
    "Y te contesta con lo que hizo y lo que falta.",
    "Trabaja con las apps que ya usas: WhatsApp, Gmail, Google Calendar, Google Sheets, Excel, Stripe, y muchas más. Las conectas en un momento.",
    "Lee tus hojas de Excel y Google Sheets para sacarte las cuentas, te arma presentaciones en PowerPoint y, si así lo eliges, se las manda a tu equipo por WhatsApp sin que tengas que hacer nada.",
    "Lo que se repite, déjalo programado: cada lunes a las ocho, que les recuerde su cita a tus clientes.",
    "Y tú decides qué hace solo, y qué te deja en tu Bandeja para que lo apruebes.",
    "Además, te avisa por WhatsApp de lo importante: citas nuevas, pagos, reseñas, lo que espera tu aprobación… y hasta las noticias de tu sector.",
    "Atendel: el asistente de tu negocio, trabajando aunque no estés.",
    # l10 suena después de la frase del chat (escena «Responde tus WhatsApp por ti»)
    "Y responde tus WhatsApp por ti: les contesta a tus clientes al momento, a cualquier hora, con tus horarios y tus precios.",
]
# La versión en inglés (para EE. UU.): `python3 voz.py <carpeta> en` deja l0…l10 en <carpeta>/voz-en
LINEAS_EN = [
    "Atendel is the assistant for your clinic, your salon, your spa, your vet clinic, your business.",
    "It's a team of AI assistants: Aura handles your WhatsApp and appointments; Altair, your email; Rigel, your customers; and Mira, your documents and numbers.",
    "How does it work? You tell it what you need, like you would a partner, and your team takes care of it.",
    "And it tells you what it did, and what's left to do.",
    "It works with the apps you already use: WhatsApp, Gmail, Google Calendar, Google Sheets, Excel, Stripe, and many more. You connect them in a moment.",
    "It reads your Excel and Google Sheets to run the numbers, builds presentations in PowerPoint and, if you choose, sends them to your team on WhatsApp without you lifting a finger.",
    "Whatever repeats, schedule it: every Monday at eight, remind your customers about their appointments.",
    "And you decide what it does on its own, and what it leaves in your Inbox for you to approve.",
    "It also alerts you on WhatsApp about what matters: new appointments, payments, reviews, what needs your approval, and even news from your industry.",
    "Atendel: the assistant for your business, working even when you're not.",
    "And it answers your WhatsApp for you: it replies to your customers instantly, any time of day, with your hours and your prices.",
]
CARPETA = "voz"
if len(sys.argv) > 2 and sys.argv[2] == "en":
    LINEAS, CARPETA = LINEAS_EN, "voz-en"
dur = []
for i, t in enumerate(LINEAS):
    cuerpo = json.dumps({"text": t, "model_id": "eleven_multilingual_v2", "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.12, "use_speaker_boost": True}})
    sal = f"{S}/{CARPETA}/l{i}.mp3"
    r = subprocess.run(["curl", "-s", "-o", sal, "-w", "%{http_code}", "--max-time", "90", "-H", f"xi-api-key: {os.environ.get('ELEVENLABS_API_KEY', '')}", "-H", "Content-Type: application/json", "--data-binary", cuerpo, f"https://api.elevenlabs.io/v1/text-to-speech/{VOZ}?output_format=mp3_44100_128"], capture_output=True, text=True)
    if r.stdout != "200":
        print("fallo", i, r.stdout, open(sal, "rb").read()[:200]); sys.exit(1)
    d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", sal], capture_output=True, text=True).stdout)
    dur.append(round(d, 2))
json.dump(dur, open(f"{S}/{CARPETA}/duraciones.json", "w"))
print("duraciones:", dur, "total:", round(sum(dur), 1), "caracteres:", sum(len(t) for t in LINEAS))
