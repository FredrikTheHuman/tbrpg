"""Baking av lys og eksport av GLB. Kalles fra rom.py."""
import bpy, os, time, json, math
import numpy as np

LMAX = 6.0      # hjørnelys lagres som sqrt(D / LMAX) i [0, 1]

def _velg(o):
    for p in bpy.data.objects: p.select_set(p == o)
    bpy.context.view_layer.objects.active = o

def _bilde(o, navn, w, h, uvlag):
    im = bpy.data.images.new(navn, w, h, float_buffer=True, alpha=True, is_data=True); im.generated_color = (0, 0, 0, 0)
    for m in o.data.materials:
        nt = m.node_tree; n = nt.nodes.get('BAK') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAK'; n.image = im; nt.nodes.active = n
        for q in nt.nodes: q.select = q == n
    o.data.uv_layers.active = o.data.uv_layers[uvlag]; return im

def _rydd(o):
    for m in o.data.materials:
        n = m.node_tree.nodes.get('BAK')
        if n: m.node_tree.nodes.remove(n)

def _bak(sc, o, spp, maal='IMAGE_TEXTURES', margin=6, direkte=True, indirekte=True):
    b = sc.render.bake; b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = direkte, indirekte, False; b.margin = margin; b.margin_type = 'EXTEND'; b.target = maal; b.use_clear = True
    sc.cycles.samples = spp; sc.cycles.use_adaptive_sampling = False; _velg(o); t = time.time(); met = []
    for m in o.data.materials:      # metall har ingen diffus del å bake; lyset trengs likevel til å dempe speilingene
        i = m.node_tree.nodes['Principled BSDF'].inputs['Metallic'] if 'Principled BSDF' in m.node_tree.nodes else None
        if i and (i.links or i.default_value > 0): met.append((m, i, i.default_value, i.links[0].from_socket if i.links else None))
    for m, i, v, l in met:
        if l: m.node_tree.links.remove(i.links[0])
        i.default_value = 0
    bpy.ops.object.bake(type='DIFFUSE')
    for m, i, v, l in met:
        i.default_value = v
        if l: m.node_tree.links.new(l, i)
    print('bakt', o.name, spp, 'spp', round(time.time() - t), 's', flush=True)

def _pix(im): w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)

def fyll(a, maske, n=0):
    """Fyller tomrommet mellom øyene med myk utvidelse (pull-push), så filtrering ikke trekker inn svart og filen pakkes godt."""
    a = np.where(maske[..., None], a, 0).astype(np.float32); w = maske.astype(np.float32); niva = [(a, w)]
    while min(a.shape[:2]) > 1:
        h, b = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2; q = lambda x: x[0:h:2, 0:b:2] + x[1:h:2, 0:b:2] + x[0:h:2, 1:b:2] + x[1:h:2, 1:b:2]
        s = q(w); a = q(a * w[..., None]) / np.maximum(s, 1e-6)[..., None]; w = np.minimum(s, 1); niva.append((a, w))
    ut = niva[-1][0]
    for a, w in niva[-2::-1]:
        o = np.repeat(np.repeat(ut, 2, 0), 2, 1); o = np.pad(o, ((0, max(0, a.shape[0] - o.shape[0])), (0, max(0, a.shape[1] - o.shape[1])), (0, 0)), 'edge')[:a.shape[0], :a.shape[1]]; ut = a * w[..., None] + o * (1 - w[..., None])
    return ut

def denoise(a, maske, ARB):
    """Intels RTLightmap-filter på atlaset (pip-hjulet «oidn» pakket ut i ARB/npm/oidn_whl). Øyene fylles ut først så kantene ikke blør."""
    import sys, ctypes; b = fyll(a[..., :3].astype(np.float32), maske, 16); d = f'{ARB}/npm/oidn_whl'
    if not os.path.isdir(d): print('uten støydemping'); return b
    sys.path.insert(0, d); ctypes.CDLL(f'{d}/oidn/lib.linux.x64/libtbb.so.12.5', mode=ctypes.RTLD_GLOBAL); import oidn
    h, w = b.shape[:2]; b = np.ascontiguousarray(b); ut = np.zeros_like(b); v = oidn.NewDevice(); oidn.CommitDevice(v); f = oidn.NewFilter(v, 'RTLightmap')
    oidn.SetSharedFilterImage(f, 'color', b, oidn.FORMAT_FLOAT3, w, h); oidn.SetSharedFilterImage(f, 'output', ut, oidn.FORMAT_FLOAT3, w, h); oidn.CommitFilter(f); oidn.ExecuteFilter(f); print('støydempet', oidn.GetDeviceError(v)); oidn.ReleaseFilter(f); oidn.ReleaseDevice(v)
    return fyll(ut, maske, 16)

def rens():
    """Fjerner flater som ikke kan sees fra noe rimelig ståsted i rommet (innsiden av skap, kontaktflater, bunner)."""
    import bmesh; from mathutils import Vector; from mathutils.bvhtree import BVHTree; from rom_lib import V
    obs = [bpy.data.objects[n] for n in ('rom_A', 'rom_B', 'rom_V')]; P, F = [], []
    for o in obs: n = len(P); P += [v.co.copy() for v in o.data.vertices]; F += [[i + n for i in f.vertices] for f in o.data.polygons]
    T = BVHTree.FromPolygons(P, F); r = np.random.default_rng(3); staa = []
    lo, hi = np.array((-3.6, -.7, -2.35)), np.array((3.6, 1.6, 3.6)); lo2, hi2 = np.array((-1.6, .03, .1)), np.array((1.6, 1.0, 1.6))
    while len(staa) < 180:      # halvparten nær arbeidsbenken, resten hvor som helst; punkter inne i møbler ser baksider og forkastes
        nær = len(staa) % 2; p = V(*(r.uniform(lo2, hi2) if nær else r.uniform(lo, hi)))
        if all((h := T.ray_cast(p, Vector(d)))[0] is None or h[1].dot(Vector(d)) < 0 for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))): staa.append(p)
    def synlig(prover, n):
        for p in prover:
            q = p + n * 2e-4
            for k in staa:
                d = k - q; l = d.length
                if d.dot(n) > .02 * l and T.ray_cast(q, d, l)[0] is None: return True
        return False
    for o in (obs[0], obs[2]):
        me = o.data; vs = me.vertices; ut = []
        for f in me.polygons:
            c = f.center; h = [vs[i].co for i in f.vertices]; q = [c.copy()] + [c.lerp(p, .93) for p in h]
            if f.area > .004:
                m = 14 if f.area > .1 else 6; g = np.linspace(.02, .98, m); a, b, cc, d = h if len(h) == 4 else (*h[:3], h[2]); q += [a.lerp(b, s).lerp(d.lerp(cc, s), t) for s in g for t in g]
            if not synlig(q, f.normal): ut.append(f.index)
        nn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nn); at = me.attributes.new('nn', 'FLOAT_VECTOR', 'CORNER'); at.data.foreach_set('vector', nn)
        ar = sum(me.polygons[i].area for i in ut); n0 = len(me.polygons); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in ut], context='FACES'); bm.to_mesh(me); bm.free()
        nn = np.empty(len(me.loops) * 3, np.float32); me.attributes['nn'].data.foreach_get('vector', nn); me.normals_split_custom_set(nn.reshape(-1, 3)); me.attributes.remove(me.attributes['nn']); print(o.name, 'fjernet', len(ut), 'av', n0, 'flater,', round(ar, 1), 'm2')
    if 'Lys' in obs[0].data.uv_layers: obs[0].data.uv_layers.remove(obs[0].data.uv_layers['Lys'])

def utvid(me, inv, vi, s, steg=10):
    """Hjørner som stikker inn i en annen gjenstand får null lys; uten dette smører de svart utover hele flaten."""
    st = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', st); nl = np.empty(len(st), np.int32); me.polygons.foreach_get('loop_total', nl)
    neste = np.arange(len(inv)) + 1; neste[st + nl - 1] = st; e = np.concatenate([np.stack([inv, inv[neste]], 1), np.stack([inv[neste], inv], 1)])
    første = np.full(vi.max() + 1, -1); første[vi] = inv; e = np.concatenate([e, np.stack([inv, første[vi]], 1), np.stack([første[vi], inv], 1)]); L = s.mean(1); mørk = L < .012 * np.median(L); n0 = mørk.sum()
    for _ in range(steg):
        ok = ~mørk[e[:, 1]] & mørk[e[:, 0]]; i, j = e[ok, 0], e[ok, 1]; n = np.bincount(i, minlength=len(s)); q = n > 0
        if not q.any(): break
        for k in range(3): s[q, k] = (np.bincount(i, s[j, k], len(s))[q] / n[q])
        mørk &= ~q
    print('skjulte hjørner', n0, 'igjen', mørk.sum()); return s

def jevn(me, inv, nn, s, runder=2):
    """Demper støy i hjørnelyset: snitt med naboer langs kantene som peker omtrent samme vei og ikke er mye lysere eller mørkere."""
    st = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', st); nl = np.empty(len(st), np.int32); me.polygons.foreach_get('loop_total', nl)
    neste = np.arange(len(inv)) + 1; neste[st + nl - 1] = st; e = np.concatenate([np.stack([inv, inv[neste]], 1), np.stack([inv[neste], inv], 1)]); e = np.unique(e, axis=0); N = np.zeros((len(s), 3)); np.add.at(N, inv, nn); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    i, j = e[:, 0], e[:, 1]; wn = np.clip((N[i] * N[j]).sum(1) - .55, 0, None) / .45
    for _ in range(runder):
        L = s.mean(1) + 1e-6; w = wn * np.exp(-(np.log(L[i] / L[j]) / .5) ** 2); tot = 1 + np.bincount(i, w, len(s)); s = np.stack([(s[:, k] + np.bincount(i, w * s[j, k], len(s))) / tot for k in range(3)], 1)
    return s

def bak(sc, modus, px, spp, hva, ARB, UT, lagre_exr):
    k = 'dag' if modus == 'dag' else 'morkt'; G = 1 if modus == 'dag' else 128      # gevinst: DWAA er for grov for de små verdiene i mørket
    if 'A' in hva:
        o = bpy.data.objects['rom_A']; im = _bilde(o, 'lysA', px, px, 'Lys'); _bak(sc, o, spp); a = _pix(im); np.save(f'{ARB}/lys_A_{k}.npy', a.astype(np.float16)); _rydd(o)
        lagre_exr(f'{UT}/rom-lys-{k}.exr', np.maximum(denoise(a, a[..., 3] > .5, ARB), 0) * G, 90 if G == 1 else 80)
    if 'B' in hva:
        o = bpy.data.objects['rom_B']; im = _bilde(o, 'lysB', 1024, 372, 'Plate'); _bak(sc, o, spp); a = _pix(im); lagre_exr(f'{UT}/rom-benk-{k}.exr', np.maximum(denoise(a, a[..., 3] > .5, ARB), 0) * G, 97); print('benk snitt', a[100:270, 200:820, :3].mean((0, 1))); _rydd(o)
    if 'V' in hva:
        o = bpy.data.objects['rom_V']; me = o.data
        if 'bak' in me.color_attributes: me.color_attributes.remove(me.color_attributes['bak'])
        c = me.color_attributes.new('bak', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = c; _bak(sc, o, spp, 'VERTEX_COLORS'); a = np.empty(len(me.loops) * 4, np.float32); c.data.foreach_get('color', a); a = a.reshape(-1, 4)[:, :3]
        # samme hjørne + samme normal → samme verdi (sparer hjørner og demper støy)
        vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); nn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nn); q = np.round(nn.reshape(-1, 3) * 8).astype(np.int32)
        nøkkel = np.column_stack([vi, q]); _, inv = np.unique(nøkkel, axis=0, return_inverse=True); inv = inv.ravel(); s = np.stack([np.bincount(inv, a[:, i]) for i in range(3)], 1) / np.bincount(inv)[:, None]; s = jevn(me, inv, nn.reshape(-1, 3), utvid(me, inv, vi, s)); np.save(f'{ARB}/lys_V_{k}.npy', s[inv]); print('V', len(s), 'unike av', len(a), 'snitt', s.mean(0))

def eksport(ARB, UT):
    vis = [o for o in bpy.data.objects if o.name.startswith(('rom_', 'gardin'))]
    o = bpy.data.objects['rom_V']; me = o.data
    for c in list(me.color_attributes): me.color_attributes.remove(c)
    for k in ('dag', 'morkt'):
        f = f'{ARB}/lys_V_{k}.npy'; s = np.load(f) * (4 if k == 'morkt' else 1) if os.path.exists(f) else np.full((len(me.loops), 3), .5); at = me.attributes.new('_LYS' + k.upper(), 'FLOAT_VECTOR', 'CORNER'); at.data.foreach_set('vector', np.sqrt(np.clip(s / LMAX, 0, 1)).astype(np.float32).ravel())
    # benkeplaten og vinduet får enkle materialer her; room.ts bygger de egentlige
    for n in ('benkeplate', 'glass', 'glassrute'):
        m = bpy.data.materials.get(n); m.node_tree.nodes.clear(); b = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled'); u = m.node_tree.nodes.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(b.outputs[0], u.inputs[0])
    for m in bpy.data.materials:
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if b and m.name in ('led', 'led_avtrekk', 'nodlys'):
            for l in list(b.inputs['Emission Color'].links): m.node_tree.links.remove(l)
            b.inputs['Emission Strength'].default_value = 0
    for im in bpy.data.images:
        if im.size[0] > 1024 and im.name.split('.')[0] not in ('periodesystem', 'tavle'): im.scale(1024, max(1, 1024 * im.size[1] // im.size[0]))
        if im.name.startswith(('industrial', 'potted')): im.scale(512, 512)
    for p in bpy.data.objects: p.select_set(p in vis)
    ut = f'{ARB}/rom_raa.glb'; bpy.ops.export_scene.gltf(filepath=ut, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=82, export_attributes=True, export_yup=True, export_apply=False, export_normals=True, export_tangents=False, export_animations=False, export_vertex_color='NONE', export_materials='EXPORT', export_extras=False)
    print(ut, os.path.getsize(ut) // 1024, 'kB')
