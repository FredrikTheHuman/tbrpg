"""AO-atlas, GLB, ankere og Cycles-referanse for utstyrsmodellene."""
import json
import math
import os
import struct
import numpy as np
from utstyr_felles import A, Geo, KOPIER, samle, hjornenormaler, til_blender, loft, rekt
from utstyr_materialer import MATERIALER, UV_SKALA

UTEN_AO = ('el', 'glass', 'merke', 'sprit', 'kapillar', 'emalje', 'elektrolytt', 'gele', 'vaeske', 'ldpe', 'polykarbonat', 'merkestrek', 'merkeblaa', 'merkegul', 'merkehvit', 'smeltevoks', 'pulver', 'slip', 'lcd', 'led', 'lys', 'vindu', 'ledlinse', 'sotglass', 'plante', 'stoff', 'torkemiddel')


def uten_ao(mat):
    return mat.split(':')[0].split('_')[0] in UTEN_AO


# ------------------------------------------------------------------ samling

def bygg(modeller):
    """Modell → liste av noder med ferdige hjørnedata per materiale. Returnerer {modell: {...}}."""
    ut, felles = {}, {}
    def noder_av(m):
        noder = []
        for navn, nd in m.noder.items():
            prim = {}
            for g, mat in nd['deler']:
                prim.setdefault(mat, []).append(g)
            pr = []
            for mat, gs in prim.items():
                n = [hjornenormaler(g) for g in gs]; g = samle(gs)
                pr.append(dict(mat=mat, g=g, n=np.concatenate(n)))
            noder.append(dict(navn=navn, pivot=nd['pivot'], akse=nd['akse'], ekstra=nd['ekstra'], prim=pr, pos=A(0, 0, 0)))
        return noder
    for m in modeller:
        noder = noder_av(m)
        for i, (nokkel, pos, vert) in enumerate(m.kopier):
            if nokkel not in felles:
                felles[nokkel] = noder_av(KOPIER[nokkel])[0]['prim']
            noder.append(dict(navn=f'{vert}+{i}', pivot=A(0, 0, 0), akse=None, ekstra=dict(flett=vert), prim=felles[nokkel], pos=pos, kopi=nokkel))
        P = [p['g'].v + nd['pos'] for nd in noder for p in nd['prim']]
        P = np.concatenate(P) if P else np.zeros((1, 3))
        ut[m.navn] = dict(m=m, noder=noder, lo=P.min(0), hi=P.max(0))
    return ut


# ------------------------------------------------------------------ pakking

def pakk(b, S=2048, luft=2, kont_marg=70, kont_px=3.2):
    """Legger alle øyer (og kontaktflatene på benken) i ett atlas. Fyller prim['u1'] (0..1)."""
    oyer = []  # (w, h, ref)
    for navn, d in b.items():
        for nd in d['noder']:
            for p in nd['prim']:
                g = p['g']
                if 'u1' in p:
                    continue
                p['u1'] = np.zeros_like(g.uv1)
                if uten_ao(p['mat']):
                    continue
                for i in np.unique(g.isl):
                    m = g.isl == i; tri = g.f[m][:, 3] < 0; U = g.uv1[m].copy()
                    U[tri, 3] = U[tri, 0]; lo = U.reshape(-1, 2).min(0); hi = U.reshape(-1, 2).max(0)
                    oyer.append([hi[0] - lo[0], hi[1] - lo[1], g.ao[i], (p, m, lo), None])
        if d['m'].benk and not d['m'].ligger:
            lo, hi = d['lo'], d['hi']
            d['kont'] = [lo[0] - kont_marg, lo[2] - kont_marg, hi[0] + kont_marg, hi[2] + kont_marg]
            oyer.append([d['kont'][2] - d['kont'][0], d['kont'][3] - d['kont'][1], -1, (d, None, None), None])
    def prov(k):
        R = []
        for i, o in enumerate(oyer):
            s = 1 / kont_px if o[2] < 0 else k * math.sqrt(o[2])
            w, h = max(1.0, o[0] * s), max(1.0, o[1] * s); r = h > w
            if r:
                w, h = h, w
            if w > S - 8:
                w = S - 8
            R.append((math.ceil(h) + 1 + 2 * luft, math.ceil(w) + 1 + 2 * luft, w, h, r, i))
        R.sort(key=lambda t: (-t[0], -t[1])); hyll = []; y = 0
        pl = {}
        for H, W, w, h, r, i in R:
            for hy in hyll:
                if hy[1] >= H and hy[2] + W <= S and hy[1] <= H * 1.35 + 2:
                    pl[i] = (hy[2], hy[0], w, h, r); hy[2] += W; break
            else:
                if y + H > S - 6:
                    return None
                hyll.append([y, H, W]); pl[i] = (0, y, w, h, r); y += H
        return pl
    lo_, hi_ = 0.02, 6.0
    for _ in range(18):
        k = math.sqrt(lo_ * hi_)
        if prov(k):
            lo_ = k
        else:
            hi_ = k
    pl = prov(lo_)
    for i, o in enumerate(oyer):
        x, y, w, h, r = pl[i]; x += luft + 0.5; y += luft + 0.5
        if o[2] < 0:
            u = [x / S, y / S, (x + (h if r else w)) / S, (y + (w if r else h)) / S]
            if r:  # kontaktflater legges alltid urotert; bytt tilbake
                o[3][0]['kont_rot'] = True
                u = [x / S, y / S, (x + w) / S, (y + h) / S]
            o[3][0]['kont_uv'] = u
            continue
        p, m, l0 = o[3]; U = (p['g'].uv1[m] - l0) / np.maximum([o[0], o[1]], 1e-9)
        if r:
            U = U[..., ::-1]
        p['u1'][m] = (U * [w, h] + [x, y]) / S
    for d in b.values():
        for nd in d['noder']:
            for p in nd['prim']:
                if uten_ao(p['mat']):
                    p['u1'][:] = 1 - 2 / S
    print(f'AO-atlas: {len(oyer)} øyer, {lo_:.2f} px/mm'); return lo_


def kontaktgeo(d):
    x0, z0, x1, z1 = d['kont']; u0, v0, u1, v1 = d['kont_uv']
    V = [(x0, 0, z0), (x0, 0, z1), (x1, 0, z1), (x1, 0, z0)]
    U = [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]
    if d.get('kont_rot'):
        U = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    return V, U


# ------------------------------------------------------------------ AO med Cycles

def bak_ao(b, sti, S=2048, spp=96, avstand=0.14):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp
    sc.cycles.use_denoising = False
    w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = avstand * 1000 / 1000
    V, F, U = [], [], []; k = j = 0; HJ = 1 - 2 / S  # hjørnet av atlaset er alltid hvitt: dit går flater som bare skal skygge
    def plass():
        nonlocal j
        j += 1; return A(((j - 1) % 12) * 1.6, ((j - 1) // 12) * 1.6 + 1, 0) * 1000  # blender-xy-forskyvning i mm
    def inn(off, v, f, u=None):
        nonlocal k
        V.append(np.stack([v[:, 0] + off[0], -v[:, 2] + off[1], v[:, 1]], 1)); k0 = k; k += len(v)
        for i_, q in enumerate(f):
            n = 3 if q[3] < 0 else 4
            F.append([int(i) + k0 for i in q[:n]]); U.append(np.full((n, 2), HJ) if u is None else u[i_][:n])
    def noder(off, nd, bake=True):
        for p in nd['prim']:
            if not uten_ao(p['mat']):
                inn(off, p['g'].v + nd['pos'], p['g'].f, p['u1'] if bake else None)
    sett = set()
    for d in b.values():
        off = plass(); fri = [nd for nd in d['noder'] if nd['ekstra'].get('bak')]; fast = [nd for nd in d['noder'] if not nd['ekstra'].get('bak')]
        for nd in fast:
            noder(off, nd, not nd.get('kopi'))
        # Delte deler bakes for seg selv. Varianter bakes med sokkelen rundt, bevegelige deler helt fritt.
        for nd in d['noder']:
            if nd.get('kopi') and nd['kopi'] not in sett:
                sett.add(nd['kopi']); noder(plass(), nd)
        for nd in fri:
            o = plass(); noder(o, nd)
            if nd['ekstra']['bak'] == 'variant':
                for q in fast:
                    if q['navn'].startswith('kropp'):
                        noder(o, q, False)
        if 'kont' in d:
            v, u = kontaktgeo(d); inn(off, np.array(v, float), np.array([[0, 1, 2, 3]]), np.array([u]))
    me = bpy.data.meshes.new('ao'); me.from_pydata((np.concatenate(V) / 1000).tolist(), [], F)
    l = me.uv_layers.new(name='u'); l.data.foreach_set('uv', np.concatenate(U).astype(np.float32).ravel())
    ob = bpy.data.objects.new('ao', me); sc.collection.objects.link(ob)
    im = bpy.data.images.new('ao', S, S, float_buffer=True, is_data=True)
    im.generated_color = (1, 1, 1, 1)
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; nt = mt.node_tree
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n; me.materials.append(mt)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='AO', margin=3, margin_type='EXTEND', use_clear=False)
    a = np.array(im.pixels[:], np.float32).reshape(S, S, 4)[..., 0]
    # lett utjevning av støy, uten å dra inn verdier over øygrenser (kantbevart)
    for _ in range(2):
        p = np.pad(a, 1, mode='edge'); s = np.zeros_like(a); ws = np.zeros_like(a)
        for dy in (0, 1, 2):
            for dx in (0, 1, 2):
                q = p[dy:dy + S, dx:dx + S]; v = np.exp(-((q - a) / 0.16) ** 2) * (2 if dx == 1 and dy == 1 else 1); s += q * v; ws += v
        a = s / ws
    a = np.clip(a, 0, 1)
    # kontaktskyggene er grove (3,2 mm/px) og myke: glatt dem mer
    k = np.exp(-(np.arange(-4, 5) / 1.6) ** 2 / 2); k /= k.sum()
    for d in b.values():
        if 'kont_uv' in d:
            u0, v0, u1, v1 = [int(round(q * S)) for q in d['kont_uv']]; q = np.pad(a[v0:v1 + 1, u0:u1 + 1], 4, mode='edge')
            q = np.apply_along_axis(lambda r: np.convolve(r, k, 'valid'), 0, q); a[v0:v1 + 1, u0:u1 + 1] = np.apply_along_axis(lambda r: np.convolve(r, k, 'valid'), 1, q)
    a[-5:, -5:] = 1
    from PIL import Image
    Image.fromarray((a[::-1] * 255 + 0.5).astype(np.uint8)).convert('RGB').save(sti, quality=88, method=6)
    print('AO', sti, os.path.getsize(sti) // 1024, 'kB')


# ------------------------------------------------------------------ GLB

def kvat(d):
    """Rotasjon som tar +y til d."""
    y = A(0, 1, 0); c = float(y @ d)
    if c < -0.99999:
        return [1.0, 0.0, 0.0, 0.0]
    k = np.cross(y, d); q = np.r_[k, 1 + c]; return [float(x) for x in q / np.linalg.norm(q)]


def rl(x, n=6):
    return [round(float(v), n) for v in x]


def skriv_glb(b, sti):
    J = dict(asset=dict(version='2.0', generator='kjemilab utstyr.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'],
             scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[])
    buf = bytearray(); matidx = {}; kopimesh = {}; tot = [0, 0]; per = {}
    def syn(data, maal, stride=None):
        while len(buf) % 4:
            buf.append(0)
        v = dict(buffer=0, byteOffset=len(buf), byteLength=len(data), target=maal)
        if stride:
            v['byteStride'] = stride
        buf.extend(data); J['bufferViews'].append(v); return len(J['bufferViews']) - 1
    def acc(**k):
        J['accessors'].append(k); return len(J['accessors']) - 1
    def mat(navn):
        if navn in matidx:
            return matidx[navn]
        M = MATERIALER.get(navn) or MATERIALER.get(navn.split(':')[0]) or {}
        J['materials'].append(dict(name=navn, pbrMetallicRoughness=dict(baseColorFactor=rl([*M.get('lin', (0.8, 0.8, 0.8)), 1], 4), metallicFactor=M.get('me', 0), roughnessFactor=M.get('ru', 0.5)),
                                   extras={k: v for k, v in M.items() if k not in ('lin', 'me', 'ru')}))
        matidx[navn] = len(J['materials']) - 1; return matidx[navn]
    def node(**k):
        J['nodes'].append(k); return len(J['nodes']) - 1
    for navn, d in b.items():
        barn = []; ntri = 0
        for nd in d['noder']:
            pr = []; ex = {'del': nd['navn'], **{q: x for q, x in nd['ekstra'].items() if q != 'bak'}}
            if nd.get('kopi') in kopimesh:
                barn.append(node(name=f"{navn}/{nd['navn']}", mesh=kopimesh[nd['kopi']], translation=rl(nd['pos'] / 1000), extras=ex)); continue
            for p in nd['prim']:
                g = p['g']; v = (g.v - nd['pivot']) / 1000; folie = p['mat'] in d['m'].folier
                fi, ki = np.nonzero(g.f >= 0)
                uv = g.uv[fi, ki]
                if not folie:
                    uv = uv - np.floor(uv.min(0)); uv = uv / UV_SKALA
                U0 = np.clip(uv, 0, 1); U1 = np.clip(p['u1'][fi, ki], 0, 1)
                rad = np.zeros(len(fi), dtype=[('p', '<f4', 3), ('n', '<i2', 4), ('t', '<u2', 2), ('u', '<u2', 2), ('c', 'u1', 4)])
                rad['p'] = v[g.f[fi, ki]]; rad['n'][:, :3] = np.round(p['n'][fi, ki] * 32767)
                rad['t'] = np.round(U0 * 65535); rad['u'][:, 0] = np.round(U1[:, 0] * 65535); rad['u'][:, 1] = np.round((1 - U1[:, 1]) * 65535)
                rad['c'][:, :3] = np.clip(np.round(g.col[g.f[fi, ki]] * 255), 0, 255); rad['c'][:, 3] = 255
                raw = rad.view(np.dtype((np.void, rad.dtype.itemsize)))
                _, foer, inv = np.unique(raw, return_index=True, return_inverse=True); inv = inv.reshape(-1)
                # behold rekkefølgen (god for vertexcache)
                ordn = np.argsort(foer); rang = np.empty_like(ordn); rang[ordn] = np.arange(len(ordn)); rad = rad[foer[ordn]]; inv = rang[inv]
                tab = np.full(g.f.shape, -1); tab[fi, ki] = inv
                T = np.concatenate([tab[:, [0, 1, 2]], tab[tab[:, 3] >= 0][:, [0, 2, 3]]])
                pp = rad['p']; e = np.linalg.norm(np.cross(pp[T[:, 1]] - pp[T[:, 0]], pp[T[:, 2]] - pp[T[:, 0]]), axis=1); T = T[e > 1e-13]
                it = np.uint16 if len(rad) < 65535 else np.uint32
                bv = syn(rad.tobytes(), 34962, rad.dtype.itemsize); bi = syn(T.astype(it).tobytes(), 34963)
                n = len(rad)
                at = dict(POSITION=acc(bufferView=bv, byteOffset=0, componentType=5126, count=n, type='VEC3', min=rl(rad['p'].min(0), 7), max=rl(rad['p'].max(0), 7)),
                          NORMAL=acc(bufferView=bv, byteOffset=12, componentType=5122, normalized=True, count=n, type='VEC3'),
                          TEXCOORD_0=acc(bufferView=bv, byteOffset=20, componentType=5123, normalized=True, count=n, type='VEC2'),
                          TEXCOORD_1=acc(bufferView=bv, byteOffset=24, componentType=5123, normalized=True, count=n, type='VEC2'),
                          COLOR_0=acc(bufferView=bv, byteOffset=28, componentType=5121, normalized=True, count=n, type='VEC4'))
                pr.append(dict(attributes=at, indices=acc(bufferView=bi, componentType=5123 if it is np.uint16 else 5125, count=T.size, type='SCALAR'), material=mat(p['mat'])))
                tot[0] += len(T); tot[1] += n; ntri += len(T)
            if not pr:
                continue
            J['meshes'].append(dict(name=nd.get('kopi') or f"{navn}/{nd['navn']}", primitives=pr))
            if nd.get('kopi'):
                kopimesh[nd['kopi']] = len(J['meshes']) - 1
            if nd['akse'] is not None:
                ex['akse'] = list(nd['akse'])
            barn.append(node(name=f"{navn}/{nd['navn']}", mesh=len(J['meshes']) - 1, translation=rl((nd['pivot'] + nd['pos']) / 1000), extras=ex))
        for an, (pos, dr) in d['m'].ankere.items():
            barn.append(node(name=f'{navn}.{an}', translation=rl(pos / 1000), rotation=kvat(dr), extras=dict(anker=an)))
        ex = dict(modell=navn, folier=d['m'].folier, ligger=d['m'].ligger, lo=rl(d['lo'] / 1000, 4), hi=rl(d['hi'] / 1000, 4))
        if 'kont' in d:
            v, u = kontaktgeo(d); ex['kontakt'] = dict(xz=rl(A(*d['kont']) / 1000, 4), uv=[rl((p[0], 1 - p[1]), 5) for p in u])
        J['scenes'][0]['nodes'].append(node(name=navn, children=barn, extras=ex)); per[navn] = ntri
    while len(buf) % 4:
        buf.append(0)
    J['buffers'] = [dict(byteLength=len(buf))]; js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode()
    js += b' ' * (-len(js) % 4)
    with open(sti, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf))); f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js)
        f.write(struct.pack('<I4s', len(buf), b'BIN\0')); f.write(buf)
    print(f'{sti}: {tot[0]} trekanter, {tot[1]} hjørner, {os.path.getsize(sti) / 1e6:.2f} MB')
    print('  ' + ', '.join(f'{k} {v}' for k, v in sorted(per.items(), key=lambda t: -t[1])[:24]))


DELPAKKER = {'utstyr-strom': ('_STROM', 'anchors-strom.ts'), 'utstyr-ekstra': ('_EKSTRA', 'anchors-ekstra.ts'), 'utstyr-fag': ('_FAG', 'anchors-fag.ts')}


def skriv_ankere(filer, mappe):
    """filer = {glb-navn uten endelse: {modell: data}}. anchors.ts har alt; tabellene til pakkene som lastes ved behov ligger i egne filer og flettes inn.
    Bare filene til pakkene som er med i `filer`, skrives."""
    def v(p):
        return '[' + ', '.join(f'{round(float(x), 5):g}' for x in p) + ']'
    def tabeller(fil, end):
        b = filer[fil].items(); inn = '' if end else True
        L = ['/** Ankerpunkter i meter, lokalt for modellen (underside i y = 0, front mot +z). */', f'export const ANCHORS{end}: Record<string, Record<string, Vec3>> = {{']
        L += [f"  '{n}': {{ " + ', '.join(f"'{a}': {v(p / 1000)}" for a, (p, _) in d['m'].ankere.items()) + ' },' for n, d in b] + ([f'  ...ANCHORS{e},' for e, _ in DELPAKKER.values()] if inn else [])
        L += ['};', '', '/** Retning ut fra ankeret (enhetsvektor): slangestuss, flamme, spiss, slip … */', f'export const ANCHOR_DIRS{end}: Record<string, Record<string, Vec3>> = {{']
        L += [f"  '{n}': {{ " + ', '.join(f"'{a}': {v(r)}" for a, (_, r) in d['m'].ankere.items()) + ' },' for n, d in b] + ([f'  ...ANCHOR_DIRS{e},' for e, _ in DELPAKKER.values()] if inn else []) + ['};', '']
        info = [f"  '{n}': {{ min: {v(d['lo'] / 1000)}, max: {v(d['hi'] / 1000)}{', ligger: true' if d['m'].ligger else ''}{f", fil: '{fil}'" if end else ''} }}," for n, d in b] + ([f'  ...MODELL_INFO{e},' for e, _ in DELPAKKER.values()] if inn else [])
        return L, [f'export const MODELL_INFO{end}: Record<string, ModellInfo> = {{'] + info + ['};', '']
    topp = '// Generert av tools/blender/utstyr.py. Ikke rediger for hånd.'
    if 'utstyr' in filer:
        L, I = tabeller('utstyr', ''); imp = [f"import {{ ANCHORS{e}, ANCHOR_DIRS{e}, MODELL_INFO{e} }} from './{f}';" for e, f in sorted(DELPAKKER.values())]
        open(f'{mappe}/anchors.ts', 'w').write('\n'.join([topp, *imp, "import type { Vec3 } from './types.ts';", ''] + L + [
            'export interface ModellInfo {', '  /** Ytterste hjørner i meter. */', '  min: Vec3; max: Vec3;', '  /** Lange ting modelleres stående med spissen i y = 0, men skal ligge når de ligger løst på benken. */', '  ligger?: boolean;',
            '  /** GLB-en modellen ligger i når det ikke er utstyr.glb. Lastes først når den trengs. */', '  fil?: string;', '}'] + I))
    for fil, (end, ts) in DELPAKKER.items():
        if fil in filer:
            L, I = tabeller(fil, end); open(f'{mappe}/{ts}', 'w').write('\n'.join([topp, "import type { ModellInfo } from './anchors.ts';", "import type { Vec3 } from './types.ts';", ''] + L + I))


# ------------------------------------------------------------------ Cycles-referanse

def referanse(d, ut, hdr, az=28, el=16, avst=None, spp=64, w=640, h=480, fov=26, maal=None):
    """Sporet produktbilde med samme PBR-verdier, for å kontrollere form og lys."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.view_settings.view_transform = 'AgX'
    wo = bpy.data.worlds.new('w'); sc.world = wo; wo.use_nodes = True; nt = wo.node_tree
    e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(hdr); nt.links.new(e.outputs[0], nt.nodes['Background'].inputs[0])
    def lag(navn):
        M = MATERIALER.get(navn) or MATERIALER.get(navn.split(':')[0]) or {}
        mt = bpy.data.materials.new(navn); mt.use_nodes = True; bs = mt.node_tree.nodes['Principled BSDF']
        bs.inputs['Base Color'].default_value = (*M.get('lin', (0.8, 0.8, 0.8)), 1); bs.inputs['Roughness'].default_value = M.get('ru', 0.5); bs.inputs['Metallic'].default_value = M.get('me', 0)
        if navn.startswith('glass'):
            bs.inputs['Transmission Weight'].default_value = 1; bs.inputs['Base Color'].default_value = (1, 1, 1, 1); bs.inputs['IOR'].default_value = 1.47
        return mt
    for nd in d['noder']:
        for p in nd['prim']:
            ob = til_blender(p['g'], p['mat'], p['n'], 0.001); ob.location = (nd['pos'][0] / 1000, -nd['pos'][2] / 1000, nd['pos'][1] / 1000); ob.data.materials.append(lag(p['mat']))
    pl = Geo([(-3000, 0, -3000), (-3000, 0, 3000), (3000, 0, 3000), (3000, 0, -3000)], [[0, 1, 2, 3]], np.zeros((1, 4, 2)), np.zeros((1, 4, 2)), [0])
    ob = til_blender(pl, 'benk', None, 0.001); mt = bpy.data.materials.new('benk'); mt.use_nodes = True
    mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.42, 0.42, 0.41, 1); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.4; ob.data.materials.append(mt)
    c = (d['lo'] + d['hi']) / 2000 if maal is None else A(*maal); r = np.linalg.norm(d['hi'] - d['lo']) / 2000
    avst = avst or r / math.sin(math.radians(fov / 2)) * 1.12
    a, l = math.radians(az), math.radians(el); q = c + avst * A(math.sin(a) * math.cos(l), math.sin(l), math.cos(a) * math.cos(l))
    from mathutils import Vector
    cam = bpy.data.objects.new('k', bpy.data.cameras.new('k')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = math.radians(fov); cam.data.clip_start = 0.01
    cam.location = (q[0], -q[2], q[1]); cam.rotation_euler = (Vector((c[0], -c[2], c[1])) - Vector(cam.location)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = ut; bpy.ops.render.render(write_still=True)
