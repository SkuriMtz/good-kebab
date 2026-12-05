import json, subprocess, sys, base64
VOZ = "EXAVITQu4vr4xnSDxMaL"
LINEAS = {1: "Es un equipo de inteligencia artificial: Aura atiende tu WhatsApp y tus citas; Altair, tu correo; Rigel, a tus clientes; y Mira, tus documentos y tus cuentas.",
          0: "Atendel es el asistente de tu consultorio, de tu estética, de tu spa, de tu veterinaria, de tu negocio.",
          5: "Lee tus hojas de Excel y Google Sheets para sacarte las cuentas, te arma presentaciones en PowerPoint y, si así lo eliges, se las manda a tu equipo por WhatsApp sin que tengas que hacer nada.",
          8: "Además, te avisa por WhatsApp de lo importante: citas nuevas, pagos, reseñas, lo que espera tu aprobación… y hasta las noticias de tu sector."}
out = {}
for i, t in LINEAS.items():
    cuerpo = json.dumps({"text": t, "model_id": "eleven_multilingual_v2", "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.12, "use_speaker_boost": True}})
    r = subprocess.run(["curl", "-s", "--max-time", "120", "-H", "xi-api-key: sk_dummy", "-H", "Content-Type: application/json", "--data-binary", cuerpo,
                        f"https://api.elevenlabs.io/v1/text-to-speech/{VOZ}/with-timestamps?output_format=mp3_44100_128"], capture_output=True, text=True)
    d = json.loads(r.stdout)
    if "audio_base64" not in d:
        print("fallo", i, r.stdout[:300]); sys.exit(1)
    open(f"voz/l{i}.mp3", "wb").write(base64.b64decode(d["audio_base64"]))
    a = d["alignment"]
    # inicio de cada palabra
    palabras, actual, ini = [], "", None
    for ch, s0 in zip(a["characters"], a["character_start_times_seconds"]):
        if ch.strip() and ch not in ",.:;":
            if not actual: ini = s0
            actual += ch
        elif actual:
            palabras.append((actual, round(ini, 2))); actual = ""
    if actual: palabras.append((actual, round(ini, 2)))
    out[i] = palabras
    print(i, palabras)
json.dump(out, open("palabras2.json", "w"), ensure_ascii=False)
