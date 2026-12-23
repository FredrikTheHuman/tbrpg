"""Regner ut lysdata fra de rendrede omgivelsene (nøkkellys, skyggeretninger), utsikten og benkekartene.
Kjør etter `rom.py env` for begge moduser: python rom_lys.py"""
import bpy, os, json, math, numpy as np
from PIL import Image
ARB = os.environ.get('ROM_ARB', '/tmp/claude-0/s/097228059219/scratchpad/rom'); UT = os.environ.get('ROM_UT') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets'))
VINDU = [(-3.05, -1.55), (-1.25, .25), (.55, 2.05), (2.35, 3.85)]; Y = (.12, 1.62); VX = -4.4; ROT = 99.0; ANDEL = .5; LMAX = 6.0
import re; kilde = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rom.py')).read()
def L(n): return eval(re.search(rf'\b{n} = (dict\(.*?\))', kilde).group(1))
DAG, MORKT = L('DAG'), L('MORKT'); K = lambda n: eval(re.search(rf'\b{n} = (\(.*?\))', kilde).group(1)); SKUMRING, GARDIN = K('SKUMRING'), K('GARDIN')

def les(f): im = bpy.data.images.load(f); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[..., :3]
def krymp(a, k): h, w = a.shape[:2]; return a.reshape(h // k, k, w // k, k, 3).mean((1, 3))
LUM = np.array([.2126, .7152, .0722])

def analyse(f, gevinst=1):
    a = krymp(les(f) / gevinst, 4); h, w = a.shape[:2]; az = ((np.arange(w) + .5) / w - .5) * 2 * math.pi; el = ((np.arange(h) + .5) / h - .5) * math.pi
    AZ, EL = np.meshgrid(az, el); d = np.stack([np.cos(EL) * np.cos(AZ), np.sin(EL), np.cos(EL) * np.sin(AZ)], -1); dw = np.cos(EL) * (2 * math.pi / w) * (math.pi / h)
    with np.errstate(divide='ignore', invalid='ignore'): t = np.where(d[..., 0] < -.05, VX / d[..., 0], 1e9)
    y, z = .15 + d[..., 1] * t, d[..., 2] * t; m = np.zeros((h, w), bool)
    for q in VINDU: m |= (y > Y[0]) & (y < Y[1]) & (z > q[0]) & (z < q[1])
    E = np.einsum('ijc,ijk,ij->ck', a, d, dw * m); r = LUM @ E; n = np.linalg.norm(r) + 1e-9; r = r / n; I = E @ r * ANDEL
    benk = (a * (np.maximum(d[..., 1], 0) * dw)[..., None]).sum((0, 1)) / math.pi; vb = (a * (np.maximum(d[..., 1], 0) * dw * m)[..., None]).sum((0, 1)) / math.pi
    print(os.path.basename(f), 'D benk', benk.round(4), 'herav vindu', vb.round(3), 'nøkkel', r.round(3), I.round(3), 'maks vindu', a[m].max().round(1), 'maks', a.max().round(1))
    p = (a @ LUM) * np.clip(d[..., 1] - .03, 0, 1) * dw; p[: h // 2] = 0; rad = p.sum(1); cr = np.cumsum(rad) / rad.sum(); N = 128; ut = []
    for i in range(N):
        u, v = (.5 + (i + 1) * .7548776662) % 1, (.5 + (i + 1) * .5698402910) % 1; j = min(np.searchsorted(cr, u), h - 1); c = np.cumsum(p[j]) / rad[j]; k = min(np.searchsorted(c, v), w - 1); q = a[j, k]; ut.append([*d[j, k].round(4).tolist(), *(q / (q @ LUM) / N).round(5).tolist()])
    f_ = I / I.max(); return dict(nokkel=dict(retning=r.round(4).tolist(), farge=f_.round(4).tolist(), intensitet=round(float(I.max()), 4)), prover=ut)

def utsikt(maks=2.6):
    H = les(f'{ARB}/hdri/snowy_hillside_4k.hdr'); hh, hw = H.shape[:2]; w, h = 2048, 1024; az = ((np.arange(w) + .5) / w - .5) * math.pi; el = ((np.arange(h) + .5) / h - .5) * math.pi / 2; AZ, EL = np.meshgrid(az, el)
    vx, vy, vz = -np.cos(EL) * np.cos(AZ), np.sin(EL), -np.cos(EL) * np.sin(AZ); u = (.5 - (np.arctan2(-vz, vx) / (2 * math.pi) + ROT / 360)) % 1; v = EL / math.pi + .5
    x, y = u * hw - .5, v * hh - .5; x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = (x - x0)[..., None], (y - y0)[..., None]; g = lambda i, j: H[np.clip(j, 0, hh - 1), i % hw]
    c = (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy; c = c / maks; c = c / (1 + np.maximum(c - .55, 0) * .9); c = np.clip(c, 0, 1); s = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
    Image.fromarray((s[::-1] * 255 + .5).astype(np.uint8)).save(f'{UT}/rom-utsikt.webp', quality=80, method=6); return maks

if __name__ == '__main__':
    D = dict(andel=ANDEL, lmax=LMAX, gevinst=dict(kart=128, hjorne=4), vinduer=dict(x=VX, y=Y, z=VINDU), utsikt=dict(rot=ROT, maks=utsikt(), styrke=DAG['himmel'] * .35, mork=[round(q * MORKT['himmel'] / DAG['himmel'], 5) for q in SKUMRING]), led=dict(led=[DAG['led'], max(MORKT['led'], .005)], led_avtrekk=[DAG['avtrekk'], MORKT['avtrekk']], nodlys=[DAG['nod'], MORKT['nod']]))
    D['gardin'] = [round(q * MORKT['gardin'], 5) for q in GARDIN]
    D['dag'] = analyse(f'{UT}/rom-omgivelse-dag.exr'); m = f'{UT}/rom-omgivelse-morkt.exr'; D['morkt'] = analyse(m, 128)
    json.dump(D, open(f'{UT}/rom.json', 'w'), separators=(',', ':'))
    for n, q in (('farge', 86), ('normal', 84), ('ruhet', 80), ('slitasje', 78)): Image.open(f'{ARB}/ferdig/benk_{n}.png').save(f'{UT}/rom-benk-{n}.webp', quality=q, method=6)
    for f in sorted(os.listdir(UT)):
        if f.startswith('rom'): print(f, os.path.getsize(f'{UT}/{f}') // 1024, 'kB')
