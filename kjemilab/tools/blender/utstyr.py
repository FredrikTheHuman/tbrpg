"""Bygger alt utstyr: GLB, AO-atlas, ankere.

  bvenv/bin/python tools/blender/utstyr.py [--sett hoved|strom] [--uten-ao] [--spp 96] [--bare vekt,stativ --ref mappe] [--az 28 --el 16]

To filer: utstyr.glb (lastes ved start) og utstyr-strom.glb (strømlære, lastes når noe derfra tas fram). Ankerne til begge
havner i src/lab/anchors.ts (strømlæren via anchors-strom.ts). --sett bygger bare den ene filen på nytt, men alle ankere skrives.
"""
import argparse
import importlib
import os
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import utstyr_eksport as E

ROT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
SETT = {'hoved': dict(fil='utstyr', moduler=('stativ', 'varme', 'instrument', 'glass', 'elektro', 'verktoy'), S=2048), 'strom': dict(fil='utstyr-strom', moduler=('strom',), S=1024)}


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
        b = E.bygg([f() for f in funksjoner(navn)]); alt[s['fil']] = b
        if a.sett and a.sett != navn:
            continue
        E.pakk(b, s['S'])
        if not a.uten_ao:
            E.bak_ao(b, os.path.join(ut, s['fil'] + '-ao.webp'), S=s['S'], spp=a.spp)
        E.skriv_glb(b, os.path.join(ut, s['fil'] + '.glb'))
    E.skriv_ankere(alt, os.path.join(ROT, 'src/lab'))
