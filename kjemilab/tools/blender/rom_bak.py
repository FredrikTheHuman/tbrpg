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

def rens(sc, px, spp):
    """Fjerner flater som aldri får lys (innsiden av skap, skjulte kontaktflater), målt med en rask bake."""
    import bmesh
    o = bpy.data.objects['rom_A']; im = _bilde(o, 'rens', px, px, 'Lys'); _bak(sc, o, spp); a = _pix(im)[..., :3].max(-1); _rydd(o); bpy.data.images.remove(im)
    uv = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['Lys'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); ut = []
    met = {i for i, m in enumerate(o.data.materials) if m.name in ('stal', 'aluminium', 'krom')}
    for f in o.data.polygons:
        if f.material_index in met: continue
        p = uv[list(f.loop_indices)]; c = p.mean(0); q = [c + (r - c) * t for t in (0, .5, .9) for r in p]
        if len(p) == 4: q += [(p[0] * (1 - s) + p[1] * s) * (1 - t) + (p[3] * (1 - s) + p[2] * s) * t for s in np.linspace(.04, .96, 12) for t in np.linspace(.04, .96, 12)]
        q = np.clip((np.array(q) * px).astype(int), 0, px - 1)
        if np.quantile(a[q[:, 1], q[:, 0]], .94) < .008: ut.append(f.index)
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); n = len(bm.faces); ar = sum(bm.faces[i].calc_area() for i in ut); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in ut], context='FACES'); bm.to_mesh(o.data); bm.free(); print('fjernet', len(ut), 'av', n, 'flater,', round(ar, 1), 'm2'); o.data.uv_layers.remove(o.data.uv_layers['Lys'])

def bak(sc, modus, px, spp, hva, ARB, UT, lagre_exr):
    k = 'dag' if modus == 'dag' else 'morkt'
    if 'A' in hva:
        o = bpy.data.objects['rom_A']; im = _bilde(o, 'lysA', px, px, 'Lys'); _bak(sc, o, spp); a = _pix(im); np.save(f'{ARB}/lys_A_{k}.npy', a.astype(np.float16)); _rydd(o)
        lagre_exr(f'{UT}/rom-lys-{k}.exr', np.maximum(denoise(a, a[..., 3] > .5, ARB), 0), 90)
    if 'B' in hva:
        o = bpy.data.objects['rom_B']; im = _bilde(o, 'lysB', 1024, 372, 'Plate'); _bak(sc, o, spp * 2); a = _pix(im); lagre_exr(f'{UT}/rom-benk-{k}.exr', np.maximum(denoise(a, a[..., 3] > .5, ARB), 0), 97); print('benk snitt', a[100:270, 200:820, :3].mean((0, 1))); _rydd(o)
    if 'V' in hva:
        o = bpy.data.objects['rom_V']; me = o.data
        if 'bak' in me.color_attributes: me.color_attributes.remove(me.color_attributes['bak'])
        c = me.color_attributes.new('bak', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = c; _bak(sc, o, spp, 'VERTEX_COLORS'); a = np.empty(len(me.loops) * 4, np.float32); c.data.foreach_get('color', a); a = a.reshape(-1, 4)[:, :3]
        # samme hjørne + samme normal → samme verdi (sparer hjørner og demper støy)
        vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); nn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nn); q = np.round(nn.reshape(-1, 3) * 8).astype(np.int32)
        nøkkel = np.column_stack([vi, q]); _, inv = np.unique(nøkkel, axis=0, return_inverse=True); inv = inv.ravel(); s = np.stack([np.bincount(inv, a[:, i]) for i in range(3)], 1) / np.bincount(inv)[:, None]; np.save(f'{ARB}/lys_V_{k}.npy', s[inv]); print('V', len(s), 'unike av', len(a), 'snitt', s.mean(0))

def eksport(ARB, UT):
    vis = [o for o in bpy.data.objects if o.name.startswith(('rom_', 'gardin'))]
    o = bpy.data.objects['rom_V']; me = o.data
    for c in list(me.color_attributes): me.color_attributes.remove(c)
    for k in ('dag', 'morkt'):
        f = f'{ARB}/lys_V_{k}.npy'; s = np.load(f) if os.path.exists(f) else np.full((len(me.loops), 3), .5); at = me.attributes.new('_LYS' + k.upper(), 'FLOAT_VECTOR', 'CORNER'); at.data.foreach_set('vector', np.sqrt(np.clip(s / LMAX, 0, 1)).astype(np.float32).ravel())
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
    for p in bpy.data.objects: p.select_set(p in vis)
    ut = f'{ARB}/rom_raa.glb'; bpy.ops.export_scene.gltf(filepath=ut, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=82, export_attributes=True, export_yup=True, export_apply=False, export_normals=True, export_tangents=False, export_animations=False, export_vertex_color='NONE', export_materials='EXPORT', export_extras=False)
    print(ut, os.path.getsize(ut) // 1024, 'kB')
