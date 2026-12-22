"""Bygger alt utstyr: GLB, AO-atlas, ankere.

  bvenv/bin/python tools/blender/utstyr.py [--uten-ao] [--spp 96] [--bare vekt,stativ --ref mappe] [--az 28 --el 16]
"""
import argparse
import os
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import utstyr_eksport as E

ROT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))


def alle():
    import importlib
    ut = []
    for n in ('stativ', 'varme', 'instrument', 'glass', 'elektro', 'verktoy'):
        if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'utstyr_{n}.py')):
            ut += importlib.import_module(f'utstyr_{n}').ALLE
    return ut


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--uten-ao', action='store_true'); p.add_argument('--spp', type=int, default=96)
    p.add_argument('--bare'); p.add_argument('--ref'); p.add_argument('--az', type=float, default=28); p.add_argument('--el', type=float, default=16)
    p.add_argument('--avst', type=float); p.add_argument('--maal'); p.add_argument('--hdr', default=os.path.join(ROT, 'dev/utstyr-miljo.hdr'))
    a = p.parse_args(); F = alle()
    if a.bare:
        F = [f for f in F if f.__name__ in a.bare.split(',')]
    b = E.bygg([f() for f in F])
    if a.ref:
        for n, d in b.items():
            E.referanse(d, os.path.join(a.ref, n + '.png'), a.hdr, a.az, a.el, a.avst, maal=[float(x) for x in a.maal.split(',')] if a.maal else None)
        sys.exit()
    ut = os.path.join(ROT, 'public/assets')
    E.pakk(b)
    if not a.uten_ao:
        E.bak_ao(b, os.path.join(ut, 'utstyr-ao.webp'), spp=a.spp)
    E.skriv_glb(b, os.path.join(ut, 'utstyr.glb')); E.skriv_ankere(b, os.path.join(ROT, 'src/lab/anchors.ts'))
