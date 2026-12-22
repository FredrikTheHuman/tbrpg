"""Byggeklosser for rommet. Alle mål i meter i three-koordinater (x høyre, y opp, z mot betrakteren);
omregning til Blender (x, -z, y) skjer bare i V(). Hver del får UV i meter delt på materialets flisstørrelse."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

def V(x, y, z): return Vector((x, -z, y))

DELER = []          # (objekt, klasse) – klasse: 'A' lysmap, 'V' hjørnelys, 'G' glass, 'E' lysende, 'B' benkeplate
STR = {}            # flisstørrelse per materiale (m)

def _ferdig(bm, navn, mat, klasse, uv='boks', rot=False, flis=None):
    me = bpy.data.meshes.new(navn); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if uv == 'boks':
        lag = bm.loops.layers.uv.verify(); s = flis or STR.get(mat, 1.0); du, dv = random.random() * 3, random.random() * 3
        if mat in STR_FAST: du = dv = 0
        for f in bm.faces:
            n = f.normal; a = [abs(n.x), abs(n.y), abs(n.z)]; k = a.index(max(a))
            for l in f.loops:
                c = l.vert.co; u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[k]
                if rot: u, v = v, u
                l[lag].uv = (u / s + du, v / s + dv)
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(navn, me); bpy.context.collection.objects.link(ob); me.materials.append(bpy.data.materials[mat])
    DELER.append((ob, klasse)); return ob

STR_FAST = set()    # materialer der mønsteret skal ligge fast i verden (fliser, himling)

def boks(mat, x0, x1, y0, y1, z0, z1, fas=.002, seg=2, klasse='A', rot=False, uten='', M=None, navn='boks', flis=None):
    """uten: sider som fjernes fordi de aldri sees, f.eks. 'y- z-'."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V(x0 + (v.co.x + .5) * (x1 - x0), y0 + (v.co.z + .5) * (y1 - y0), z0 + (.5 - v.co.y) * (z1 - z0))
    f = min(fas, .49 * min(x1 - x0, y1 - y0, z1 - z0))
    if f > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=f, segments=seg, profile=.5, affect='EDGES')
    for u in uten.split():
        n = V(*[(1 if u[1] == '+' else -1) if a == u[0] else 0 for a in 'xyz']); bm.normal_update()
        bmesh.ops.delete(bm, geom=[g for g in bm.faces if g.normal.dot(n) > .999], context='FACES')
    if M is not None: bm.transform(M)
    return _ferdig(bm, navn, mat, klasse, rot=rot, flis=flis)

def flate(mat, p, klasse='A', uv=((0, 0), (1, 0), (1, 1), (0, 1)), navn='flate', nx=1, ny=1):
    """Firkant med gitte hjørner (three-koord.), UV fra tabell. nx/ny deler opp for hjørnelys."""
    bm = bmesh.new(); lag = bm.loops.layers.uv.verify(); p = [V(*q) for q in p]; U = [Vector(q) for q in uv]
    def bl(a, s, t): return (a[0] * (1 - s) + a[1] * s) * (1 - t) + (a[3] * (1 - s) + a[2] * s) * t
    vs = [[bm.verts.new(bl(p, i / nx, j / ny)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i])); f.smooth = True
            for l, (s, t) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[lag].uv = bl(U, s / nx, t / ny)
    me = bpy.data.meshes.new(navn); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(navn, me); bpy.context.collection.objects.link(ob)
    me.materials.append(bpy.data.materials[mat]); DELER.append((ob, klasse)); return ob

def drei(mat, prof, c=(0, 0, 0), seg=24, klasse='V', M=None, a0=0, a1=2 * math.pi, uv=None, navn='drei', skarp=35):
    """Roterer profil [(r, y)] om y-aksen. uv=(u0, v0, u1, v1) for etiketter."""
    bm = bmesh.new(); lag = bm.loops.layers.uv.verify(); hel = abs(a1 - a0 - 2 * math.pi) < 1e-6; n = seg if hel else seg + 1
    L = [0]
    for i in range(1, len(prof)): L.append(L[-1] + math.dist(prof[i], prof[i - 1]))
    R = []
    for r, y in prof:
        if r < 1e-6: R.append([bm.verts.new(V(c[0], c[1] + y, c[2]))] * n)
        else: R.append([bm.verts.new(V(c[0] + r * math.cos(a0 + (a1 - a0) * i / seg), c[1] + y, c[2] - r * math.sin(a0 + (a1 - a0) * i / seg))) for i in range(n)])
    s = STR.get(mat, 1.0); rm = max(r for r, _ in prof)
    for j in range(len(prof) - 1):
        for i in range(seg):
            q = [R[j][i], R[j][(i + 1) % n], R[j + 1][(i + 1) % n], R[j + 1][i]]; w = []
            for v in q:
                if v not in w: w.append(v)
            if len(w) < 3: continue
            f = bm.faces.new(w); f.smooth = True
            for l in f.loops:
                k = q.index(l.vert); ii, jj = i + (k in (1, 2)), j + (k in (2, 3))
                l[lag].uv = ((uv[0] + (uv[2] - uv[0]) * ii / seg, uv[1] + (uv[3] - uv[1]) * L[jj] / L[-1]) if uv else (ii / seg * 2 * math.pi * rm / s, L[jj] / s))
    if M is not None: bm.transform(M)
    bm.normal_update()
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(skarp): e.smooth = False
    me = bpy.data.meshes.new(navn); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(navn, me); bpy.context.collection.objects.link(ob)
    me.materials.append(bpy.data.materials[mat]); DELER.append((ob, klasse)); return ob

def sylinder(mat, c, r, h, seg=24, fas=.001, **k):
    f = min(fas, r * .5, h * .45); return drei(mat, [(0, 0), (r - f, 0), (r, f), (r, h - f), (r - f, h), (0, h)], c, seg, **k)

def bue(p, r=.03, n=6):
    """Runder hjørnene i en knekklinje."""
    p = [Vector(q) for q in p]; ut = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, v = (a - b), (c - b); d = min(r / math.tan(max(.05, u.angle(v) / 2)), u.length * .49, v.length * .49); s, e = b + u.normalized() * d, b + v.normalized() * d
        ut += [s * (1 - t) ** 2 + b * 2 * t * (1 - t) + e * t * t for t in [i / n for i in range(n + 1)]]
    return ut + [p[-1]]

def ror(mat, pkt, r, seg=12, klasse='V', lukk=True, navn='ror'):
    """Rør langs en bane av three-punkter. r kan være tall eller funksjon av lengdeandel."""
    P = [V(*q) for q in pkt]; bm = bmesh.new(); lag = bm.loops.layers.uv.verify(); n = len(P); R = []; N = None; s = STR.get(mat, 1.0)
    L = [0]
    for i in range(1, n): L.append(L[-1] + (P[i] - P[i - 1]).length)
    for i in range(n):
        T = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
        if N is None: N = T.orthogonal().normalized()
        N = (N - T * N.dot(T)).normalized(); B = T.cross(N); q = r(L[i] / L[-1]) if callable(r) else r
        R.append([bm.verts.new(P[i] + (N * math.cos(2 * math.pi * k / seg) + B * math.sin(2 * math.pi * k / seg)) * q) for k in range(seg)])
    for i in range(n - 1):
        for k in range(seg):
            f = bm.faces.new((R[i][k], R[i][(k + 1) % seg], R[i + 1][(k + 1) % seg], R[i + 1][k])); f.smooth = True
            for l, (a, b) in zip(f.loops, ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))): l[lag].uv = (a / seg * .1 / s, L[b] / s)
    if lukk:
        for ring in (R[0][::-1], R[-1]):
            f = bm.faces.new(ring); f.smooth = True
            for e in f.edges: e.smooth = False
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(navn); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(navn, me); bpy.context.collection.objects.link(ob)
    me.materials.append(bpy.data.materials[mat]); DELER.append((ob, klasse)); return ob

def rundt(M_x, M_y, M_z, rx=0, ry=0, rz=0):
    """Rotasjon om et punkt (three-akser, grader) som Blender-matrise."""
    c = V(M_x, M_y, M_z); R = Matrix.Rotation(math.radians(ry), 4, 'Z') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Rotation(math.radians(-rz), 4, 'Y')
    return Matrix.Translation(c) @ R @ Matrix.Translation(-c)
