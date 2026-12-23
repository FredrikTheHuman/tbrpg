"""Bygger alt utstyr: GLB, AO-atlas, ankere.

  bvenv/bin/python tools/blender/utstyr.py [--sett hoved|strom|ekstra|fag] [--uten-ao] [--spp 96] [--bare vekt,stativ --ref mappe] [--az 28 --el 16]

Fire filer: utstyr.glb (lastes ved start), utstyr-strom.glb (strømlære), utstyr-ekstra.glb (smeltepunkt, fotosyntese, mat, tørking …) og
utstyr-fag.glb (leirtrekant, hel propp, laboratorieløft, kolbeklemme …), som lastes når noe derfra tas fram. Ankerne havner i src/lab/anchors.ts,
som fletter inn anchors-strom.ts, anchors-ekstra.ts og anchors-fag.ts.
--sett bygger og skriver bare den ene pakken og ankerfila som hører til.
"""
import argparse
import importlib
import os
import subprocess
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import utstyr_eksport as E

ROT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
SETT = {'hoved': dict(fil='utstyr', moduler=('stativ', 'varme', 'instrument', 'glass', 'elektro', 'verktoy'), S=2048), 'strom': dict(fil='utstyr-strom', moduler=('strom',), S=1024),
        'ekstra': dict(fil='utstyr-ekstra', moduler=('ekstra',), S=1024), 'fag': dict(fil='utstyr-fag', moduler=('fag',), S=1024)}


def funksjoner(sett):
    return [f for n in SETT[sett]['moduler'] for f in importlib.import_module(f'utstyr_{n}').ALLE]


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--uten-ao', action='store_true'); p.add_argument('--spp', type=int, default=96); p.add_argument('--sett', choices=list(SETT))
    p.add_argument('--bare'); p.add_argument('--ref'); p.add_argument('--az', type=float, default=28); p.add_argument('--el', type=float, default=16)
    p.add_argument('--avst', type=float); p.add_argument('--maal'); p.add_argument('--hdr', default=os.path.join(ROT, 'dev/utstyr-miljo.hdr'))
    a = p.parse_args(); ut = os.path.join(ROT, 'public/assets')
    if a.bare:
        b = E.bygg([f() for s in SETT for f in funksjoner(s) if f.__name__ in a.bare.split(',')])
        for n, d in b.items():
            E.referanse(d, os.path.join(a.ref, n + '.png'), a.hdr, a.az, a.el, a.avst, maal=[float(x) for x in a.maal.split(',')] if a.maal else None)
        sys.exit()
    alt = {}
    for navn, s in SETT.items():
        if a.sett and a.sett != navn:
            continue
        b = E.bygg([f() for f in funksjoner(navn)]); alt[s['fil']] = b
        E.pakk(b, s['S'])
        if not a.uten_ao:
            E.bak_ao(b, os.path.join(ut, s['fil'] + '-ao.webp'), S=s['S'], spp=a.spp)
        E.skriv_glb(b, os.path.join(ut, s['fil'] + '.glb'))
        # Alle settene pakkes med meshopt. three og appen kan lese dem slik.
        subprocess.run(['node', os.path.join(ROT, 'tools/blender/utstyr_pakk.mjs'), os.path.join(ut, s['fil'] + '.glb')], check=True)
    E.skriv_ankere(alt, os.path.join(ROT, 'src/lab'))
