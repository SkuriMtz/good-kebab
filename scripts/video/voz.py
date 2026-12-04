import json, os, subprocess, sys
# La clave nunca va en el código: se lee de ELEVENLABS_API_KEY (o la pone el entorno)
S = sys.argv[1]
VOZ = "EXAVITQu4vr4xnSDxMaL"  # Sarah (voz de la cuenta; en el plan gratis la API no deja usar voces de la biblioteca)
LINEAS = [
    "Así se usa Atendel: cinco pasos para que tu equipo de inteligencia artificial trabaje por ti.",
    "Uno: pídele algo, como a un socio. Por ejemplo: confirma por WhatsApp las citas de mañana. Atendel reparte el trabajo: Aura y Rigel se encargan, y te contesta con lo que hizo y lo que falta.",
    "Dos: apruébalo en tu Bandeja. Lo que va a salir a tus clientes espera tu aprobación. Puedes cambiar el mensaje antes de que salga, y al aprobar, tienes unos segundos para deshacer.",
    "Tres: mira cómo va tu negocio. Tus clientes, tus citas, tus correos y lo que hizo tu equipo, en una sola pantalla.",
    "Cuatro: enséñale tus reglas; lo que siempre, o nunca, debe hacer en tu negocio. Antes de dejarte un mensaje, Atendel lo revisa contra ellas.",
    "Cinco: tú decides qué hace solo. Para cada cosa eliges: automático, o con tu aprobación. Y lo de dinero, siempre espera tu aprobación.",
    "Atendel: tu equipo de inteligencia artificial, listo para atender tu WhatsApp, tu correo y tus clientes, aunque no estés. Empieza gratis.",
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
