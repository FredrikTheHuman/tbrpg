"""Modellerer skolelaboratoriet. Importeres av rom.py. Mål i meter, benkeplaten i y = 0, gulv i -0,90."""
import bpy, math, random, os
from mathutils import Matrix, Vector
from rom_lib import *

GULV, TAK = -.90, 1.95
X0, X1, Z0, Z1 = -4.4, 4.4, -3.4, 4.6
VINDU = [(-3.05, -1.55), (-1.25, .25), (.55, 2.05), (2.35, 3.85)]; VB, VT = .12, 1.62     # z-spenn, underkant, overkant
LED = [(x, z) for z in (-1.75, .65, 3.05) for x in (-2.7, .3, 3.3)]                        # senter på 1,2 × 0,3-armaturer

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c] + [1]

def materialer(T):
    def bilde(n, farge): im = bpy.data.images.load(f'{T}/{n}.png', check_existing=True); im.colorspace_settings.name = 'sRGB' if farge else 'Non-Color'; return im
    def M(navn, farge, ruhet=.5, normal=None, nst=1, metall=0, spek=.5, st=1.0, fast=False, emis=0, klipp=None):
        m = bpy.data.materials.new(navn); nt = m.node_tree; b = nt.nodes['Principled BSDF']; STR[navn] = st
        if fast: STR_FAST.add(navn)
        def tex(n, f): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bilde(n, f); return t
        if farge.startswith('#'): b.inputs['Base Color'].default_value = lin(farge)
        else:
            t = tex(farge, True); nt.links.new(t.outputs[0], b.inputs['Base Color'])
            if emis: nt.links.new(t.outputs[0], b.inputs['Emission Color'])
        if isinstance(ruhet, str): nt.links.new(tex(ruhet, False).outputs[0], b.inputs['Roughness'])
        else: b.inputs['Roughness'].default_value = ruhet
        if normal: n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = nst; nt.links.new(tex(normal, False).outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], b.inputs['Normal'])
        b.inputs['Metallic'].default_value = metall; b.inputs['Specular IOR Level'].default_value = spek
        if emis: b.inputs['Emission Strength'].default_value = emis
        if emis and farge.startswith('#'): b.inputs['Emission Color'].default_value = lin(farge)
        return m
    M('vegg', '#dcdad2', .8, 'vegg_normal', .5, st=.16); M('himling', 'himling_farge', .9, 'himling_normal', .6, st=1.2, fast=True)
    M('gulv', 'gulv_farge', 'gulv_ruhet', st=1.0, fast=True); M('flis', 'flis_farge', 'flis_ruhet', 'flis_normal', .6, st=.604, fast=True)
    M('front', 'front_farge', 'tre_ruhet', 'tre_normal', .35, st=.9); M('skrog', '#dcdcd8', .5); M('sokkel', '#3a3d3f', .5); M('tre', 'tre_farge', 'tre_ruhet', 'tre_normal', .5, st=.7)
    M('topp', 'benk_farge', .38, 'benk_normal', .5, st=.4); M('kjerne', '#1b1c1e', .38)
    M('stal', '#a9abad', 'stal_ruhet', metall=1, st=.4); M('krom', '#d6d8da', .09, metall=1); M('messing', '#c9a45a', .25, metall=1); M('aluminium', '#b9bbbd', .32, metall=1)
    M('lakk', '#ecece8', .32); M('radiator', '#e9e9e4', .35); M('epoksy', '#c3c8c8', .3); M('keramikk', '#e4e6e3', .12)
    for n, h in dict(plast_hvit='#e8e8e4', plast_svart='#1a1b1d', plast_gul='#e2b10c', plast_bla='#2a5a94', plast_rod='#98281f', plast_gronn='#1b7d46', plast_graa='#8a9094').items(): M(n, h, .38)
    M('gummi', '#26282a', .7); M('papir', '#efece2', .8); M('stoff', '#5d6468', .9, 'stoff_normal', .5, st=.05); M('kork', '#b58a58', .85)
    M('tavle', 'tavle', .16); M('periodesystem', 'periodesystem', .28); M('skilt', 'skilt', .4); M('etikett', 'etiketter', .45); M('oppslag', 'oppslag', .75); M('klokke', 'klokke', .5); M('rodlakk', '#a8120d', .2)
    M('ravglass', '#1e0c04', .05, spek=.6); M('ravtomt', '#4f240b', .06, spek=.6); M('ravdunkel', '#3a1a08', .06, spek=.6); M('papp', '#a98a63', .85); M('blikk', '#a9adb0', .28, metall=1); M('hvitplast', '#ececе6'.replace('е', 'e'), .33)
    M('los_bla', '#1b6fc4', .05); M('los_gul', '#d9b419', .05); M('los_lilla', '#4a0f52', .05); M('los_gronn', '#2f9a5a', .05); M('los_vann', '#aebfc0', .05); M('pulver', '#eceae2', .95); M('pulver_bla', '#2f77c9', .8)
    M('led', '#fff6e6', .6, emis=7); M('nodlys', 'skilt', .4, emis=1.5); M('display', '#0b2a1c', .1)
    # benkeplaten: finskala farge + bruksspor i plateskala
    m = M('benkeplate', 'benk_farge', .36, 'benk_normal', .5, st=.4); nt = m.node_tree; b = nt.nodes['Principled BSDF']; uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'Plate'
    r = nt.nodes.new('ShaderNodeTexImage'); r.image = bilde('benk_ruhet', False); nt.links.new(uv.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Roughness'])
    s = nt.nodes.new('ShaderNodeTexImage'); s.image = bilde('benk_slitasje', False); nt.links.new(uv.outputs[0], s.inputs[0]); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    f = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image.name.startswith('benk_farge')); nt.links.new(f.outputs[0], mx.inputs[6]); nt.links.new(s.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    # tynt glass uten brytning: speiling etter Fresnel, resten rett gjennom (samme modell som i WebGL)
    m = bpy.data.materials.new('glass'); nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); mx = nt.nodes.new('ShaderNodeMixShader'); fr = nt.nodes.new('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.6
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .25; cr = nt.nodes.new('ShaderNodeMix'); cr.data_type = 'RGBA'; cr.inputs[6].default_value = (.97, .98, .975, 1); cr.inputs[7].default_value = (.45, .53, .51, 1)
    gl = nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .02; lp = nt.nodes.new('ShaderNodeLightPath'); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
    nt.links.new(lw.outputs[1], cr.inputs[0]); nt.links.new(cr.outputs[2], tr.inputs[0]); nt.links.new(lp.outputs['Is Shadow Ray'], inv.inputs[1]); nt.links.new(fr.outputs[0], mu.inputs[0]); nt.links.new(inv.outputs[0], mu.inputs[1]); nt.links.new(mu.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])

# ------------------------------------------------------------------ skall
def skall():
    boks('gulv', X0, X1, GULV - .1, GULV, Z0, Z1, 0, uten='y- x- x+ z- z+'); boks('himling', X0, X1, TAK, TAK + .1, Z0, Z1, 0, uten='y+ x- x+ z- z+')
    boks('vegg', X0, X1, GULV, TAK, Z0 - .1, Z0, 0, uten='z- x- x+ y- y+'); boks('vegg', X1, X1 + .1, GULV, TAK, Z0, Z1, 0, uten='x+ z- z+ y- y+'); boks('vegg', X0, X1, GULV, TAK, Z1, Z1 + .1, 0, uten='z+ x- x+ y- y+')
    # vindusveggen: felter rundt åpningene, 0,28 m dyp smyg
    D = .28; k = [Z0] + [z for w in VINDU for z in w] + [Z1]
    boks('vegg', X0 - D, X0, GULV, VB - .03, Z0, Z1, 0, uten='x- z- z+ y-'); boks('vegg', X0 - D, X0, VT, TAK, Z0, Z1, 0, uten='x- z- z+ y+')
    for a, b in zip(k[::2], k[1::2]): boks('vegg', X0 - D, X0, VB - .03, VT, a, b, 0, uten='x- y- y+')
    for a, b in VINDU:
        boks('lakk', X0 - D, X0 + .045, VB - .03, VB, a - .03, b + .03, .004, uten='x-')                              # vindusbrett
        x = X0 - D + .02; e = .055
        for q in ((VB, VB + e, a, b), (VT - e, VT, a, b)): boks('lakk', x, x + .07, *q, .004)
        for z in (a, b - e): boks('lakk', x, x + .07, VB + e, VT - e, z, z + e, .004)
        m = (a + b) / 2; boks('lakk', x, x + .07, VB + e, VT - e, m - .035, m + .035, .004)
        for s, t in ((a + e, m - .035), (m + .035, b - e)):                                                             # rammer og glasslist
            r = .042
            for q in ((VB + e + .003, VB + e + r, s + .003, t - .003), (VT - e - r, VT - e - .003, s + .003, t - .003), (VB + e + r, VT - e - r, s + .003, s + r), (VB + e + r, VT - e - r, t - r, t - .003)): boks('lakk', x + .012, x + .085, *q, .004)
            flate('glassrute', [(x + .04, VB + e + r, t - r), (x + .04, VB + e + r, s + r), (x + .04, VT - e - r, s + r), (x + .04, VT - e - r, t - r)], 'R')
        h = m + .05; boks('krom', x + .085, x + .10, .78, .84, h - .012, h + .012, .003, klasse='V'); boks('krom', x + .10, x + .112, .70, .815, h - .01, h + .01, .004, klasse='V')
        boks('lakk', X0 - .13, X0 - .05, VT - .075, VT, a + .01, b - .01, .006); sylinder('stoff', (0, 0, 0), .024, b - a - .06, 16, M=Matrix.Translation(V(X0 - .09, VT - .085, b - .03)) @ Matrix.Rotation(math.radians(90), 4, 'X'))
        # radiator med riller
        ra, rb, y0, y1 = a + .06, b - .06, -.76, -.10; ob = flate('radiator', [(X0 + .125, y0, rb), (X0 + .125, y0, ra), (X0 + .125, y1, ra), (X0 + .125, y1, rb)], 'V', nx=int((rb - ra) / .0067), ny=6)
        for v in ob.data.vertices:
            t = (-v.co.y - ra) / .0402 % 1; e2 = min((v.co.z - y0) / .03, (y1 - v.co.z) / .03, 1); v.co.x -= .007 * max(0, min(1, e2)) * (0.5 - 0.5 * math.cos(2 * math.pi * t)) ** 2
        boks('radiator', X0 + .045, X0 + .118, y0 + .01, y1 - .005, ra + .002, rb - .002, .003, uten='x-'); boks('radiator', X0 + .04, X0 + .127, y1 - .004, y1 + .006, ra - .003, rb + .003, .002)
        for i in range(int((rb - ra) / .03)): boks('sokkel', X0 + .055, X0 + .11, y1 + .0055, y1 + .0066, ra + .02 + i * .03, ra + .038 + i * .03, 0, klasse='V', uten='y-')
        ror('radiator', [(X0 + .08, GULV, rb + .05), (X0 + .08, y0 + .05, rb + .05), (X0 + .08, y0 + .05, rb)], .0075); sylinder('plast_hvit', (0, 0, 0), .019, .06, 20, .004, M=Matrix.Translation(V(X0 + .08, y0 + .05, rb + .05)) @ Matrix.Rotation(math.radians(90), 4, 'Y'))
    # gulvlist
    for q in ((X0, X1, GULV, GULV + .07, Z1 - .012, Z1), (X1 - .012, X1, GULV, GULV + .07, Z0, Z1), (X0, X0 + .012, GULV, GULV + .07, Z0, Z1)): boks('sokkel', *q, .003)
    for x, z in LED:                                                                                                   # innfelte LED-armaturer 1,2 × 0,3
        boks('led', x - .585, x + .585, TAK - .004, TAK + .02, z - .135, z + .135, .001, klasse='E', uten='y+'); w = .015
        for q in ((x - .6, x + .6, z - .15, z - .135), (x - .6, x + .6, z + .135, z + .15), (x - .6, x - .585, z - .135, z + .135), (x + .585, x + .6, z - .135, z + .135)): boks('lakk', q[0], q[1], TAK - .012, TAK + .02, q[2], q[3], .002, uten='y+', klasse='V')
    for x, z in ((-1.2, -.55), (1.8, 1.85), (-1.2, 3.65)):                                                             # tilluftsventil
        boks('lakk', x - .295, x + .295, TAK - .01, TAK, z - .295, z + .295, .004, uten='y+'); sylinder('lakk', (x, TAK - .03, z), .2, .022, 40, .006, klasse='V')
    sylinder('plast_hvit', (1.2, TAK - .045, -.6), .05, .045, 32, .012); sylinder('plast_rod', (1.232, TAK - .046, -.6), .003, .003, 8)
    # kabelkanal med stikkontakter over benken
    boks('lakk', -3.3, 2.25, .355, .455, Z0, Z0 + .055, .005, uten='z-')
    for x in (-2.75, -1.55, -.2, .35, 1.65): stikk(x, .405, Z0 + .0555)

def stikk(x, y, z):
    boks('plast_hvit', x - .075, x + .075, y - .04, y + .04, z, z + .009, .004, klasse='V', seg=3, uten='z-')
    for s in (-.036, .036):
        M = Matrix.Translation(V(x + s, y, z + .009)) @ Matrix.Rotation(math.radians(90), 4, 'X'); drei('plast_hvit', [(.0228, 0), (.0224, .0014), (.0208, .0014), (.0198, .0003), (0, .0003)], seg=28, M=M)
        for t in (-.0095, .0095): sylinder('plast_svart', (0, 0, 0), .0026, .0005, 10, 0, M=Matrix.Translation(V(x + s + t, y, z + .0094)) @ Matrix.Rotation(math.radians(90), 4, 'X'))

# ------------------------------------------------------------------ innredning
def handtak(x, y, z, l=.128, vert=True):
    a, b = ((x, y - l / 2, z), (x, y + l / 2, z)) if vert else ((x - l / 2, y, z), (x + l / 2, y, z))
    q = lambda p: (p[0], p[1], p[2] + .03); ror('stal', bue([a, q(a), q(b), b], .012, 5), .005, 10)

def modul(x, w, typ, zf, d=.56, sn=1):
    """Underskap. zf = plan for frontens ytterside, sn = +1 fronter mot +z, -1 mot -z."""
    y0, y1, g = GULV + .10, -.045, .0015
    def Z(a, b): return (zf - b, zf - a) if sn > 0 else (zf + a, zf + b)
    boks('skrog', x, x + w, y0, y1 + .015, *Z(.021, d), .001, uten='y+ y-')
    def fr(xa, xb, ya, yb): boks('front', xa + g, xb - g, ya + g, yb - g, *Z(0, .019), .0016, uten='z-' if sn > 0 else 'z+')
    hz = zf if sn > 0 else zf - .03
    if typ == 'skuff':
        h = [.15, .15, .2, y1 - y0 - .5]; y = y1
        for t in h: fr(x, x + w, y - t, y); handtak(x + w / 2, y - t / 2 if t < .21 else y - .10, hz, vert=False); y -= t
    elif typ == 'dor2':
        for i in (0, 1): fr(x + i * w / 2, x + (i + 1) * w / 2, y0, y1); handtak(x + w / 2 + (i - .5) * .07, y1 - .14, hz)
    else:
        fr(x, x + w, y1 - .15, y1); handtak(x + w / 2, y1 - .075, hz, vert=False); fr(x, x + w, y0, y1 - .15); handtak(x + (.05 if typ == 'dorV' else w - .05), y1 - .29, hz)

def plate(x0, x1, z0, z1, t=.022, hull=None, topp='topp', klasse='A'):
    """Kompaktlaminat: lys overflate, svart kjerne som synes i kanten."""
    f = .0016; R = [(x0, x1, z0, z1)] if not hull else [(x0, hull[0], z0, z1), (hull[1], x1, z0, z1), (hull[0], hull[1], z0, hull[2]), (hull[0], hull[1], hull[3], z1)]
    for a, b, c, d in R: boks('kjerne', a, b, -t, 0, c, d, f if not hull else 0, uten='y+', seg=1)
    if hull: f = 0
    for a, b, c, d in R:
        a, b, c, d = a + f * (a == x0), b - f * (b == x1), c + f * (c == z0), d - f * (d == z1); s = STR['topp']
        ob = flate(topp, [(a, 0, d), (b, 0, d), (b, 0, c), (a, 0, c)], klasse, uv=((a / s, -d / s), (b / s, -d / s), (b / s, -c / s), (a / s, -c / s)))
    return ob

def vask(mat, x0, x1, z0, z1, dyp=.2, r=.045, fl=.022):
    import bmesh
    bm = bmesh.new(); L = []
    def ring(o, y, rr):
        a, b, c, d = x0 - o, x1 + o, z0 - o, z1 + o; v = []
        for cx, cz, s in ((b - rr, d - rr, 0), (a + rr, d - rr, 90), (a + rr, c + rr, 180), (b - rr, c + rr, 270)):
            for i in range(9): t = math.radians(s + i * 11.25); v.append(bm.verts.new(V(cx + rr * math.cos(t), y, cz + rr * math.sin(t))))
        return v
    for o, y, rr in ((fl, 0, r + fl), (fl - .001, .0022, r + fl), (.004, .0028, r + .004), (.0, .001, r), (-.003, -.006, r), (-.008, -dyp + .035, r), (-.018, -dyp + .012, r), (-.04, -dyp, r * .8)): L.append(ring(o, y, rr))
    for a, b in zip(L, L[1:]):
        for i in range(36): bm.faces.new((a[i], a[(i + 1) % 36], b[(i + 1) % 36], b[i]))
    bunn = bm.faces.new(L[-1]); bm.normal_update()
    if bunn.normal.z < 0: bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    from rom_lib import _ferdig
    _ferdig(bm, 'vask', mat, 'A'); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    drei('krom', [(0, .001), (.02, .001), (.034, .003), (.038, .001), (.038, 0)][::-1], (cx, -dyp, cz), 28)
    for i in range(6): sylinder('plast_svart', (cx + .012 * math.cos(i * 1.047), -dyp + .0012, cz + .012 * math.sin(i * 1.047)), .0035, .0006, 8, 0)

def svanekran(x, z, sn=1, h=.30):
    drei('krom', [(0, .05), (.017, .05), (.0195, .046), (.0195, .012), (.027, .006), (.027, 0)][::-1], (x, 0, z), 32)
    R = .075; P = [(x, .045, z), (x, h, z)] + [(x, h + R * math.sin(t), z + sn * (R - R * math.cos(t))) for t in [math.pi * i / 16 for i in range(1, 17)]] + [(x, h - .035, z + sn * 2 * R)]
    ror('krom', P, .0095, 16); drei('krom', [(0, 0), (.0045, 0), (.006, .010), (.0048, .0105), (.0066, .021), (.0054, .0215), (.0072, .032), (.012, .034), (.012, .046), (.0095, .048)], (x, h - .083, z + sn * 2 * R), 20)
    sylinder('krom', (0, 0, 0), .012, .035, 20, .002, M=Matrix.Translation(V(x, .028, z)) @ Matrix.Rotation(math.radians(90), 4, 'Y')); ror('krom', bue([(x + .034, .028, z), (x + .048, .032, z), (x + .056, .09, z + sn * .02)], .01), lambda t: .0045 + .001 * t, 10)

def gasskran(x, z, ret=1):
    drei('epoksy', [(0, .098), (.012, .098), (.0165, .094), (.0165, .012), (.022, .008), (.029, .006), (.029, 0)][::-1], (x, 0, z), 32)
    for s in (-1, 1):
        M = Matrix.Translation(V(x, .072, z)) @ Matrix.Rotation(math.radians(90 * s), 4, 'Y')
        drei('krom', [(0, .010), (.0105, .010), (.0105, .040), (.0085, .042), (.0085, .052), (.0045, .053), (.0058, .058), (.0046, .0585), (.0056, .066), (.0044, .0665), (.0053, .074), (.0035, .080), (.0018, .080), (.0018, .06)], seg=20, M=M)
        cx = x + s * .030; sylinder('krom', (cx, .080, z), .006, .010, 16); boks('plast_gul', cx - .006, cx + .006, .089, .097, z - .008, z + .034, .003, seg=3, klasse='V')

SEG = 24
# radius, høyde til skulderen slutter, halsens andel av radien
FLASKER = {'rav': (.043, .150, .36), 'ravs': (.0345, .118, .36), 'ravl': (.0525, .188, .34), 'ravb': (.0400, .112, .62), 'klar': (.0430, .150, .36), 'klars': (.0345, .118, .36), 'duran': (.0430, .138, .46), 'durans': (.0350, .104, .52),
           'stopp': (.0400, .128, .34), 'ravstopp': (.0400, .128, .34), 'drypp': (.0215, .060, .40), 'plast': (.044, .105, 0), 'plasts': (.034, .082, 0), 'dunk': (.0365, .158, .42), 'blikk': (.041, .118, 0), 'eske': (.045, .10, 0)}
def bredde(t): return 2 * FLASKER[t][0] + .007
def flaske(x, z, typ, i, y=0, vri=None, fylt=None):
    """Beholder på hylle. i = etikettnr. rav* = brunt glass, duran = blå GL45-kork, stopp = slipt glasspropp, dunk = HDPE, blikk = metallboks, eske = papp."""
    v = random.uniform(-16, 16) if vri is None else vri; r, H, hf = FLASKER[typ]; hode = Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(math.radians(v - 90), 4, 'Z'); D = lambda m, p, dy=0, **k: drei(m, p, (0, dy, 0), k.pop('seg', SEG), M=hode, **k); lo, hi = .16 * H, random.uniform(.60, .70) * H
    if typ == 'eske':
        boks(random.choice(['papp', 'papir']), -r, r, 0, H, -.03, .03, .001, klasse='V', seg=1, M=Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(math.radians(v), 4, 'Z')); kol, rad = i % 4, i // 4; q = [Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(math.radians(v), 4, 'Z') @ V(a, b, .0306) for a, b in ((-r * .8, .02), (r * .8, .02), (r * .8, .075), (-r * .8, .075))]
        flate('etikett', [(p.x, p.z, -p.y) for p in q], 'V', uv=((kol / 4 + .002, 1 - (rad + 1) / 6 + .002), ((kol + 1) / 4 - .002, 1 - (rad + 1) / 6 + .002), ((kol + 1) / 4 - .002, 1 - rad / 6 - .002), (kol / 4 + .002, 1 - rad / 6 - .002))); return
    if typ == 'blikk':
        D('blikk', [(0, 0), (r - .001, 0), (r, .002), (r - .001, .004), (r - .001, H - .004), (r, H - .002), (r - .002, H), (r - .006, H - .004), (r * .72, H - .004), (r * .70, H + .003), (0, H + .003)], seg=32); lo, hi = .12 * H, .84 * H
    elif typ in ('plast', 'plasts'):
        D('hvitplast', [(0, 0), (r - .004, 0), (r, .005), (r, H - .012), (r - .006, H), (r - .008, H + .006)]); D(random.choice(['plast_hvit', 'plast_hvit', 'plast_svart', 'plast_bla', 'plast_rod']), [(r - .004, 0), (r - .001, .002), (r - .001, .018), (r - .004, .021), (0, .021)], H); hi = .82 * H
    elif typ == 'dunk':
        h = r * hf; D('hvitplast', [(0, 0), (r - .005, 0), (r, .006), (r, H - .034), (r * .96, H - .024), (r * .80, H - .010), (h * 1.25, H), (h, H + .005), (h, H + .012)], seg=32); D('plast_hvit', [(h + .004, 0), (h + .005, .001), (h + .0045, .020), (h + .002, .023), (0, .023)], H + .006)
    else:
        rav, glass = typ.startswith(('rav', 'drypp')), not typ.startswith(('rav', 'drypp')); hals = r * hf; topp = H + (.034 if typ != 'drypp' else .010); s = r / .043
        P = [(0, .002), (r - .006 * s, 0), (r, .006 * s), (r, H - .026 * s), (r * .93, H - .013 * s), (r * .7 + hals * .1, H - .003), (hals * 1.15, H + .006), (hals, H + .011), (hals, topp)]
        if rav:
            fyll = (random.uniform(.3, .95) if fylt is None else fylt) * H
            if fyll < H - .03 * s: D('ravglass', P[:3] + [(r, fyll)]); D(random.choice(['ravtomt', 'ravdunkel']), [(r, fyll)] + P[3:])
            else: D('ravglass', P[:6]); D('ravdunkel', P[5:])
        else:
            D('glass', P, seg=36, klasse='G'); ring('glass', x, y + H + .010, z, hals + .0012, .0016); fyll = (random.uniform(.35, .85) if fylt is None else fylt) * (H - .02); m = {0: 'los_bla', 6: 'los_gul', 4: 'los_lilla', 22: 'los_gronn', 9: 'los_vann', 13: 'los_vann', 2: 'los_vann', 1: 'pulver', 20: 'pulver', 15: 'pulver'}.get(i, 'los_vann')
            D(m, [(0, .004), (r - .007, .004), (r - .003, .009), (r - .003, fyll), (0, fyll)])
        if typ.endswith('stopp'):      # slipt propp med flat, åttekantet knott
            m = 'ravtomt' if rav else 'glass'; D(m, [(hals + .004, topp - .001), (hals + .005, topp + .002), (hals + .001, topp + .003), (hals * .62, topp + .006), (hals * .62, topp + .011), (hals * 1.15, topp + .016), (hals * 1.25, topp + .026), (hals * 1.0, topp + .031), (0, topp + .032)], seg=16, klasse='V' if rav else 'G')
        elif typ == 'drypp': D('plast_svart', [(hals + .0035, 0), (hals + .0035, .013), (hals + .001, .015), (.0048, .016)], topp - .008, seg=18); D('gummi', [(.0048, 0), (.0062, .004), (.0064, .018), (.0052, .026), (0, .029)], topp + .008, seg=16)
        elif typ.startswith('duran'): k = hals + .005; D('plast_bla', [(k + .001, 0), (k + .002, .001), (k + .002, .005), (k, .006), (k - .0015, .008)], topp - .024); D('plast_bla', [(k - .0005, 0), (k + .001, .001), (k + .001, .018), (k - .002, .0205), (0, .0205)], topp - .0155)
        else: k = hals + .0045; h = .023 if typ != 'ravb' else .019; D(random.choice(['plast_svart'] * 4 + ['plast_hvit', 'plast_bla', 'plast_rod']) if typ != 'ravb' else random.choice(['plast_hvit', 'plast_svart']), [(k - .002, 0), (k, .001), (k, h - .003), (k - .002, h), (0, h)], topp - .017)
        if typ == 'drypp': lo, hi = .16 * H, .74 * H
    kol, rad = i % 4, i // 4; b = min((hi - lo) * 1.5 / r / 2, 1.35) * random.uniform(.9, 1.0)
    D('etikett', [(r + .0004, lo), (r + .0004, hi)], a0=-b, a1=b, seg=16, uv=(kol / 4 + .002, 1 - (rad + 1) / 6 + .002, (kol + 1) / 4 - .002, 1 - rad / 6 - .002))

def rekke(x, x1, z, y, liste, dz=.012, luft=(.003, .012)):
    """Setter beholdere inntil hverandre slik folk gjør: ujevn avstand, litt fram og tilbake. Et tall i lista er tomrom i meter."""
    for q in liste:
        if isinstance(q, (int, float)): x += q; continue
        t, i, *k = q; b = bredde(t)
        if x + b > x1: return
        flaske(x + b / 2, z + random.uniform(-dz, dz), t, i, y, *k); x += b + random.uniform(*luft)

def ring(mat, x, y, z, R, r, M=None, seg=28, n=6):
    """Rundsmeltet kant: smal torus."""
    drei(mat, [(R + r * math.cos(t), r * math.sin(t)) for t in [2 * math.pi * k / n for k in range(n + 1)]], (x, y, z) if M is None else (0, y, 0), seg, 'G' if mat == 'glass' else 'V', M=M)

def glassvare(typ, x, y, z, s=1, M=None, **k):
    P = {'beger': [(0, .001), (.030, 0), (.034, .004), (.034, .088), (.0375, .095)], 'erlen': [(0, .001), (.040, 0), (.044, .006), (.0170, .098), (.0155, .108), (.0155, .134), (.0185, .138)], 'rund': [(.0001, 0)] + [(.042 * math.sin(t), .042 - .042 * math.cos(t)) for t in [i * .2 for i in range(1, 14)]] + [(.013, .092), (.013, .125), (.016, .128)],
         'syl': [(0, .001), (.032, 0), (.032, .006), (.016, .012), (.0145, .02), (.0145, .23), (.018, .235)], 'maale': [(0, .001), (.026, 0)] + [(.038 * math.sin(t), .034 - .038 * math.cos(t)) for t in [.9 + i * .2 for i in range(9)]] + [(.0075, .085), (.0075, .185), (.009, .188)]}[typ]
    c = (x, y, z) if M is None else (0, 0, 0); seg = k.get('seg', 32); drei('glass', [(r * s, q * s) for r, q in P], c, seg, 'G', M=M)
    ring('glass', c[0], (c[1] if M is None else 0) + P[-1][1] * s, c[2], P[-1][0] * s, .0013, M=M, seg=seg)      # kanten og den tykke bunnen er det som får glass til å synes
    i = 2 if typ in ('beger', 'erlen') else 0
    if i: r, q = P[i]; drei('glass', [(0, .0042 * s), (r * s - .006, .0040 * s), (r * s - .0022, .0085 * s), (r * s - .0018, .020 * s)], c, seg, 'G', M=M)

def krakk(x, z, h=.60, v=20):
    y = GULV + h; drei('tre', [(0, -.026), (.150, -.026), (.166, -.020), (.172, -.011), (.168, -.002), (.155, .0), (.08, -.004), (0, -.005)], (x, y, z), 40, flis=None) if False else drei('tre', [(0, -.026), (.150, -.026), (.166, -.020), (.172, -.011), (.168, -.002), (.155, .0), (.08, -.004), (0, -.005)], (x, y, z), 40)
    ob = DELER[-1][0]; uv = ob.data.uv_layers[0].data
    for l in ob.data.loops: c = ob.data.vertices[l.vertex_index].co; uv[l.index].uv = (c.x / .7, c.y / .7)
    for i in range(4):
        a = math.radians(v + 45 + i * 90); cs, sn = math.cos(a), math.sin(a); bein = bue([(x + .03 * cs, y - .034, z + .03 * sn), (x + .125 * cs, y - .034, z + .125 * sn), (x + .195 * cs, GULV + .024, z + .195 * sn)], .035); p, q = bein[-2:]
        ror('stal', bein[:-1] + [tuple(u + (w - u) * k / 6 for u, w in zip(p, q)) for k in range(1, 7)], .011, 14, lukk=False)
        sylinder('gummi', (x + .195 * cs, GULV, z + .195 * sn), .0135, .022, 14)
    ror('stal', [(x + .172 * math.cos(t), GULV + .19, z + .172 * math.sin(t)) for t in [i * math.pi / 20 for i in range(41)]], .008, 10, lukk=False)

def arbeidsbenk():
    ob = plate(-1.1, 1.1, -.42, .38, topp='benkeplate', klasse='B'); lag = ob.data.uv_layers.new(name='Plate')
    for l in ob.data.loops: c = ob.data.vertices[l.vertex_index].co; lag.data[l.index].uv = ((c.x + 1.1) / 2.2, (c.y + .38) / .8)
    plate(1.1015, 1.78, -.42, .38, hull=(1.24, 1.64, -.24, .16)); vask('stal', 1.24, 1.64, -.24, .16); svanekran(1.44, -.335); gasskran(-1.035, -.355); gasskran(1.035, -.355)
    for x, w, t in ((-1.08, .5, 'skuff'), (.58, .5, 'dorV'), (1.10, .66, 'dor2')): modul(x, w, t, .345, .70); boks('front', x, x + w, GULV + .1, -.024, -.375, -.356, .0016, uten='z+')
    for x, w in ((-1.08, .5), (.58, 1.18)): boks('sokkel', x + .01, x + w - .01, GULV, GULV + .1, -.32, .29, .001, uten='y+ y-')
    boks('front', -.58, .58, -.50, -.03, -.345, -.327, .0016); boks('stal', -.58, .58, -.07, -.024, .26, .29, .002)

def benkerad():
    x0, x1, zf = -3.2, 2.2, -2.80
    for i, t in enumerate(['dor2', 'skuff', 'dorV', 'dor2', 'skuff', 'dorH', 'dor2', 'skuff', 'dorV']): modul(x0 + i * .6, .6, t, zf)
    boks('sokkel', x0, x1, GULV, GULV + .1, Z0, zf - .05, .001, uten='y+ y- z- x-'); plate(x0 - .01, x1 + .02, Z0, zf + .022, hull=(.66, 1.06, -3.22, -2.90)); vask('stal', .66, 1.06, -3.22, -2.90, .18); svanekran(.86, -3.31)
    flate('flis', [(x0 - .1, 0, Z0 + .008), (x1 + .05, 0, Z0 + .008), (x1 + .05, .355, Z0 + .008), (x0 - .1, .355, Z0 + .008)], uv=[(x / .604, y / .604) for x, y in ((x0 - .1, 0), (x1 + .05, 0), (x1 + .05, .355), (x0 - .1, .355))])
    boks('plast_hvit', x0 - .1, x1 + .05, 0, .004, Z0 + .006, Z0 + .014, .002, klasse='A')
    # hyller
    for y in (.62, .96):
        boks('tre', -2.95, -.35, y - .024, y, Z0 + .012, Z0 + .262, .0025, uten='')
        for x in (-2.7, -1.65, -.6): boks('lakk', x - .012, x + .012, y - .036, y - .024, Z0 + .01, Z0 + .235, .002, klasse='V'); boks('lakk', x - .012, x + .012, y - .11, y - .036, Z0 + .008, Z0 + .03, .002, klasse='V')
    for x in (-2.7, -1.65, -.6): boks('lakk', x - .013, x + .013, .47, 1.35, Z0, Z0 + .014, .002, klasse='V')
    z = Z0 + .13
    rekke(-2.90, -.42, z, .62, [('ravl', 14), ('ravl', 5), ('rav', 13), .05, ('klars', 9), ('durans', 2), ('durans', 18), ('ravs', 9), .09, ('blikk', 11), ('rav', 23), ('rav', 3), ('ravb', 19), ('ravb', 15), .12, ('dunk', 12), ('dunk', 17), ('rav', 14, 150), .03, ('drypp', 16), ('drypp', 17), ('drypp', 16), ('drypp', 17), .06, ('stopp', 13), ('ravstopp', 18), ('rav', 5), .04, ('plast', 7), ('plasts', 20)], .016)
    rekke(-2.88, -1.45, z, .96, [('plast', 1), ('plast', 15), ('plasts', 21), ('plasts', 19, 40), .03, ('eske', 20, 6), .05, ('blikk', 10), ('ravb', 8), ('ravb', 22), .10, ('dunk', 3), ('rav', 23, -150), ('ravs', 12), ('plast', 20), .02, ('ravl', 5)], .02)
    for i, (t, s) in enumerate((('erlen', 1.25), ('erlen', 1.25), ('beger', 1.3), ('beger', 1.1), ('rund', 1.0), ('erlen', 1.0), ('maale', 1.15), ('maale', 1.15), ('beger', 1.0))):
        glassvare(t, -1.36 + i * .112, .96 + (.012 if t == 'rund' else 0), Z0 + .13 + random.uniform(-.02, .02), s)
        if t == 'rund': ror('kork', [(-1.36 + i * .112 + .028 * math.cos(q), .968, Z0 + .13 + .028 * math.sin(q)) for q in [j * math.pi / 14 for j in range(29)]], .008, 8, lukk=False)

def paa_benken():
    """Ting på benkerekka, rolig sett rett bak arbeidsflaten."""
    y = 0
    # to-trinns flaskehylle til venstre
    boks('tre', -2.45, -1.33, .10, .118, -3.36, -3.20, .002); boks('tre', -2.45, -1.33, 0, .012, -3.36, -3.04, .002)
    for x in (-2.451, -1.349): boks('tre', x, x + .018, 0, .13, -3.361, -3.039, .002)
    rekke(-2.425, -1.35, -3.285, .118, [('duran', 0, 4, .8), ('duran', 22, -8, .5), ('rav', 2), ('ravstopp', 12, 5, .7), ('stopp', 6, -6, .62), .028, ('rav', 9), ('dunk', 1, 8), ('ravl', 5, -4, .5), .012, ('ravb', 7), ('plast', 15, 10), ('blikk', 11, -5)], .008, (.002, .008))
    rekke(-2.425, -1.35, -3.115, .012, [('ravs', 14), ('ravs', 10, 12, .4), ('klars', 4, -5, .35), .012, ('drypp', 16), ('drypp', 17), ('drypp', 16, 22), .035, ('plasts', 19), ('durans', 0, 9, .55), ('ravs', 23, -10, .6), ('ravs', 8, 160, .8), .022, ('durans', 13, 0, .7), ('plasts', 20, -9), ('ravb', 11)], .010, (.003, .010))
    # tørkestativ over vasken
    x0, x1, y0, y1, z = .46, 1.26, .47, 1.0, Z0 + .014
    # (henger over kabelkanalen) plate + pinner + kolber opp ned
    boks('plast_hvit', x0, x1, y0, y1, z, z + .012, .005, klasse='A')
    for j in range(4):
        for i in range(7):
            px, py = x0 + .085 + i * .105, y0 + .07 + j * .125; ror('plast_hvit', [(px, py, z + .01), (px, py + .035, z + .115)], .0055, 8)
            if (i * 3 + j * 5) % 4 != 1 and not (j == 3 and i > 4):
                t = ('erlen', 'beger', 'erlen', 'maale' if j > 1 else 'beger')[(i + j) % 4]; H = {'erlen': .138, 'beger': .095, 'maale': .188}[t] * .92
                M = Matrix.Translation(V(px, py + .012, z + .012)) @ Matrix.Rotation(math.radians(72), 4, 'X') @ Matrix.Translation(Vector((0, 0, H))) @ Matrix.Rotation(math.pi, 4, 'X'); glassvare(t, 0, 0, 0, .92, M=M, seg=24)
    # vekt, varmeplate
    boks('plast_hvit', 1.50, 1.70, .008, .062, -3.22, -2.98, .012, seg=3, klasse='V'); boks('plast_graa', 1.515, 1.685, .02, .055, -2.981, -2.978, .001, klasse='V'); boks('display', 1.53, 1.62, .028, .048, -2.979, -2.9765, .001, klasse='V'); drei('stal', [(0, .012), (.062, .012), (.066, .009), (.066, .006), (.02, .006), (.02, 0)][::-1], (1.60, .062, -3.11), 36)
    for a in (1.52, 1.68):
        for b in (-3.2, -3.0): sylinder('gummi', (a, 0, b), .01, .009, 12)
    boks('plast_hvit', 1.86, 2.04, .012, .085, -3.20, -2.97, .01, seg=3, klasse='V'); boks('keramikk', 1.868, 2.032, .088, .097, -3.198, -3.02, .003, klasse='V'); boks('sokkel', 1.875, 2.025, .083, .089, -3.19, -3.03, 0, klasse='V')
    for a in (1.905, 1.995): M = Matrix.Translation(V(a, .05, -2.971)) @ Matrix.Rotation(math.radians(90), 4, 'X'); drei('plast_svart', [(.0165, 0), (.016, .012), (.0145, .015), (0, .015)], seg=24, M=M)
    for a in (1.885, 2.015):
        for b in (-3.18, -2.99): sylinder('gummi', (a, 0, b), .009, .013, 12)
    # sprøyteflaske, håndsåpe, papirrull, begre til tørk
    for x, k in ((-.93, 'plast_bla'), (-.83, 'plast_rod')):
        drei('hvitplast', [(0, 0), (.032, 0), (.036, .004), (.036, .115), (.030, .132), (.016, .142), (.016, .15)], (x, 0, -3.18), 32); drei(k, [(.0185, 0), (.0185, .022), (.012, .026), (0, .026)], (x, .146, -3.18), 28); ror('hvitplast', bue([(x, .17, -3.18), (x, .215, -3.18), (x + .05, .20, -3.165), (x + .075, .155, -3.16)], .022), lambda t: .0036 - .0018 * t, 8)
    drei('papir', [(.02, 0), (.055, 0), (.056, .002), (.056, .23), (.055, .232), (.02, .232)], (.42, .012, -3.24), 40); sylinder('krom', (.42, 0, -3.24), .075, .009, 36); sylinder('krom', (.42, .009, -3.24), .006, .27, 12)
    for a, b, s in ((-.62, -3.14, 1.35), (-.50, -3.22, 1.1), (-.53, -3.06, .9)): glassvare('beger', a, 0, b, s)
    glassvare('erlen', -.38, 0, -3.16, 1.25); glassvare('syl', 1.32, 0, -3.25, 1.1); glassvare('syl', 1.40, 0, -3.18, .85)
    # reagensrørstativ i tre
    X, Zc = -.13, -3.10; boks('tre', X - .1175, X + .1175, 0, .014, Zc - .035, Zc + .035, .002, klasse='V'); boks('tre', X - .1175, X + .1175, .066, .076, Zc - .035, Zc + .035, .002, klasse='V')
    for s in (-.13, .118): boks('tre', X + s, X + s + .012, .0, .09, Zc - .035, Zc + .035, .002, klasse='V')
    for i, m in enumerate(('los_bla', None, 'los_gul', 'los_lilla', None, 'los_gronn')):
        x = X - .1 + i * .04; drei('glass', [(.0001, .014)] + [(.008 * math.sin(t), .022 - .008 * math.cos(t)) for t in (.4, .8, 1.2, 1.57)] + [(.008, .168), (.0092, .172)], (x, 0, Zc), 20, 'G')
        if m: drei(m, [(.0001, .0152)] + [(.0068 * math.sin(t), .022 - .0068 * math.cos(t)) for t in (.4, .8, 1.2, 1.57)] + [(.0068, .03 + .012 * (i + 3)), (0, .03 + .012 * (i + 3))], (x, 0, Zc), 16)

def avtrekk():
    x0, x1, z0, z1 = 2.36, 3.86, Z0, -2.56
    for i, t in enumerate(('dor2', 'dor2')): modul(x0 + .04 + i * .71, .71, t, z1 - .03, .72)
    boks('sokkel', x0 + .04, x1 - .04, GULV, GULV + .1, z0, z1 - .1, .001, uten='y+ y- z-')
    boks('keramikk', x0 + .02, x1 - .02, -.03, 0, z0 + .05, z1, .004); boks('keramikk', x0 + .09, x1 - .09, -.001, .012, z1 - .05, z1 - .02, .004); boks('stal', x0 + .09, x1 - .09, .012, .028, z1 - .045, z1 + .012, .006)
    for x in (x0, x1 - .09): boks('lakk', x, x + .09, -.03, 1.55, z0, z1, .004, uten='z-')
    boks('keramikk', x0 + .09, x1 - .09, 0, 1.3, z0 + .02, z0 + .06, 0, uten='z- y- y+ x- x+'); boks('keramikk', x0 + .09, x1 - .09, .04, .95, z0 + .085, z0 + .095, .002, uten='')
    boks('lakk', x0 + .09, x1 - .09, .98, 1.55, z1 - .03, z1, .003, uten='z-'); boks('lakk', x0 + .09, x1 - .09, 1.25, 1.55, z0, z1 - .03, 0, uten='y+ z- z+ x- x+')
    boks('led', x0 + .35, x1 - .35, 1.235, 1.25, -2.80, -2.72, .002, klasse='E2', uten='y+')
    b = .30                                                                                                            # skyveluke, åpen 30 cm
    for q in ((x0 + .092, x1 - .092, b, b + .03), (x0 + .092, x1 - .092, .985, 1.01)): boks('aluminium', *q, z1 - .055, z1 - .035, .002)
    for x in (x0 + .092, x1 - .117): boks('aluminium', x, x + .025, b + .03, .985, z1 - .055, z1 - .035, .002)
    ror('aluminium', bue([(3.0, b + .012, z1 - .035), (3.0, b + .012, z1 - .01), (3.22, b + .012, z1 - .01), (3.22, b + .012, z1 - .035)], .008), .005, 10)
    flate('glass', [(x0 + .117, b + .03, z1 - .045), (x1 - .117, b + .03, z1 - .045), (x1 - .117, .985, z1 - .045), (x0 + .117, .985, z1 - .045)], 'G')
    flate('skilt', [(x0 + .15, 1.33, z1 + .0008), (x0 + .55, 1.33, z1 + .0008), (x0 + .55, 1.43, z1 + .0008), (x0 + .15, 1.43, z1 + .0008)], uv=((.002, 1 - 446 / 1024), (.498, 1 - 446 / 1024), (.498, 1 - 322 / 1024), (.002, 1 - 322 / 1024)))
    boks('plast_svart', x1 - .075, x1 - .015, .62, .78, z1, z1 + .008, .003, klasse='V'); boks('display', x1 - .068, x1 - .022, .72, .765, z1 + .0075, z1 + .009, .001, klasse='V')
    for i, c in enumerate(('plast_gronn', 'plast_gul', 'plast_rod')): M = Matrix.Translation(V(x1 - .06 + i * .015, .69, z1 + .008)) @ Matrix.Rotation(math.radians(90), 4, 'X'); sylinder(c, (0, 0, 0), .005, .003, 14, M=M)
    for i, c in enumerate(('plast_bla', 'plast_gul')):
        for s in (x0 + .045,): M = Matrix.Translation(V(s, .5 + i * .12, z1)) @ Matrix.Rotation(math.radians(90), 4, 'X'); drei(c, [(.006, 0), (.006, .02), (.019, .022), (.02, .036), (.016, .04), (0, .04)], seg=24, M=M)
    sylinder('aluminium', (3.1, 1.55, -3.0), .125, .42, 40, 0); drei('aluminium', [(.125, 0), (.135, .004), (.135, .012), (.125, .016)], (3.1, 1.62, -3.0), 40)
    glassvare('erlen', 2.75, 0, -3.0, 1.4); glassvare('beger', 2.95, 0, -2.92, 1.4); flaske(3.35, -3.05, 'ravl', 12); flaske(3.48, -3.02, 'rav', 13)

def kjemikalieskap():
    x0, x1, z1 = -4.33, -3.33, -2.95; y0, y1 = GULV + .06, 1.18
    boks('sokkel', x0 + .01, x1 - .01, GULV, y0, Z0, z1 - .04, .001, uten='y+ y- z-')
    for q in ((x0, x0 + .02, y0, y1), (x1 - .02, x1, y0, y1), (x0, x1, y1 - .02, y1), (x0, x1, y0, y0 + .02)): boks('lakk', *q, Z0, z1, .0015, uten='z-')
    boks('lakk', x0 + .02, x1 - .02, y0, y1, Z0, Z0 + .008, 0, uten='z- x- x+ y- y+')
    for i, y in enumerate((-.45, -.05, .35, .74)): boks('lakk', x0 + .02, x1 - .02, y - .018, y, Z0 + .01, z1 - .06, .001)
    for y in (-.45, -.05, .35, .74):
        L = []
        while len(L) < 16: t = random.choice(['rav', 'plast', 'ravs', 'dunk', 'duran', 'ravl', 'blikk', 'ravb', 'plasts']); L += [(t, random.randrange(24)) for _ in range(random.choice([1, 1, 2, 3]))] + ([random.uniform(.02, .09)] if random.random() < .35 else [])
        rekke(x0 + .035, x1 - .035, -3.13, y, L, .02, (.003, .016))
    m = (x0 + x1) / 2
    for a, b in ((x0 + .001, m - .0015), (m + .0015, x1 - .001)):
        for q in ((a, a + .055, y0, y1), (b - .055, b, y0, y1), (a + .055, b - .055, y1 - .055, y1), (a + .055, b - .055, y0, y0 + .055)): boks('lakk', *q, z1, z1 + .02, .002)
        flate('glass', [(a + .055, y0 + .055, z1 + .01), (b - .055, y0 + .055, z1 + .01), (b - .055, y1 - .055, z1 + .01), (a + .055, y1 - .055, z1 + .01)], 'G')
    for s in (-.028, .028): handtak(m + s, .15, z1 + .02, .16)

def vegger():
    # periodesystem i tynn ramme
    x, y, w, h, z = .0, .0, 1.46, 1.0, Z0; x0, y0 = 1.32, .62
    # periodesystemet: 1,46 × 1,0 m til høyre for tørkestativet? Nei: over kabelkanalen midt på veggen, se x0.
    def ramme(x0, y0, w, h, mat, uv, zz=Z0, t=.012, rmat='aluminium'):
        flate(mat, [(x0, y0, zz + .006), (x0 + w, y0, zz + .006), (x0 + w, y0 + h, zz + .006), (x0, y0 + h, zz + .006)], uv=uv)
        for q in ((x0 - t, x0 + w + t, y0 - t, y0), (x0 - t, x0 + w + t, y0 + h, y0 + h + t), (x0 - t, x0, y0, y0 + h), (x0 + w, x0 + w + t, y0, y0 + h)): boks(rmat, *q, zz, zz + .013, .002, uten='z-')
    ramme(-.20, 1.05, 1.17, .80, 'periodesystem', ((0, 0), (1, 0), (1, 1), (0, 1)))
    S = lambda a, b, c, d: ((a / 1024, 1 - d / 1024), (c / 1024, 1 - d / 1024), (c / 1024, 1 - b / 1024), (a / 1024, 1 - b / 1024))
    def plakat(x, y, w, h, r, fl=False): e = .6 / 1024; u = S(r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 1); flate('skilt', [(x, y, Z0 + .002), (x + w, y, Z0 + .002), (x + w, y + h, Z0 + .002), (x, y + h, Z0 + .002)], uv=u)
    plakat(1.55, .62, .50, .5625, (0, 448, 512, 1024)); plakat(1.16, 1.12, .33, .325, (512, 520, 1024, 1024)); plakat(2.09, 1.05, .16, .2, (512, 200, 768, 520))
    # hvit tavle på høyre vegg
    za, zb, ya, yb = -2.1, .3, .02, 1.22; X = X1 - .02
    flate('tavle', [(X, ya, za), (X, ya, zb), (X, yb, zb), (X, yb, za)])
    for q in ((ya - .02, ya, za - .02, zb + .02), (yb, yb + .02, za - .02, zb + .02), (ya, yb, za - .02, za), (ya, yb, zb, zb + .02)): boks('aluminium', X1 - .026, X1, *q, .003, uten='x+')
    boks('aluminium', X1 - .09, X1 - .02, ya - .03, ya - .018, za + .5, zb - .5, .003)
    for i, c in enumerate(('plast_bla', 'plast_rod', 'plast_svart', 'plast_gronn')): sylinder(c, (0, 0, 0), .0085, .13, 14, .002, M=Matrix.Translation(V(X1 - .06, ya - .0095, za + .75 + i * .16)) @ Matrix.Rotation(math.radians(90 + i * 3), 4, 'X'))
    boks('plast_graa', X1 - .08, X1 - .035, ya - .018, ya + .014, zb - .75, zb - .62, .006, klasse='V')
    # øyeskyll og skilt på høyre vegg
    def skilt_x(z, y, w, h, r): u = S(r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 1); flate('skilt', [(X1 - .003, y, z - w / 2), (X1 - .003, y, z + w / 2), (X1 - .003, y + h, z + w / 2), (X1 - .003, y + h, z - w / 2)], uv=u)
    skilt_x(1.75, .95, .24, .30, (256, 0, 512, 320)); skilt_x(3.35, .95, .24, .30, (0, 0, 256, 320))
    boks('plast_gronn', X1 - .012, X1, .0, .42, 1.60, 1.90, .004, klasse='V', uten='x+')
    for z in (1.69, 1.81): drei('hvitplast', [(0, 0), (.034, 0), (.037, .004), (.037, .15), (.026, .17), (.02, .176)], (X1 - .055, .10, z), 28); drei('plast_gronn', [(.03, 0), (.036, .03), (.034, .034), (0, .034)][::1], (X1 - .055, .274, z), 28)
    # nøddusj: rør fra taket, dusjhode og trekkstang
    sx, sz = 3.75, 3.35; ror('stal', bue([(X1, 1.45, sz), (sx, 1.45, sz), (sx, 1.33, sz)], .05), .0135, 16); drei('plast_gronn', [(.02, .07), (.03, .05), (.105, .012), (.11, .004), (.107, 0), (0, .001)][::-1], (sx, 1.265, sz), 40); drei('stal', [(.034, 0), (.034, .012), (.015, .016)], M=Matrix.Translation(V(X1, 1.45, sz)) @ Matrix.Rotation(math.radians(-90), 4, 'Y'), seg=28)
    ror('stal', bue([(sx + .22, 1.45, sz), (sx + .22, 1.45, sz + .11), (sx + .22, .95, sz + .11)], .02), .004, 8); ror('plast_gronn', bue([(sx + .22, .95, sz + .11), (sx + .16, .83, sz + .11), (sx + .28, .83, sz + .11), (sx + .22, .95, sz + .11)], .012), .005, 8)
    # dør, nødlys, oppslagstavle bak kameraet
    dx, w = 1.7, .95; boks('front', dx, dx + w, GULV + .01, 1.20, Z1 - .04, Z1 - .002, .003, uten='z+')
    for q in ((dx - .07, dx, GULV, 1.27), (dx + w, dx + w + .07, GULV, 1.27), (dx, dx + w, 1.20, 1.27)): boks('plast_graa', *q, Z1 - .05, Z1, .003, klasse='A', uten='z+')
    boks('display', dx + .16, dx + .42, .1, .95, Z1 - .042, Z1 - .038, .001, klasse='A'); ror('krom', bue([(dx + w - .07, .12, Z1 - .04), (dx + w - .07, .12, Z1 - .095), (dx + w - .19, .12, Z1 - .095)], .012), .009, 14); boks('krom', dx + w - .092, dx + w - .048, .02, .19, Z1 - .046, Z1 - .04, .003, klasse='V')
    u = S(513, 1, 1023, 199); q = [(dx + .72, 1.36, Z1 - .061), (dx + .23, 1.36, Z1 - .061), (dx + .23, 1.55, Z1 - .061), (dx + .72, 1.55, Z1 - .061)]; flate('nodlys', q, 'E3', uv=u); boks('lakk', dx + .215, dx + .735, 1.345, 1.565, Z1 - .06, Z1, .004, uten='z+')
    boks('kork', -2.6, -.4, .1, 1.2, Z1 - .02, Z1, .002, uten='z+')
    for q in ((-2.63, -.37, .07, .1), (-2.63, -.37, 1.2, 1.23), (-2.63, -2.6, .1, 1.2), (-.4, -.37, .1, 1.2)): boks('tre', *q, Z1 - .028, Z1, .003, uten='z+', rot=True)
    for i in range(11):
        a, b, w = -2.45 + (i % 6) * .34 + random.uniform(-.03, .03), .68 - (i // 6) * .46 + random.uniform(-.03, .03), .21; k, r = (i * 5 + 1) % 4, (i * 3) % 2; u = ((k + 1) / 4 - .002, 1 - (r + 1) / 2 + .002), (k / 4 + .002, 1 - (r + 1) / 2 + .002), (k / 4 + .002, 1 - r / 2 - .002), ((k + 1) / 4 - .002, 1 - r / 2 - .002)
        t = math.radians(random.uniform(-2, 2)); q = lambda x, y, z: (a + (x - a) * math.cos(t) - (y - b) * math.sin(t), b + (x - a) * math.sin(t) + (y - b) * math.cos(t), z)
        flate('oppslag', [q(a + w, b, Z1 - .0235), q(a, b, Z1 - .0225), q(a, b + .297, Z1 - .021), q(a + w, b + .297, Z1 - .021)], uv=(u[1], u[0], u[3], u[2]))
        M = Matrix.Translation(V(*q(a + w / 2, b + .285, Z1 - .021))) @ Matrix.Rotation(math.radians(90), 4, 'X'); drei(random.choice(['plast_rod', 'plast_bla', 'plast_gul', 'plast_gronn']), [(.0035, 0), (.0035, .006), (.0055, .008), (.0055, .010), (0, .011)], seg=12, M=M)
    smaating()

def veggklokke(x, y, r=.15):
    M = Matrix.Translation(V(x, y, Z0)) @ Matrix.Rotation(math.radians(90), 4, 'X'); drei('aluminium', [(r, 0), (r + .002, .003), (r + .002, .036), (r - .002, .040), (r - .008, .040), (r - .010, .037), (r - .010, .029)], seg=64, M=M)
    ob = drei('klokke', [(r - .009, .030), (r * .8, .030), (r * .45, .030), (0, .030)], seg=64, M=M); uv = ob.data.uv_layers[0].data; q = V(x, y, Z0)
    for l in ob.data.loops: c = ob.data.vertices[l.vertex_index].co - q; uv[l.index].uv = (c.x / (2 * r - .018) + .5, c.z / (2 * r - .018) + .5)

def brannslukker(x, y, z):
    drei('rodlakk', [(0, 0), (.055, 0), (.070, .006), (.0755, .020), (.0755, .16), (.0755, .30), (.0755, .36), (.0715, .392), (.055, .422), (.032, .440), (.021, .446), (.021, .458), (0, .458)], (x, y, z), 40)
    drei('hvitplast', [(.0758, .12), (.0758, .20), (.0758, .29)], (x, y, z), 20, a0=math.radians(30), a1=math.radians(150)); drei('rodlakk', [(.0760, .255), (.0760, .283)], (x, y, z), 20, a0=math.radians(36), a1=math.radians(144))
    for i, b in enumerate((60, 46, 56, 38)): drei('plast_svart', [(.0760, .232 - i * .024), (.0760, .240 - i * .024)], (x, y, z), 10, a0=math.radians(90 - b), a1=math.radians(90 + b * (.6 if i % 2 else 1)))
    sylinder('messing', (x, y + .458, z), .016, .03, 20); boks('plast_svart', x - .012, x + .10, y + .486, y + .500, z - .011, z + .011, .003, klasse='V'); boks('plast_svart', x - .012, x + .115, y + .510, y + .520, z - .010, z + .010, .003, klasse='V')
    M = Matrix.Translation(V(x - .004, y + .474, z - .016)) @ Matrix.Rotation(math.radians(90), 4, 'X'); drei('hvitplast', [(.013, 0), (.013, .006), (0, .006)], seg=20, M=M)
    ror('gummi', bue([(x - .016, y + .474, z), (x - .098, y + .466, z), (x - .098, y + .12, z), (x - .080, y + .05, z)], .035), .0085, 12); boks('krom', x - .06, x + .06, y + .33, y + .345, z + .04, z + .10, .002, klasse='V'); sylinder('krom', (x, y + .33, z), .0775, .014, 32)

def perm(x, y, z, m, t=.075):
    boks(m, x, x + t - .003, y, y + .318, z - .285, z, .003, klasse='V'); flate('papir', [(x + .012, y + .15, z + .0006), (x + t - .015, y + .15, z + .0006), (x + t - .015, y + .27, z + .0006), (x + .012, y + .27, z + .0006)], 'V')
    M = Matrix.Translation(V(x + t / 2, y + .055, z)) @ Matrix.Rotation(math.radians(90), 4, 'X'); drei('krom', [(.0105, 0), (.0125, .0008), (.0125, .0014), (.0100, .0014), (.0098, 0)], seg=20, M=M); sylinder('plast_svart', (0, 0, 0), .0098, .0004, 20, 0, M=M)

def smaating():
    for i, m in enumerate(('plast_svart', 'plast_svart', 'plast_rod', 'plast_graa', 'plast_bla', 'plast_svart')): perm(-4.30 + i * .078, 1.181, -2.98, m)
    boks('papir', -3.78, -3.40, 1.18, 1.42, -3.36, -3.0, .003, klasse='V')
    # tørkepapir på veggen, avfallsbøtte, glassavfall, brannteppe
    boks('plast_hvit', 1.285, 1.515, .52, .84, Z0, Z0 + .115, .012, seg=3); boks('plast_graa', 1.32, 1.48, .66, .70, Z0 + .1145, Z0 + .117, .001, klasse='V'); flate('papir', [(1.33, .465, Z0 + .085), (1.47, .47, Z0 + .088), (1.47, .53, Z0 + .07), (1.33, .53, Z0 + .07)], 'V')
    drei('stal', [(0, 0), (.150, 0), (.155, .006), (.155, .50), (.152, .505)], (4.12, GULV, -3.08), 36); drei('plast_svart', [(.158, .50), (.16, .505), (.16, .535), (.14, .55), (0, .555)], (4.12, GULV, -3.08), 36)
    boks('plast_gul', 3.93, 4.29, GULV, GULV + .38, -2.66, -2.40, .012, seg=3); boks('plast_svart', 4.0, 4.22, GULV + .38, GULV + .392, -2.59, -2.47, .004, klasse='V')
    boks('plast_rod', 1.12, 1.42, .30, .62, Z1 - .055, Z1, .012, seg=3, uten='z+'); boks('plast_hvit', 1.18, 1.36, .40, .52, Z1 - .0562, Z1 - .054, .001, klasse='V')
    veggklokke(1.86, 1.57); brannslukker(2.95, -.50, Z1 - .10); w = 1 / 1024; a, b, c, d = 769 * w, 1 - 519 * w, 1023 * w, 1 - 201 * w
    flate('skilt', [(3.03, .28, Z1 - .003), (2.87, .28, Z1 - .003), (2.87, .48, Z1 - .003), (3.03, .48, Z1 - .003)], uv=((a, b), (c, b), (c, d), (a, d)))
    # litt bruk på elevbenken bak
    for x, z, s in ((-.9, 2.5, 1.3), (-.78, 2.62, 1.0), (.2, 2.55, 1.15)): glassvare('beger', x, 0, z, s)
    glassvare('erlen', .35, 0, 2.62, 1.2); boks('tre', .55, .95, 0, .012, 2.45, 2.72, .002, klasse='V'); flaske(.68, 2.55, 'rav', 9, .012); flaske(.79, 2.60, 'duran', 0, .012); flaske(.87, 2.52, 'plasts', 1, .012)

def andre_rad():
    """Elevbenk bak kameraet, med krakker."""
    zc = 2.75; boks('kjerne', -1.7, 1.7, -.022, 0, zc - .4, zc + .4, .002, seg=1, uten='y+'); s = STR['topp']; a, b, c, d = -1.698, 1.698, zc - .398, zc + .398; flate('topp', [(a, 0, d), (b, 0, d), (b, 0, c), (a, 0, c)], uv=((a / s, -d / s), (b / s, -d / s), (b / s, -c / s), (a / s, -c / s)))
    for x in (-1.6, 1.0): modul(x, .6, 'dorV' if x < 0 else 'skuff', zc + .36, .70); boks('front', x, x + .6, GULV + .1, -.024, zc - .36, zc - .341, .0016, uten='z+'); boks('sokkel', x + .01, x + .59, GULV, GULV + .1, zc - .3, zc + .3, .001, uten='y+ y-')
    boks('front', -1.0, 1.0, -.5, -.03, zc - .33, zc - .312, .0016)
    for x, z, v in ((-.75, zc - .62, 10), (.05, zc - .58, 40), (.8, zc - .64, 70), (-.5, zc + .1, 0), (.45, zc + .16, 25)): krakk(x, z, .6 if z < zc else .55, v)

def importer(MOD, navn, plass, hoyde=None, ry=0, maks=6000, slett=()):
    for_ = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{MOD}/{navn}/{navn}.gltf'); nye = [o for o in bpy.data.objects if o not in for_]
    ms = [o for o in nye if o.type == 'MESH' and not any(s in o.name for s in slett)]
    for o in nye:
        if o not in ms and o.type == 'MESH': bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update(); lo = Vector((1e9,) * 3); hi = -lo
    for o in ms:
        for c in o.bound_box: p = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, p)); hi = Vector(map(max, hi, p))
    s = hoyde / (hi.z - lo.z) if hoyde else 1; c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    T = Matrix.Translation(V(*plass)) @ Matrix.Rotation(math.radians(ry), 4, 'Z') @ Matrix.Scale(s, 4) @ Matrix.Translation(-c); tot = sum(len(o.data.polygons) for o in ms)
    for o in ms:     # glass foran urskive og manometer stenger for baket lys og synes knapt: bort
        ig = [i for i, m in enumerate(o.data.materials) if m and m.name.endswith('_glass')]
        if ig: import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in ig], context='FACES'); bm.to_mesh(o.data); bm.free()
        W = T @ o.matrix_world; o.parent = None; o.data = o.data.copy(); o.data.transform(W); o.matrix_world = Matrix()
        if tot > maks: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = maks / tot; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
        DELER.append((o, 'V'))
    for o in nye:
        try:
            if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
        except ReferenceError: pass
    print(navn, tuple(round(v, 3) for v in (hi - lo) * s), tot)

def bygg(T, MOD):
    random.seed(11); materialer(T); g = bpy.data.materials.new('glassrute')
    skall(); arbeidsbenk(); benkerad(); paa_benken(); avtrekk(); kjemikalieskap(); vegger(); andre_rad(); krakk(-.42, -.80, v=15); krakk(.36, -.86, v=50)
    if MOD:
        importer(MOD, 'industrial_microscope', (-1.12, 0, -3.13), .40, 200, 9000); importer(MOD, 'potted_plant_01', (-4.4 - .10, VB, -2.55), .42, 0, 5000)
