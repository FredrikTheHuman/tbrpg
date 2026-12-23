"""Rommet: bygg, belys, render, bak og eksporter. Kjør med bpy 5.3:
  python rom.py bygg                 bygger scenen og lagrer rom.blend
  python rom.py ref  [--kam hoved --w 960 --spp 96 --modus dag --ut fil.png]
  python rom.py env  [--w 2048 --spp 256 --modus dag|morkt]
  python rom.py rens                 fjerner skjulte flater og pakker lysmap-UV på nytt
  python rom.py etter [--modus dag|morkt]      støydemping av det bakte lyset
  python rom.py bak  [--px 2048 --spp 256 --modus dag|morkt --hva A,B,V]
  python rom.py eksport
Arbeidsmappe settes med ROM_ARB (HDRI, kart, blend-fil); resultatet havner i public/assets."""
import sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector, Matrix
ARB = os.environ.get('ROM_ARB', '/tmp/claude-0/s/097228059219/scratchpad/rom'); UT = os.environ.get('ROM_UT') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets'))
arg = sys.argv[1:]; steg = arg[0]; O = {arg[i][2:]: arg[i + 1] for i in range(1, len(arg) - 1, 2)}
def opt(k, d): return type(d)(O.get(k, d))
BLEND = f'{ARB}/rom.blend'; HDRI = f'{ARB}/hdri/snowy_hillside_4k.hdr'; HDRI_ROT = 99.0
DAG = dict(himmel=44.0, led=5.0, avtrekk=3.0, nod=1.0); MORKT = dict(himmel=9.0, led=0.0, avtrekk=2.2, nod=.6, gardin=.15)
SKUMRING = (.30, .52, 1.0)      # farge på himmelen i mørk modus
GARDIN = (.45, .66, 1.0)        # skumringslys gjennom rullegardinene

SOL = .45        # hvor mye av solskiva som slipper gjennom
GLIPE = .035     # åpning under rullegardinene

def oppsett():
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 8; c.diffuse_bounces = 5; c.glossy_bounces = 4; c.transparent_max_bounces = 16; c.caustics_reflective = False; c.caustics_refractive = False
    c.sample_clamp_indirect = 8; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.blur_glossy = .5; sc.render.threads_mode = 'FIXED'; sc.render.threads = 4; sc.render.use_persistent_data = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'None'
    return sc

def bygg():
    from rom_lib import DELER, V
    import rom_modell as R
    bpy.ops.wm.read_factory_settings(use_empty=True); t = time.time(); R.bygg(f'{ARB}/ferdig', f'{ARB}/modell'); print('deler', len(DELER), round(time.time() - t, 1), 's')
    grupper = {}
    for ob, k in DELER: grupper.setdefault(k, []).append(ob)
    for k, obs in grupper.items():
        for o in obs:
            uv = o.data.uv_layers
            if uv: uv[0].name = 'UVMap'
        with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs): bpy.ops.object.join()
        o = obs[0]; o.name = o.data.name = 'rom_' + k; bpy.context.view_layer.objects.active = o
        for p in bpy.data.objects: p.select_set(p == o)
        if k in 'AV':
            m = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 80; bpy.ops.object.modifier_apply(modifier='wn')
        print(k, len(o.data.polygons), 'flater', len(o.data.vertices), 'hjørner', len(o.data.materials), 'materialer')
    lysmap_uv(bpy.data.objects['rom_A'])
    # lys
    sc = bpy.context.scene; w = bpy.data.worlds.new('himmel'); sc.world = w; nt = w.node_tree; bg = nt.nodes['Background']; e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = himmel(); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value[2] = math.radians(HDRI_ROT)
    nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs[0]); mx = nt.nodes.new('ShaderNodeMix'); mx.name = 'tone'; mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (1, 1, 1, 1); nt.links.new(e.outputs[0], mx.inputs[6]); nt.links.new(mx.outputs[2], bg.inputs[0]); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 2048
    for i, (a, b) in enumerate(R.VINDU):
        l = bpy.data.lights.new(f'portal{i}', 'AREA'); l.shape = 'RECTANGLE'; l.size = b - a; l.size_y = R.VT - R.VB; l.cycles.is_portal = True; o = bpy.data.objects.new(l.name, l); sc.collection.objects.link(o); o.matrix_world = Matrix.Translation(V(R.X0 - .30, (R.VB + R.VT) / 2, (a + b) / 2)) @ Matrix.Rotation(math.radians(-90), 4, 'Y') @ Matrix.Rotation(math.radians(90), 4, 'Z')
    # mørkleggingsgardiner: egne objekter som bare finnes i mørk modus
    for i, (a, b) in enumerate(R.VINDU):
        me = bpy.data.meshes.new('gardin'); x = R.X0 - .088; me.from_pydata([V(x, R.VB + GLIPE, b - .012), V(x, R.VB + GLIPE, a + .012), V(x, R.VT - .08, a + .012), V(x, R.VT - .08, b - .012)], [], [(0, 1, 2, 3)]); me.materials.append(bpy.data.materials['stoff']); o = bpy.data.objects.new(f'gardin{i}', me); sc.collection.objects.link(o)
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=False); print('lagret')

def himmel():
    """HDRI-en med dempet sol: flekkene på fronter og gulv skal være myke og ikke brenne ut bak glasset."""
    im = bpy.data.images.load(HDRI); a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(-1, 4); l = a[:, :3].max(1); t = np.percentile(l, 99.5); k = np.where(l > t, (t + (l - t) * SOL) / np.maximum(l, 1e-6), 1)[:, None]
    print('himmel: terskel', round(float(t), 2), 'maks', round(float(l.max()), 1), 'solandel', round(float((l * (1 - k[:, 0])).sum() / l.sum()), 3)); a[:, :3] *= k; im.pixels.foreach_set(a.ravel()); im.filepath_raw = f'{ARB}/himmel.hdr'; im.file_format = 'HDR'; im.save(); return im

def lysmap_uv(o):
    """Eget UV-sett til lysmappen. Øyene skaleres etter hvor nær hovedutsnittet de ligger."""
    import bmesh
    for p in bpy.data.objects: p.select_set(p == o)      # ellers blir alle valgte objekter med i redigeringsmodus og pakket om
    bpy.context.view_layer.objects.active = o; lag = o.data.uv_layers.new(name='Lys'); o.data.uv_layers.active = lag
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    bm = bmesh.new(); bm.from_mesh(o.data); uv = bm.loops.layers.uv['Lys']; bm.faces.ensure_lookup_table(); sett = set()
    navn = [m.name for m in o.data.materials]
    for f0 in bm.faces:
        if f0.index in sett: continue
        oy, stakk = [], [f0]; sett.add(f0.index)
        while stakk:
            f = stakk.pop(); oy.append(f)
            for l in f.loops:
                for l2 in l.edge.link_loops:
                    g = l2.face
                    if g.index in sett: continue
                    a, b = l[uv].uv, l.link_loop_next[uv].uv; c, d = l2[uv].uv, l2.link_loop_next[uv].uv
                    if ((a - d).length < 1e-5 and (b - c).length < 1e-5): sett.add(g.index); stakk.append(g)
        # riktig metrisk skala × viktighet
        ar3 = sum(f.calc_area() for f in oy); ar2 = sum(abs(sum((l[uv].uv.x * l.link_loop_next[uv].uv.y - l.link_loop_next[uv].uv.x * l[uv].uv.y) for l in f.loops)) / 2 for f in oy); c = sum((f.calc_center_median() * f.calc_area() for f in oy), Vector()) / max(ar3, 1e-12); m = navn[oy[0].material_index]
        x, y, z = c.x, c.z, -c.y; s = 1.0
        if m == 'himling': s = .45
        elif m in ('vegg', 'gulv'): s = .7
        elif z < -2.4 and y > -.85 and -3.3 < x < 2.4: s = 1.9
        elif z > 1.5: s = .6
        elif abs(z) < .5 and abs(x) < 1.9: s = 1.2
        if ar3 < .004: s *= 1.6
        k = s * math.sqrt(ar3 / max(ar2, 1e-14))
        for f in oy:
            for l in f.loops: l[uv].uv *= k
    # Fasene er smalere enn en piksel og ville hentet lys fra naboøyene. De pakkes ikke, men låner lyset fra flaten de hører til.
    smal = lambda f: f.calc_area() < .005 * max(e.calc_length() for e in f.edges); S = {f.index for f in bm.faces if smal(f)}; stor = {i for i in S if not any(g.index not in S for v in bm.faces[i].verts for g in v.link_faces)}; S -= stor
    for f in bm.faces: f.select_set(False)
    for f in bm.faces:
        if f.index not in S: f.select_set(True)
    bm.to_mesh(o.data); bm.free(); o.data.uv_layers.active = o.data.uv_layers['Lys']; print('faser', len(S), 'av', len(o.data.polygons))
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', margin_method='FRACTION', margin=.0019, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    bm = bmesh.new(); bm.from_mesh(o.data); uv = bm.loops.layers.uv['Lys']; bm.faces.ensure_lookup_table(); t = 0
    for i in S:
        f = bm.faces[i]; nabo = [g for e in f.edges for g in e.link_faces if g.index not in S] or [g for v in f.verts for g in v.link_faces if g.index not in S]; g = max(nabo, key=lambda g: g.normal.dot(f.normal) + .001 * g.calc_area())
        m = sum((l[uv].uv for l in g.loops), Vector((0, 0))) / len(g.loops)
        for l in f.loops:
            k = min(g.loops, key=lambda q: (q.vert.co - l.vert.co).length_squared)[uv].uv; d = m - k; l[uv].uv = k + d * min(.5, .0007 / max(d.length, 1e-6)); t += 1
    bm.to_mesh(o.data); bm.free()
    # texeltetthet: hvor mange cm én piksel i et 2048-kart dekker
    a3 = sum(p.area for p in o.data.polygons if p.index not in S); print('lånte hjørner', t, 'cm per piksel i snitt ved 2048:', round(100 * math.sqrt(a3) / 2048, 2))
    u = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['Lys'].data.foreach_get('uv', u); print('lysmap-UV', u.min(), u.max()); o.data.uv_layers.active = o.data.uv_layers['UVMap']; o.data.uv_layers['UVMap'].active_render = True

def modus(m):
    L = DAG if m == 'dag' else MORKT; mat = bpy.data.materials
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = L['himmel']
    bpy.context.scene.world.node_tree.nodes['tone'].inputs[7].default_value = (1, 1, 1, 1) if m == 'dag' else (*SKUMRING, 1)
    for n, k in (('led', 'led'), ('nodlys', 'nod')): mat[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = L[k]
    b = mat['stoff'].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*GARDIN, 1); b.inputs['Emission Strength'].default_value = L.get('gardin', 0)
    if 'rom_E2' in bpy.data.objects:
        o = bpy.data.objects['rom_E2']; mm = mat.get('led_avtrekk') or mat['led'].copy(); mm.name = 'led_avtrekk'; o.data.materials[0] = mm; mm.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = L['avtrekk']
    for o in bpy.data.objects:
        if o.name.startswith('gardin'): o.hide_render = m == 'dag'
        if o.name == 'rom_R': o.hide_render = True      # vindusruta tegnes bare i WebGL

KAM = dict(rekke=((-1.6, .55, -1.55), (-1.75, .42, -3.3), 44), hoved=((0, .42, .95), (0, .1, 0), 38), bred=((0, .75, 2.2), (0, .15, -1.5), 60), venstre=((1.5, .7, .9), (-3, .3, -1.2), 60), hoyre=((-1.6, .7, .3), (3, .2, -1.5), 60), bak=((0, .7, -1.8), (.4, .1, 4), 65), benk=((0, .10, -2.0), (0, .12, -3.3), 45), lav=((.25, .16, .62), (-.1, .12, -.5), 42), opp=((-.5, .3, 1.5), (0, .9, -3.4), 55))
def kamera(navn, w, h):
    from rom_lib import V
    p, t, fov = KAM[navn]; sc = bpy.context.scene; c = bpy.data.cameras.new('k'); o = bpy.data.objects.new('k', c); sc.collection.objects.link(o); sc.camera = o; c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(fov); c.clip_start = .02; d = V(*t) - V(*p); o.matrix_world = Matrix.Translation(V(*p)) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4(); sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.resolution_percentage = 100

def proveobjekter():
    """Samme prøveobjekter som dev/rom.html?ting=1, til sammenligning av skygger og lys."""
    from rom_lib import V, sylinder, boks, drei; from rom_modell import lin
    def M(n, c, r, m=0, a=1): q = bpy.data.materials.new(n); b = q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(c); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; b.inputs['Alpha'].default_value = a
    M('p1', '#d8d8d4', .6); M('p2', '#b03a2e', .35); M('p3', '#33363a', .5); M('p4', '#c8cacc', .2, 1); M('p5', '#ffffff', .05, 1); M('p6', '#1c5fd0', .05, 0, .8); kule = lambda r: [(r * math.sin(i * math.pi / 32), r - r * math.cos(i * math.pi / 32)) for i in range(33)]
    sylinder('p1', (-.22, 0, 0), .035, .10, 48, 0); drei('p2', kule(.04), (0, 0, .05), 48); boks('p3', .15, .25, 0, .02, .045, .115, 0); sylinder('p4', (.3, 0, -.1), .006, .45, 24, 0); drei('p5', kule(.035), (.1, 0, -.12), 48); sylinder('p6', (-.08, 0, -.12), .03, .06, 48, 0)

def lagre_exr(navn, a, q=95):
    """a: (h, w, 3) med rad 0 nederst. Halv presisjon, DWAA."""
    h, w = a.shape[:2]; im = bpy.data.images.new('ut', w, h, float_buffer=True, alpha=False); b = np.ones((h, w, 4), np.float32); b[..., :3] = a; im.pixels.foreach_set(b.ravel()); s = bpy.context.scene.render.image_settings; s.file_format = 'OPEN_EXR'; s.color_mode = 'RGB'; s.color_depth = '16'; s.exr_codec = 'DWAA'; s.quality = q
    im.save_render(navn, scene=bpy.context.scene); bpy.data.images.remove(im); print(navn, w, h, os.path.getsize(navn) // 1024, 'kB')

def lagre_png(navn, s, spp):
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'; s.cycles.samples = spp; s.render.filepath = navn; t = time.time(); bpy.ops.render.render(write_still=True); print(navn, round(time.time() - t), 's')

if steg == 'bygg': bygg()
else:
    bpy.ops.wm.open_mainfile(filepath=BLEND); sc = oppsett(); m = opt('modus', 'dag'); modus(m)
    if steg == 'ref' and opt('ting', 0): proveobjekter()
    if steg == 'ref':
        w = opt('w', 960); kamera(opt('kam', 'hoved'), w, opt('h', w * 9 // 16)); sc.view_settings.exposure = opt('ev', 0.0); lagre_png(opt('ut', f'{ARB}/ref_{opt("kam", "hoved")}_{m}.png'), sc, opt('spp', 64))
    if steg == 'env':
        from rom_lib import V
        w = opt('w', 2048); c = bpy.data.cameras.new('env'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.clip_start = .01; o = bpy.data.objects.new('env', c); sc.collection.objects.link(o); sc.camera = o; o.matrix_world = Matrix.Translation(V(0, .15, 0)) @ Matrix.Rotation(math.radians(-90), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')
        sc.render.resolution_x, sc.render.resolution_y = w, w // 2; sc.cycles.samples = opt('spp', 128); r = sc.render.image_settings; r.file_format = 'OPEN_EXR'; r.color_mode = 'RGB'; r.color_depth = '16'; r.exr_codec = 'DWAA'; r.quality = opt('q', 95); ut = opt('ut', f'{UT}/rom-omgivelse-{m}.exr'); t = time.time()
        if m != 'dag': r.exr_codec = 'ZIP'; sc.render.filepath = f'{ARB}/env_{m}.exr'
        else: sc.render.filepath = ut
        bpy.ops.render.render(write_still=True)
        if m != 'dag':      # mørket lagres med gevinst 128, ellers spiser DWAA de små verdiene
            im = bpy.data.images.load(f'{ARB}/env_{m}.exr'); a = np.empty(w * w * 2, np.float32); im.pixels.foreach_get(a); lagre_exr(ut, a.reshape(w // 2, w, 4)[..., :3] * 128, 90)
        print(ut, round(time.time() - t), 's')
    if steg == 'rens':
        import rom_bak; rom_bak.rens(); lysmap_uv(bpy.data.objects['rom_A']); bpy.ops.wm.save_as_mainfile(filepath=BLEND); print('lagret')
    if steg == 'etter':
        import rom_bak; rom_bak.etterarbeid(m, ARB, UT, lagre_exr)
    if steg == 'bak':
        import rom_bak; rom_bak.bak(sc, m, opt('px', 2048), opt('spp', 128), opt('hva', 'A,B,V').split(','), ARB, UT, lagre_exr)
    if steg == 'eksport':
        import rom_bak; rom_bak.eksport(ARB, UT)
