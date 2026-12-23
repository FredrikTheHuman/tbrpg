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

def fyll(a, maske, kant=2):
    """Fyller tomrommet mellom øyene med myk utvidelse (pull-push), så filtrering ikke trekker inn svart og filen pakkes godt."""
    a = np.where(maske[..., None], a, 0).astype(np.float32); w = maske.astype(np.float32)
    for _ in range(kant):       # nærmest øya brukes øyas egen verdi; teksturfilteret leser en piksel utenfor kanten
        r = lambda x: sum(np.roll(x, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)); n = r(w); ny = (w == 0) & (n > 0); a = np.where(ny[..., None], r(a) / np.maximum(n, 1)[..., None], a); w = np.where(ny, 1, w).astype(np.float32)
    niva = [(a, w)]
    while min(a.shape[:2]) > 1:
        h, b = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2; q = lambda x: x[0:h:2, 0:b:2] + x[1:h:2, 0:b:2] + x[0:h:2, 1:b:2] + x[1:h:2, 1:b:2]
        s = q(w); a = q(a * w[..., None]) / np.maximum(s, 1e-6)[..., None]; w = np.minimum(s, 1); niva.append((a, w))
    ut = niva[-1][0]
    for a, w in niva[-2::-1]:
        o = np.repeat(np.repeat(ut, 2, 0), 2, 1); o = np.pad(o, ((0, max(0, a.shape[0] - o.shape[0])), (0, max(0, a.shape[1] - o.shape[1])), (0, 0)), 'edge')[:a.shape[0], :a.shape[1]]; ut = a * w[..., None] + o * (1 - w[..., None])
    return ut

def denoise(a, maske, ARB):
    """Intels RTLightmap-filter på atlaset (pip-hjulet «oidn» pakket ut i ARB/npm/oidn_whl). Øyene fylles ut først så kantene ikke blør."""
    import sys, ctypes; b = fyll(a[..., :3].astype(np.float32), maske); d = f'{ARB}/npm/oidn_whl'
    if not os.path.isdir(d): print('uten støydemping'); return b
    sys.path.insert(0, d); ctypes.CDLL(f'{d}/oidn/lib.linux.x64/libtbb.so.12.5', mode=ctypes.RTLD_GLOBAL); import oidn
    h, w = b.shape[:2]; b = np.ascontiguousarray(b); ut = np.zeros_like(b); v = oidn.NewDevice(); oidn.CommitDevice(v); f = oidn.NewFilter(v, 'RTLightmap')
    oidn.SetSharedFilterImage(f, 'color', b, oidn.FORMAT_FLOAT3, w, h); oidn.SetSharedFilterImage(f, 'output', ut, oidn.FORMAT_FLOAT3, w, h); oidn.CommitFilter(f); oidn.ExecuteFilter(f); print('støydempet', oidn.GetDeviceError(v)); oidn.ReleaseFilter(f); oidn.ReleaseDevice(v)
    return fyll(ut, maske)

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

def _geo(me):
    """Nett som numpy: hjørner, normaler per flate, start og antall per flate."""
    n = len(me.loops); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
    st = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', st); lt = np.empty(len(st), np.int32); me.polygons.foreach_get('loop_total', lt); no = np.empty(len(st) * 3, np.float32); me.polygons.foreach_get('normal', no)
    return vi, co.reshape(-1, 3), no.reshape(-1, 3), st, lt

def raster(me, px, cm=.9):
    """Romposisjon, normal og dekning for hver piksel i lysmappet, og hvilke piksler som hører til en flate på rundt én piksels bredde. Lånte faser (urimelig liten UV) hoppes over."""
    vi, co, no, st, lt = _geo(me); uv = np.empty(len(vi) * 2, np.float32); me.uv_layers['Lys'].data.foreach_get('uv', uv); U = uv.reshape(-1, 2).astype(np.float64) * px - .5; tett = px / 2048 * 100 / cm
    P, N, M = np.zeros((px, px, 3), np.float32), np.zeros((px, px, 3), np.float32), np.zeros((px, px), bool); smale_ = []; Q = M.copy()
    for f in range(len(st)):
        L = np.arange(st[f], st[f] + lt[f]); X = co[vi[L]]
        for k in range(1, len(L) - 1):
            a, b, c = U[L[0]], U[L[k]], U[L[k + 1]]; q = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(q) < .02 or abs(q) < .01 * np.linalg.norm(np.cross(X[k] - X[0], X[k + 1] - X[0])) * tett ** 2: continue
            T = np.array([a, b, c]); X3 = np.array([X[0], X[k], X[k + 1]]); kant = np.linalg.norm(T - T[[1, 2, 0]], axis=1)
            if abs(q) < 1.5 * kant.max(): smale_.append((T, X3, (int(kant.argmin()) + 2) % 3, kant.max(), f))
            lo = np.maximum(np.ceil(np.minimum(np.minimum(a, b), c) - 1e-3), 0).astype(int); hi = np.minimum(np.floor(np.maximum(np.maximum(a, b), c) + 1e-3), px - 1).astype(int)
            if (hi < lo).any(): continue
            gx, gy = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); u = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / q; v = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / q
            i = (u >= -.002) & (v >= -.002) & (u + v <= 1.002); y, x = gy[i], gx[i]; u, v = u[i][:, None], v[i][:, None]; P[y, x] = X[0] * (1 - u - v) + X[k] * u + X[k + 1] * v; N[y, x] = no[f]; M[y, x] = True; Q[y, x] = abs(q) < 2.5 * kant.max()
    for T, X3, i, l, f in smale_:       # smalere enn en piksel: følg flaten på langs og ta pikslene den streifer
        t = np.repeat(np.linspace(0, 1, int(l * 2) + 2), 3)[:, None]; r = np.tile([0, .5, 1], len(t) // 3)[:, None]; j, k = (i + 1) % 3, (i + 2) % 3; g = lambda Q: Q[i] * (1 - t) + (Q[j] * (1 - r) + Q[k] * r) * t
        x, y = np.clip(np.round(g(T)), 0, px - 1).astype(int).T; ny = ~M[y, x]; P[y[ny], x[ny]] = g(X3)[ny]; N[y[ny], x[ny]] = no[f]; M[y[ny], x[ny]] = Q[y[ny], x[ny]] = True
    return P, N, M, Q

def kantvekt(M, R):
    """1 på øyer der en rute på 2R + 1 ikke får plass, ellers fra 1 ved øykanten til 0 R piksler inn."""
    def boks(m, r): s = np.pad(np.cumsum(np.cumsum(np.pad(m.astype(np.int64), r), 0), 1), ((1, 0), (1, 0))); k = 2 * r + 1; return s[k:, k:] - s[:-k, k:] - s[k:, :-k] + s[:-k, :-k]
    inn = sum((boks(M, r) == (2 * r + 1) ** 2).astype(np.float32) for r in range(1, R + 1)); smal = boks(boks(M, R) == (2 * R + 1) ** 2, R) == 0
    return np.where(M, np.where(smal, 1, 1 - inn / R), 0)

def romlys(P, N, L, P2, N2, h):
    """Lyset rundt punktene P2, slått opp i et grovt romgitter av de sikre punktene: seks retninger per rute, trilineært. nan der ingen er i nærheten."""
    def deler(P, N):
        x = P / h + 512; b = np.floor(x).astype(np.int64); f = x - b
        for c in range(8):
            e = np.array([c & 1, c >> 1 & 1, c >> 2]); w = np.prod(np.where(e, f, 1 - f), 1); y = b + e; k = (y[:, 0] * 1024 + y[:, 1]) * 1024 + y[:, 2]
            for a in range(3): yield k * 6 + a * 2 + (N[:, a] > 0), w * N[:, a] ** 2
    K, W = zip(*deler(P, N)); K = np.concatenate(K); W = np.concatenate(W); nk, I = np.unique(K, return_inverse=True); I = I.ravel(); w = np.bincount(I, W); S = np.stack([np.bincount(I, W * np.tile(L[:, k], 24)) for k in range(3)], 1); ut, tot = np.zeros((len(P2), 3)), np.zeros(len(P2))
    for k, v in deler(P2, N2): i = np.minimum(np.searchsorted(nk, k), len(nk) - 1); ok = nk[i] == k; ut += (v * ok)[:, None] * S[i]; tot += v * ok * w[i]
    return np.where(tot[:, None] > .5, ut / np.maximum(tot, 1e-9)[:, None], np.nan)

def romglatt(P, N, L, G, h, plan, dl, kast=4):
    """Glatter lyset i romkoordinater: bilateralt gitter over (retning, plan, u, v, log lys), snitt over tilfeldig forskjøvne gitter.

    Naboer hentes fra alle øyer i samme plan. h = maskevidde i meter, plan = tykkelsen på ett plan, dl = maskevidde i blendertrinn per runde."""
    r = np.random.default_rng(1); q = np.round(N * 4).astype(np.int64); enhet = lambda x: x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9)
    n = enhet(q.astype(np.float64)); u = enhet(np.cross(np.where(np.abs(n[:, 1:2]) < .9, np.array([[0, 1., 0]]), np.array([[1., 0, 0]])), n)); v = np.cross(n, u)
    pu, pv, pn = (P * u).sum(1) / h, (P * v).sum(1) / h, (P * n).sum(1) / plan; ret = (q[:, 0] + 4) * 81 + (q[:, 1] + 4) * 9 + q[:, 2] + 4; s = L
    for d in dl:
        g = np.log2(np.maximum(G.mean(1), 1e-6)) / d; tot = np.zeros(s.shape)
        for _ in range(kast):
            o = r.random(4); x = np.stack([pu + o[0], pv + o[1], g + o[2]], 1) + 4096; b = np.floor(x).astype(np.int64); f = x - b; pl = np.floor(pn + o[3]).astype(np.int64) + 4096; K, W = [], []
            for c in range(8): e = np.array([c & 1, c >> 1 & 1, c >> 2]); W.append(np.prod(np.where(e, f, 1 - f), 1)); y = b + e; K.append((((ret * 8192 + pl) * 8192 + y[:, 0]) * 8192 + y[:, 1]) * 64 + (y[:, 2] & 63))
            _, I = np.unique(np.concatenate(K), return_inverse=True); I = I.ravel(); W = np.concatenate(W); m = I.max() + 1; w = np.maximum(np.bincount(I, W, m), 1e-9)
            for k in range(3): tot[:, k] += (W * (np.bincount(I, W * np.tile(s[:, k], 8), m) / w)[I]).reshape(8, -1).sum(0)
        G = s = (tot / kast).astype(np.float32)
    return s

def bak(sc, modus, px, spp, hva, ARB, UT, lagre_exr):
    k = 'dag' if modus == 'dag' else 'morkt'; G = 1 if modus == 'dag' else 128      # gevinst: DWAA er for grov for de små verdiene i mørket
    if 'A' in hva:
        o = bpy.data.objects['rom_A']; im = _bilde(o, 'lysA', px, px, 'Lys'); _bak(sc, o, spp); a = _pix(im); np.save(f'{ARB}/lys_A_{k}.npy', a.astype(np.float32)); _rydd(o)
    if 'B' in hva:
        o = bpy.data.objects['rom_B']; im = _bilde(o, 'lysB', 1024, 372, 'Plate'); _bak(sc, o, spp); a = _pix(im); lagre_exr(f'{UT}/rom-benk-{k}.exr', np.maximum(denoise(a, a[..., 3] > .5, ARB), 0) * G, 97); print('benk snitt', a[100:270, 200:820, :3].mean((0, 1))); _rydd(o)
    if 'V' in hva:
        o = bpy.data.objects['rom_V']; me = o.data
        if 'bak' in me.color_attributes: me.color_attributes.remove(me.color_attributes['bak'])
        c = me.color_attributes.new('bak', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = c; _bak(sc, o, spp, 'VERTEX_COLORS'); a = np.empty(len(me.loops) * 4, np.float32); c.data.foreach_get('color', a); a = a.reshape(-1, 4)[:, :3]
        # samme hjørne + samme normal → samme verdi (sparer hjørner og demper støy)
        vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); nn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nn); q = np.round(nn.reshape(-1, 3) * 8).astype(np.int32)
        nøkkel = np.column_stack([vi, q]); _, inv = np.unique(nøkkel, axis=0, return_inverse=True); inv = inv.ravel(); s = np.stack([np.bincount(inv, a[:, i]) for i in range(3)], 1) / np.bincount(inv)[:, None]; s = utvid(me, inv, vi, s); np.save(f'{ARB}/lys_V_{k}.npy', s[inv]); print('V', len(s), 'unike av', len(a), 'snitt', s.mean(0))

def etterarbeid(modus, ARB, UT, lagre_exr):
    """Støydemping av ferdig bakt lys. Eget trinn, så det kan gjøres om uten å bake på nytt."""
    k = 'dag' if modus == 'dag' else 'morkt'; G = 1 if modus == 'dag' else 128; a = np.load(f'{ARB}/lys_A_{k}.npy').astype(np.float32); d = np.maximum(denoise(a, a[..., 3] > .5, ARB), 0)
    # OIDN trenger noen titalls piksler for å skille støy fra kant. Lister, karmer og rammer glattes i stedet i rommet, ut fra rådataene.
    P, N, M, Q = raster(bpy.data.objects['rom_A'].data, len(a)); S = kantvekt(M, 10); r, dm = a[M][:, :3], d[M]
    # Skumringen er mykt lys uten skarpe skygger, men har mer støy: videre maske, og enkeltpunkter som stikker ut kuttes.
    natt = k == 'morkt'; h, trinn = (.10, (4, 2, 1)) if natt else (.05, (2.5, 1.2, .7))
    if natt: b = romglatt(P[M], N[M], dm, dm, .15, .006, (6, 4)); dm = dm * np.minimum(1, 2 * b.mean(1) / np.maximum(dm.mean(1), 1e-9))[:, None]; d[M] = dm
    r = r * np.minimum(1, 4 * dm.mean(1) / np.maximum(r.mean(1), 1e-9))[:, None]
    f = np.zeros_like(d); f[M] = romglatt(P[M], N[M], r, dm, h, .006, trinn); d += (f - d) * S[..., None]
    # Piksler på flater rundt én piksel brede er ofte ikke bakt selv og kan ha arvet margen fra en lys naboøy. De får aldri være lysere enn lyset rundt dem.
    v = M & ~Q & ((S == 1) | (np.random.default_rng(2).random(M.shape) < .2)); rundt = np.full((Q.sum(), 3), np.nan)
    for h in (.03, .08, .2): i = np.isnan(rundt[:, 0]); rundt[i] = romlys(P[v], N[v], d[v], P[Q][i], N[Q][i], h)
    i = np.isnan(rundt[:, 0]); e = lambda n: np.full((n, 3), 3 ** -.5); rundt[i] = romlys(P[v], e(v.sum()), d[v], P[Q][i], e(i.sum()), .05)      # ingen med samme retning: snittet av alt rundt
    x = d[Q]; tak = 1.15 * np.nan_to_num(rundt.mean(1), nan=1e9); d[Q] = x * np.minimum(1, tak / np.maximum(x.mean(1), 1e-9))[:, None]; print('streifet', Q.sum(), 'uten nabo', np.isnan(rundt[:, 0]).sum(), 'dempet', (x.mean(1) > tak).sum())
    lagre_exr(f'{UT}/rom-lys-{k}.exr', fyll(d, M) * G, 90 if G == 1 else 80); m = np.pad(np.cumsum(np.cumsum(np.pad(M.astype(np.int64), 8), 0), 1), ((1, 0), (1, 0))); nær = m[17:, 17:] - m[:-17, 17:] - m[17:, :-17] + m[:-17, :-17]; print('smale øyer', (S == 1).sum(), 'av', M.sum(), 'piksler, bakt uten flate:', ((a[..., 3] > .5) & (nær == 0)).sum())
    me = bpy.data.objects['rom_V'].data; vi, co, _, st, lt = _geo(me); nn = np.empty(len(vi) * 3, np.float32); me.corner_normals.foreach_get('vector', nn); s = np.load(f'{ARB}/lys_V_{k}.npy').astype(np.float32)
    # øverste punktrad på radiatorene ligger inne i toppristen og er svart: ta lyset fra raden under
    L = np.arange(len(vi)); fl = np.repeat(np.arange(len(st)), lt); mi = np.empty(len(st), np.int32); me.polygons.foreach_get('material_index', mi); z = co[vi][:, 2]; rad = (mi == me.materials.find('radiator'))[fl]; topp = z[rad].max()
    p0, p1 = np.where(L == st[fl], st[fl] + lt[fl] - 1, L - 1), np.where(L == st[fl] + lt[fl] - 1, st[fl], L + 1); under = np.where(z[p0] < z[p1], p0, p1); i = rad & (z > topp - .012) & (z[under] < topp - .05); s[i] = s[under[i]]
    # lange flater (radiatorribber, lister) har få hjørner langt fra hverandre og trenger videre maske enn flasker og glass
    neste = np.arange(len(vi)) + 1; neste[st + lt - 1] = st; lang = np.repeat(np.maximum.reduceat(np.linalg.norm(co[vi] - co[vi[neste]], axis=1), st) > .08, lt); X, n = co[vi], nn.reshape(-1, 3)
    np.save(f'{ARB}/lysg_V_{k}.npy', np.where(lang[:, None], romglatt(X, n, s, s, .14, .02, (4, 2, 1) if natt else (1.5, .9)), romglatt(X, n, s, s, .025, .03, (1.5, .9))))

def eksport(ARB, UT):
    vis = [o for o in bpy.data.objects if o.name.startswith(('rom_', 'gardin'))]
    o = bpy.data.objects['rom_V']; me = o.data
    for c in list(me.color_attributes): me.color_attributes.remove(c)
    for k in ('dag', 'morkt'):
        f = f'{ARB}/lysg_V_{k}.npy'; s = np.load(f) * (4 if k == 'morkt' else 1) if os.path.exists(f) else np.full((len(me.loops), 3), .5); at = me.attributes.new('_LYS' + k.upper(), 'FLOAT_VECTOR', 'CORNER'); at.data.foreach_set('vector', np.sqrt(np.clip(s / LMAX, 0, 1)).astype(np.float32).ravel())
    # platekanten rundt vasken er bokser uten fas: plane normaler, ellers bøyer glattingen speilingen
    me = bpy.data.objects['rom_A'].data; k = me.materials.find('kjerne'); nn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3).copy()
    for f in me.polygons:
        if f.material_index == k and f.area > .0005: nn[f.loop_start:f.loop_start + f.loop_total] = f.normal
    me.normals_split_custom_set(nn)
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
