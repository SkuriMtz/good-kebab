# Mide el ritmo de la música (método music-beat-sync de video-shotcraft):
# rejilla por mínimos cuadrados, golpes por banda y energía por compás.
# Uso: python3 analizar-musica.py <archivo.mp3> [salida.json]
import json, sys
import numpy as np, librosa
from scipy.signal import butter, sosfilt

ruta = sys.argv[1]
y, sr = librosa.load(ruta, sr=None, mono=True)
dur = len(y) / sr
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, tightness=400, units="time")
i = np.arange(len(beats))
A = np.vstack([i, np.ones_like(i)]).T
(T, t0), *_ = np.linalg.lstsq(A, beats, rcond=None)
res = beats - (t0 + i * T)
# llevar t0 al primer pulso >= 0
while t0 - T >= 0:
    t0 -= T
print(f"{ruta.split('/')[-1]}: dur={dur:.1f}s BPM={60/T:.2f} t0={t0:.4f} T={T:.5f} residuo±{np.abs(res).max()*1000:.0f}ms (mediana {np.median(np.abs(res))*1000:.0f}ms)")

perc = librosa.effects.hpss(y)[1]
def banda(lo, hi):
    sos = butter(4, [lo, hi], btype="band", fs=sr, output="sos")
    env = librosa.onset.onset_strength(y=sosfilt(sos, perc), sr=sr)
    return env, librosa.times_like(env, sr=sr)
kick, tk = banda(40, 160)
hat, th = banda(6000, min(14000, sr / 2 - 100))
rms = librosa.feature.rms(y=y)[0]
tr = librosa.times_like(rms, sr=sr)
n = int((dur - t0) / T)
kicks = []
for b in range(n):
    t = t0 + b * T
    j = np.argmin(np.abs(tk - t))
    kicks.append(float(kick[max(0, j - 2): j + 3].max()))
kicks = np.array(kicks)
cobertura = float((kicks > np.percentile(kicks, 30)).mean())
# energía por compás (4 pulsos)
compases = []
for c in range(n // 4):
    a, z = t0 + c * 4 * T, t0 + (c + 1) * 4 * T
    m = (tr >= a) & (tr < z)
    hm = (th >= a) & (th < z)
    compases.append({"c": c, "t": round(a, 3), "rms": round(float(rms[m].mean()), 4), "kick": round(float(kicks[c*4:c*4+4].mean()), 2), "hat": round(float(hat[hm].mean()), 2)})
top = sorted(range(len(kicks)), key=lambda b: -kicks[b])[:12]
print("compás: rms/kick/hat")
print(" ".join(f"{x['c']}:{x['rms']:.3f}/{x['kick']:.1f}/{x['hat']:.1f}" for x in compases))
print("golpes más fuertes (pulso):", sorted(top))
if len(sys.argv) > 2:
    json.dump({"archivo": ruta.split("/")[-1], "dur": dur, "bpm": 60 / T, "t0": t0, "T": T, "residuo_max_ms": float(np.abs(res).max() * 1000),
               "kicks": [round(float(k), 3) for k in kicks], "compases": compases, "fuertes": sorted(top)}, open(sys.argv[2], "w"), indent=1)
