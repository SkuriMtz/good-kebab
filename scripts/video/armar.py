import json, subprocess, sys, os
os.chdir(sys.argv[1])
m = json.load(open('marcos.json')); marcas = json.load(open('marcas.json'))
fins = [x['t'] for x in marcas if x['tipo'] == 'fin']; inicios = [x['t'] for x in marcas if x['tipo'] == 'inicio']
t0 = m[0]['t']; tN = m[-1]['t'] + 0.4
segs = [(t0, fins[0])] + [(inicios[i], fins[i + 1]) for i in range(len(fins) - 1)] + [(inicios[-1], tN)]
X = 0.55
clips = []
for i, (a, b) in enumerate(segs):
    idx = [k for k, x in enumerate(m) if a <= x['t'] < b]
    antes = [k for k, x in enumerate(m) if x['t'] < a]
    if antes: idx = [antes[-1]] + idx
    with open(f'seg{i}.txt', 'w') as f:
        for j, k in enumerate(idx):
            ini = max(m[k]['t'], a)
            fin = min(m[idx[j + 1]]['t'] if j + 1 < len(idx) else b, b)
            f.write(f"file '{m[k]['f']}'\nduration {max(fin - ini, 0.001):.4f}\n")
        f.write(f"file '{m[idx[-1]]['f']}'\n")
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'seg{i}.txt', '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', f'seg{i}.mp4'], check=True)
    clips.append(f'seg{i}.mp4')
dur = [float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', c], capture_output=True, text=True).stdout) for c in clips]
partes = []; off = 0; prev = '[0:v]'
for i in range(1, len(clips)):
    off += dur[i - 1] - X
    sal = f'[v{i}]'
    partes.append(f'{prev}[{i}:v]xfade=transition=fade:duration={X}:offset={off:.3f}{sal}')
    prev = sal
cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y']
for c in clips: cmd += ['-i', c]
cmd += ['-filter_complex', ';'.join(partes), '-map', prev, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-tune', 'stillimage', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'final.mp4']
subprocess.run(cmd, check=True)
print('escenas:', len(clips), 'duraciones:', [round(d, 1) for d in dur])
