"""PBR-verdier. lin = lineær baseColor (metaller: F0 fra målte n,k), ru = ruhet, me = metall.
detalj = navn på flisbar detaljtekstur (lages av utstyr_teksturer.py, brukes av equipment.ts)."""

UV_SKALA = 16.0  # uv0 lagres som uint16 over 16 dm


def hx(s):
    c = [int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(round(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4, 4) for x in c)


def M(farge, ru, me=0, detalj=None, **k):
    d = dict(lin=hx(farge) if isinstance(farge, str) else farge, ru=ru, me=me)
    if detalj:
        d['detalj'] = detalj
    d.update(k); return d


MATERIALER = {
    # metaller
    'staal': M((0.60, 0.585, 0.565), 0.30, 1, 'slitt'),
    'staal_borstet': M((0.58, 0.57, 0.555), 0.34, 1, 'borstet'),
    'krom': M((0.62, 0.63, 0.64), 0.14, 1, 'slitt'),
    'nikkel': M((0.66, 0.605, 0.53), 0.26, 1, 'slitt'),
    'messing': M((0.74, 0.55, 0.25), 0.34, 1, 'slitt'),
    'aluminium': M((0.72, 0.725, 0.735), 0.42, 1, 'stoept'),
    'alu_folie': M((0.88, 0.885, 0.89), 0.24, 1, 'slitt'),
    'svartstaal': M((0.085, 0.078, 0.072), 0.55, 0.7, 'stoept'),
    'nett': M((0.42, 0.40, 0.37), 0.42, 1, 'nett', utklipp=True),
    'el': M((0.8, 0.8, 0.8), 0.35, 1, 'borstet', dynamisk=True),
    'platina': M((0.68, 0.64, 0.59), 0.28, 1, 'slitt'),
    'wolfram': M((0.35, 0.33, 0.32), 0.4, 1),
    # lakkert og støpt
    'lakk_graa': M('#5e6364', 0.40, 0, 'hammer', klarlakk=0.35),
    'lakk_blaa': M('#3f5a70', 0.40, 0, 'hammer', klarlakk=0.35),
    'pulverlakk_lys': M('#cfd1cf', 0.50, 0, 'korn'),
    'pulverlakk_moerk': M('#3a3e42', 0.50, 0, 'korn'),
    # plast og gummi
    'plast_lys': M('#d6d7d3', 0.46, 0, 'korn'),
    'plast_graa': M('#8d9294', 0.48, 0, 'korn'),
    'plast_moerk': M('#2b2e31', 0.46, 0, 'korn'),
    'plast_svart': M('#151617', 0.40, 0, 'korn'),
    'plast_blaa': M('#1f4f86', 0.42, 0, 'korn'),
    'plast_roed': M('#a3181b', 0.38, 0, 'korn'),
    'plast_groenn': M('#1f6b3a', 0.38, 0, 'korn'),
    'plast_gul': M('#d9a21b', 0.50, 0, 'korn'),
    'bakelitt': M('#1d1210', 0.26, 0, 'slitt'),
    'plast_hvit': M('#e6e6e2', 0.36, 0, 'korn'),
    'ptfe': M('#eceae4', 0.42),
    'gummi': M('#1c1c1d', 0.80, 0, 'gummi'),
    'gummi_roed': M('#8f3a2c', 0.72, 0, 'gummi'),
    'gummi_graa': M('#6d6f70', 0.75, 0, 'gummi'),
    'silikon': M('#b9a98c', 0.48, 0, 'gummi'),
    'ledning': M('#1a1b1c', 0.50, 0, 'gummi'),
    'spor': M('#0b0b0b', 0.7, 0.3),
    'moerke': M('#050505', 0.9),
    # keramikk, tre, papir
    'keramikk': M('#edeeea', 0.10, 0, 'slitt', klarlakk=0.0),
    'porselen': M('#efeee9', 0.14, 0, 'slitt'),
    'bisk': M('#e4ded2', 0.75, 0, 'papir'),
    'fiberkeramikk': M('#dcd9d1', 0.92, 0, 'papir'),
    'kork': M('#c39d70', 0.88, 0, 'papir'),
    'nett_kant': M((0.40, 0.385, 0.36), 0.45, 1, 'stoept'),
    'bok': M((1.0, 1.0, 1.0), 0.58, 0, 'tre'),
    'flis': M((0.98, 0.95, 0.9), 0.76, 0, 'tre'),
    'papir': M('#efece2', 0.88, 0, 'papir', dynamisk=True),
    'voks': M('#eeebe0', 0.42),
    'veke': M('#e8e0cc', 0.95, 0, 'papir'),
    'libelle': M('#b6c83a', 0.05, 0, klarlakk=1.0),
    'sprit': M('#8a0707', 0.12, 0),
    'emalje': M('#f2f1ec', 0.30, 0),
    'elektrolytt': M((0.78, 0.84, 0.86), 0.05, 0),
    'solv': M((0.86, 0.85, 0.82), 0.22, 1, 'slitt'),
    'kobber': M((0.86, 0.52, 0.35), 0.28, 1, 'slitt'),
    'gele': M((0.80, 0.82, 0.80), 0.25, 0),
    'bomull': M('#f0eee8', 0.95, 0, 'papir'),
    'vaeske': M((0.9, 0.95, 0.97), 0.03, 0),
    'pulver': M((0.8, 0.8, 0.8), 0.95, 0, 'papir'),
    'ldpe': M((0.86, 0.88, 0.88), 0.38, 0),
    'merkestrek': M('#7a3d1c', 0.4), 'merkeblaa': M('#2c5fa8', 0.4), 'merkegul': M('#c9a227', 0.4), 'merkehvit': M('#f1f0ea', 0.4),
    'glod': M((0.68, 0.64, 0.59), 0.30, 1),
    'brann': M((1, 1, 1), 0.7, 0),
    'smeltevoks': M('#e9e4d2', 0.06),
    'indikatorpapir': M((1, 1, 1), 0.9, 0, 'papir'),
    'kromatogram': M((1, 1, 1), 0.92, 0, 'papir'),
    'lakk_roed': M('#a81c1a', 0.3, 0, 'hammer', klarlakk=0.4), 'lakk_hvit': M('#e6e5df', 0.3, 0, 'hammer', klarlakk=0.4),
    'nitril': M('#3f74b8', 0.52, 0, 'gummi'),
    'polykarbonat': M((0.95, 0.97, 1.0), 0.05, 0), 'polykarbonat_kant': M((0.6, 0.68, 0.72), 0.2, 0),
    'isolasjon': M((1, 1, 1), 0.42, 0, 'korn'),
    'solvklorid': M('#5a5458', 0.8, 0, 'papir'),
    'grafitt': M('#2a2b2d', 0.46, 0.25, 'gummi'),
    'kapillar': M('#e9e6df', 0.3, 0),
    # strømlære
    'plast_sokkel': M('#d5d3cb', 0.44, 0, 'korn'),
    'plast_propell': M('#c3341d', 0.34, 0, 'korn'),
    'kabel_roed': M('#a31618', 0.46, 0, 'gummi'),
    'kartong': M('#26282a', 0.85, 0, 'papir'),
    'epoksy': M('#141516', 0.36, 0, 'korn'),
    'epoksy_groenn': M('#2f5a4a', 0.28, 0, 'slitt', klarlakk=0.4),
    'fortinnet': M((0.68, 0.67, 0.65), 0.30, 1, 'slitt'),
    'loddetinn': M((0.60, 0.595, 0.58), 0.24, 1, 'slitt'),
    'keramikk_ru': M('#e3ddd0', 0.62, 0, 'papir'),
    'konstantan': M((0.62, 0.55, 0.46), 0.36, 1, 'vikling', mm=9.6),
    'lakktraad': M((0.80, 0.33, 0.13), 0.24, 1, 'vikling', mm=5.6, klarlakk=0.5),
    'lakktraad_grov': M((0.80, 0.33, 0.13), 0.24, 1, 'vikling', mm=12.0, klarlakk=0.5),
    'lakktraad_glatt': M((0.80, 0.33, 0.13), 0.24, 1, 'slitt', klarlakk=0.5),
    'jernkjerne': M((0.40, 0.385, 0.37), 0.38, 1, 'borstet'),
    'membran': M((0.72, 0.55, 0.27), 0.3, 1),
    'naal_roed': M('#b31217', 0.32, 0, klarlakk=0.6), 'naal_staal': M((0.30, 0.34, 0.42), 0.22, 1),
    'binders': M((0.66, 0.655, 0.64), 0.22, 1, 'slitt'),
    'gloedetraad': M((0.30, 0.28, 0.26), 0.42, 0.9, 'slitt', dynamisk=True),
    'stilk': M('#5b4a2c', 0.8, 0, 'papir'), 'trykk:sitron': M((1, 1, 1), 0.40, 0, 'skall', klarlakk=0.2), 'trykk:appelsin': M((1, 1, 1), 0.42, 0, 'skall', klarlakk=0.2), 'trykk:eple': M((1, 1, 1), 0.30, 0, 'slitt', klarlakk=0.3), 'trykk:potet': M((1, 1, 1), 0.82, 0, 'papir'),
    'svidd': M('#2a2522', 0.7, 0.3), 'sotglass': M('#17120e', 0.5), 'ledlinse': M((1, 1, 1), 0.10, 0),
    # ekstrapakken
    'alu_folie:krollet': M((0.88, 0.885, 0.89), 0.22, 1, 'slitt'),
    'plante': M('#517f22', 0.55, 0), 'plante_snitt': M('#b9c48a', 0.5, 0),
    'mat': M('#d8b482', 0.52, 0, 'papir'), 'mat:cashew': M('#d9b67c', 0.46, 0, 'gummi'), 'mat:peanott': M('#d6b07c', 0.50, 0, 'gummi'), 'mat:potetgull': M('#e6bf66', 0.42, 0, 'gummi'),
    'mat:knekkebrod': M('#a97b48', 0.90, 0, 'papir'), 'mat:fro': M('#8a6a35', 0.5, 0, 'gummi'),
    'stoff': M((0.9, 0.9, 0.9), 0.85, 0), 'torkemiddel': M('#e27a1c', 0.22, 0),
    # glass og visning
    'merke': M((0.05, 0.05, 0.05), 0.5, 0),
    'glass': M((1, 1, 1), 0.03, 0),
    'slip': M((0.93, 0.94, 0.94), 0.55, 0),
    'vindu': M((0.02, 0.02, 0.02), 0.06, 0),
    'trykk': M((1, 1, 1), 0.42, 0),
    'lcd': M((0.55, 0.60, 0.50), 0.30, 0),
    'led': M((0.01, 0.01, 0.01), 0.10, 0),
    'lys': M((0.5, 0.5, 0.5), 0.3, 0),
    # fagpakken
    'leire': M('#ddd2bf', 0.86, 0, 'papir'), 'gloedetraadstaal': M((0.42, 0.40, 0.385), 0.5, 1, 'slitt'), 'vinyl': M('#8a2320', 0.46, 0, 'gummi'),
    'blyanttre': M('#c9a27a', 0.72, 0, 'papir'), 'blyantlakk': M('#1f5a41', 0.28, 0, klarlakk=0.6), 'blyantring': M('#d8b24a', 0.3, 0, klarlakk=0.4),
}
