# Lager lyder.mp3 og kartet over den (den merkede blokka nederst i js/audio2.js).
#   python3 snackpark/sound/lag.py [mappe for enkeltlyder som wav]
# Verden 4 har sin egen fil, så de gamle lydene ikke røres: med BOK=hotell foran lages hotell.mp3 av oppskrifter4.py, og kartet havner i js/audio4.js.
# Verden 5 likedan: BOK=himmel lager himmel.mp3 av oppskrifter5.py, og kartet havner i js/audio5.js.
# Trenger numpy, scipy, fluidsynth, ffmpeg og FluidR3_GM.sf2 (LYDBANK=<fil> om den ligger et annet sted).
import os, re, sys, wave, subprocess
from pathlib import Path
from verktoy import *
HOTELL = os.environ.get('BOK') == 'hotell'; HIMMEL = os.environ.get('BOK') == 'himmel'
if HOTELL: import oppskrifter4 as oppskrifter
elif HIMMEL: import oppskrifter5 as oppskrifter
else: import oppskrifter

HERE = Path(__file__).resolve().parent; JS = HERE.parent / 'js' / ('audio4.js' if HOTELL else 'audio2.js'); FIL = 'hotell.mp3' if HOTELL else 'lyder.mp3'; NAVN = 'SPRITE4' if HOTELL else 'SPRITE'
if HIMMEL: JS = HERE.parent / 'js' / 'audio5.js'; FIL = 'himmel.mp3'; NAVN = 'SPRITE5'
out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
only = sys.argv[2] if len(sys.argv) > 2 else ''
def build(final):
    made = {}
    for n, (name, (target, takes, wet, warm, soft, tett)) in enumerate(oppskrifter.S.items()):
        for k, f in enumerate(takes):
            if only and not re.match(only, name): continue
            seed(1000 + n * 10 + k); tempo(tett); x = f(k); tempo(1.)
            if final: made[name if len(takes) == 1 else f'{name}/{k}'] = master(np.nan_to_num(x), target, wet, warm, soft)
    return made
build(False); render(); made = build(True)
def save(path, x):
    with wave.open(str(path), 'wb') as w: w.setparams((1, 2, SR, 0, 'NONE', '')); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
if out:
    out.mkdir(parents=True, exist_ok=True)
    for n, x in made.items(): save(out / (n.replace('/', '-') + '.wav'), x)
if only: sys.exit()

# Fila er flere små mp3-er etter hverandre. Da pakkes de ut én og én, og ingen av dem får bildet til å hakke på en treg telefon.
# Hver del begynner med et merke på nøyaktig 100 ms. Nettlesere legger på ulik stillhet foran en mp3, og audio.js måler den på merket.
PARTS = 3 if HOTELL else 6 if HIMMEL else 8; share = sum(len(x) for x in made.values()) / PARTS; parts, used = [{}], 0
for n, x in made.items():
    if used >= share * len(parts) and len(parts) < PARTS: parts.append({})
    parts[-1][n] = x; used += len(x)
sizes, blocks, wav, mp3, total = [], [], HERE / 'lyder.wav', HERE / 'del.mp3', 0
with open(HERE / FIL, 'wb') as whole:
    for part in parts:
        ms, mixed, rows, row = 200, [(.1, modes(.02, [1000], .004), .9)], [], ''
        for n, x in part.items():
            d = int(np.ceil(len(x) / SR * 1000)); mixed.append((ms / 1000, x, 1)); e = f'{n} {ms} {d}'; ms += d + 45
            if len(row) + len(e) > 150: rows.append(row); row = ''
            row += (', ' if row else '') + e
        blocks.append(',\n'.join(rows + [row])); total += ms; save(wav, mix(*mixed, d=ms / 1000 + .1))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-c:a', 'libmp3lame', '-ar', '24000', '-q:a', '7', '-compression_level', '0', '-map_metadata', '-1', '-id3v2_version', '0', str(mp3)], check=True)
        sizes.append(mp3.stat().st_size); whole.write(mp3.read_bytes())
wav.unlink(); mp3.unlink()
block = '// <kart> skrives av sound/lag.py: størrelsen på hver del av fila, og så navn, start og lengde i millisekunder for det som er i den\nexport const %s = { parts: %s, map: `\n%s` };\n// </kart>' % (NAVN, sizes, '\n|\n'.join(blocks))
js = JS.read_text(); js = re.sub(r'// <kart>[\s\S]*?// </kart>', lambda _: block, js) if '// <kart>' in js else js.rstrip('\n') + '\n\n' + block + '\n'; JS.write_text(js)
print(f'{len(made)} lyder, {total / 1000:.1f} s, {sum(sizes) / 1000:.0f} kB i {len(sizes)} deler')
