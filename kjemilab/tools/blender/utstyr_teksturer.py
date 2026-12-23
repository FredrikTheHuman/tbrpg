"""Flisbare detaljteksturer til utstyret: RG = tangentnormal, B = ruhetsfaktor (0,5 = 1×). Vanlig Python med numpy + PIL.

  python utstyr_teksturer.py <mappe med ambientCG-nedlastinger> <ut-mappe> [navn,navn]   (bare disse skrives på nytt)
Kilder (CC0): ambientCG Wood058, Scratches003, Scratches005, SurfaceImperfections003 (1K-JPG).
"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

inn, ut = sys.argv[1:3]; BARE = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None; os.makedirs(ut, exist_ok=True); N = 512; rng = np.random.default_rng(3)


def stoy(mm, lo, hi, n=N, aniso=None, fase=None):
    """Båndbegrenset periodisk støy. lo/hi = bølgelengder i mm for en flis på mm."""
    f = np.fft.fftfreq(n, 1 / n) / mm; X, Y = np.meshgrid(f, f)
    if aniso: Y = Y * aniso
    r = np.hypot(X, Y); a = np.exp(-np.clip(r - 1 / lo, 0, None) ** 2 / (0.3 / lo) ** 2) * np.exp(-np.clip(1 / hi - r, 0, None) ** 2 / (0.3 / hi) ** 2); a[0, 0] = 0
    w = np.fft.fft2(rng.standard_normal((n, n))); h = np.fft.ifft2(w * a).real; return h / h.std()


def normal(h, mm_per_px, hoyde):
    """Høydekart (enhet std) → normal, y opp i bildet."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * hoyde / (2 * mm_per_px); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * hoyde / (2 * mm_per_px)
    n = np.stack([-dx, dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)


def lagre(navn, n, ru, q=90):
    """ru rundt 1,0 (0..2). Normalen lagres forsterket (std 0,25) så 8 bit og komprimering ikke ødelegger den; faktoren skrives ut til DETALJ i equipment-material.ts."""
    if BARE and navn not in BARE:
        return
    k = n[..., :2].std() / 0.25; n = n.copy(); n[..., :2] = np.clip(n[..., :2] / k, -1, 1)
    a = np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, np.clip(ru * 0.5, 0, 1)], -1)
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{ut}/{navn}.webp', quality=q, method=6)
    print(navn, os.path.getsize(f'{ut}/{navn}.webp') // 1024, 'kB', f'n = {k:.3f}')


def hent(sti, n=N):
    return np.asarray(Image.open(f'{inn}/{sti}').convert('L').resize((n, n), Image.LANCZOS), float) / 255


flat = lambda: np.dstack([np.zeros((N, N)), np.zeros((N, N)), np.ones((N, N))])

# hammerlakk: myke gryter 3–4 mm med litt appelsinhud
h = stoy(60, 2.6, 7); h = np.tanh(h * 0.9) + 0.18 * stoy(60, 0.9, 2.2)
lagre('hammer', normal(h, 60 / N, 0.045), 1 + 0.04 * stoy(60, 8, 60) + 0.03 * h)
# plastkorn (VDI 27)
h = stoy(26, 0.16, 0.6); lagre('korn', normal(np.tanh(h), 26 / N, 0.010), 1 + 0.03 * stoy(26, 6, 26))
# støpt og sandblåst metall
h = stoy(30, 0.22, 1.1) + 0.5 * stoy(30, 1.2, 4); lagre('stoept', normal(h, 30 / N, 0.0042), 1 + 0.03 * stoy(30, 6, 30))
# gummi
h = stoy(30, 0.25, 1.6); lagre('gummi', normal(h, 30 / N, 0.006), 1 + 0.04 * stoy(30, 5, 30))
# børstet metall: riper langs v
h = stoy(40, 0.09, 1.2, aniso=60) + 0.4 * stoy(40, 0.4, 5, aniso=90); lagre('borstet', normal(h, 40 / N, 0.0011), 1 + 0.05 * h + 0.035 * stoy(40, 12, 40))
# slitt: håndflekker og fine riper
s3, s5, im = hent('Scratches003/Scratches003_1K-JPG_Opacity.jpg'), hent('Scratches005/Scratches005_1K-JPG_Opacity.jpg'), hent('SurfaceImperfections003/SurfaceImperfections003_1K-JPG_Opacity.jpg')
r = np.clip(s3 * 0.7 + s5 * 0.6, 0, 1); im = (im - im.mean()) / im.std(); lagre('slitt', normal(-r, 90 / N, 0.03), 0.95 + 0.16 * im + 1.6 * r + 0.10 * stoy(90, 6, 60), 90)
# papirfiber
S = 1024; bl = Image.new('F', (S, S)); acc = np.zeros((S, S))
for lag in range(10):
    im_ = Image.new('L', (S, S)); d = ImageDraw.Draw(im_)
    for _ in range(420):
        x, y, a, L = *(rng.random(2) * S), rng.random() * 6.28, rng.uniform(40, 150); p = [(x, y)]; k = rng.normal(0, 0.02)
        for _ in range(12):
            a += k * L / 12 + rng.normal(0, 0.12); x += np.cos(a) * L / 12; y += np.sin(a) * L / 12; p.append((x, y))
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -160 < p[0][0] + ox < S + 160 and -160 < p[0][1] + oy < S + 160:
                    d.line([(a_ + ox, b_ + oy) for a_, b_ in p], fill=int(rng.uniform(90, 255)), width=int(rng.integers(2, 6)))
    acc += np.asarray(im_, float) / 255
acc = np.asarray(Image.fromarray(np.clip(acc * 40, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)).resize((N, N), Image.BOX), float); acc = (acc - acc.mean()) / acc.std()
lagre('papir', normal(acc, 25 / N, 0.018), 1 + 0.05 * acc)
# vikling: 12 tråder per flis langs v, med litt ujevn avstand; ruheten går opp i skyggen mellom trådene
P = 12; y, x = np.mgrid[0:N, 0:N] / N; f = y * P + 0.05 * np.sin(2 * np.pi * (y * 3 + 0.3)) + 0.035 * np.sin(2 * np.pi * (y * 7 + x)) + 0.02 * np.sin(2 * np.pi * 2 * x); d = (f % 1) * 2 - 1
nn = np.dstack([0.02 * stoy(20, 2, 8), np.clip(d, -0.93, 0.93), np.ones((N, N))]); nn[..., 2] = np.sqrt(np.clip(1 - nn[..., 1] ** 2, 0.05, 1)); lagre('vikling', nn, 1 + 0.9 * np.clip(np.abs(d) - 0.72, 0, 1) / 0.28 + 0.05 * stoy(20, 3, 12), 92)
# skall: porer på sitrusfrukt, 1–1,5 mm
h = stoy(22, 0.9, 2.0); h = np.minimum(h, 0.5) + 0.25 * stoy(22, 3, 9); lagre('skall', normal(h, 22 / N, 0.10), 1 + 0.10 * np.clip(-h, 0, 2) + 0.03 * stoy(22, 5, 22))
# trådnett: 1,25 mm deling, 0,42 mm tråd; alfa i egen kanal
P = 8; y, x = np.mgrid[0:N, 0:N] / N * P; w = 0.42 / 1.25 / 2
def traad(u, v):
    d = (u % 1) - 0.5; o = np.where(np.floor(u) % 2 == 0, 1, -1); z = 0.5 * o * np.cos(np.pi * v); inne = np.abs(d) < w
    return np.where(inne, z * 0.42 + np.sqrt(np.clip(w * w - d * d, 0, None)) * 2, -9), d / w
hv, dv = traad(x, y); hh, dh = traad(y, x); opp = hv > hh; hoy = np.maximum(hv, hh); al = hoy > -5
nx = np.where(opp, dv, 0) * 0.85; ny = np.where(opp, 0, -dh) * 0.85; nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0.05, 1)); nn = np.stack([nx, ny, nz], -1); nn[~al] = [0, 0, 1]
a = np.dstack([nn[..., 0] * 0.5 + 0.5, nn[..., 1] * 0.5 + 0.5, np.full((N, N), 0.5), al.astype(float)])
Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').resize((256, 256), Image.LANCZOS).save(f'{ut}/nett.webp', quality=92, method=6); print('nett', os.path.getsize(f'{ut}/nett.webp') // 1024)
# bøk
# løftes fra rosabrun til lys, varm bøk, og kontrasten dempes
c = np.asarray(Image.open(f'{inn}/Wood058/Wood058_1K-JPG_Color.jpg').convert('RGB'), float) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
c = np.array([0.50, 0.335, 0.185]) * (c / c.reshape(-1, 3).mean(0)) ** np.array([0.62, 0.72, 0.85]); c = np.clip(np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055), 0, 1)
c = Image.fromarray((c * 255 + 0.5).astype(np.uint8)); c.save(f'{ut}/tre-farge.webp', quality=82, method=6); print('tre-farge', os.path.getsize(f'{ut}/tre-farge.webp') // 1024, 'snitt', np.asarray(c).reshape(-1, 3).mean(0))
n = np.asarray(Image.open(f'{inn}/Wood058/Wood058_1K-JPG_NormalGL.jpg').convert('RGB').resize((N, N), Image.LANCZOS), float) / 127.5 - 1; ru = hent('Wood058/Wood058_1K-JPG_Roughness.jpg'); lagre('tre', n, ru / ru.mean(), 86)
