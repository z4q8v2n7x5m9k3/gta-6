"""Turn the GTR OBJ into two game-ready .glb files: a detailed one for the car you drive and a light one for traffic.
usage: obj2glb.py GTR.obj out_hero.glb out_traffic.glb"""
import sys, re, json, struct, math
import numpy as np

src, out_hero, out_lod = sys.argv[1:4]
V = []; N = []; groups = {}; cur_o = ''; cur_m = ''
with open(src, 'r', errors='replace') as f:
    for line in f:
        c = line[:2]
        if c == 'v ': a = line.split(); V.append((float(a[1]), float(a[2]), float(a[3])))
        elif c == 'vn': a = line.split(); N.append((float(a[1]), float(a[2]), float(a[3])))
        elif c == 'f ':
            a = line.split()[1:]; idx = []
            for s in a:
                p = s.split('/'); vi = int(p[0]); ni = int(p[2]) if len(p) > 2 and p[2] else 0
                idx.append((vi - 1 if vi > 0 else len(V) + vi, ni - 1 if ni > 0 else len(N) + ni))
            g = groups.setdefault((cur_o, cur_m), [])
            for k in range(1, len(idx) - 1): g.append((idx[0], idx[k], idx[k + 1]))
        elif c in ('o ', 'g '): cur_o = line[2:].strip()
        elif line.startswith('usemtl '): cur_m = line[7:].strip()
V = np.array(V, np.float64); N = np.array(N, np.float64)

#            name            base colour (linear)      metal rough  alpha  emissive
MATS = {
 'Material':     ('rim',           (0.03, 0.03, 0.035),  0.7, 0.22, 1, None),
 'Material.001': ('trim_gloss',    (0.016, 0.016, 0.016), 0.1, 0.28, 1, None),
 'Material.002': ('paint',         (1, 1, 1),            0.55, 0.26, 1, None),
 'Material.003': ('chrome',        (0.95, 0.95, 0.95),   1.0, 0.06, 1, None),
 'Material.004': ('trim_dark',     (0.02, 0.02, 0.02),   0.2, 0.42, 1, None),
 'Material.016': ('trim_dark',     (0.02, 0.02, 0.02),   0.2, 0.42, 1, None),
 'Material.005': ('underbody',     (0.16, 0.16, 0.17),   0.3, 0.7, 1, None),
 'Material.007': ('lens_clear',    (0.9, 0.95, 1.0),     0.0, 0.05, 0.22, None),
 'Material.011': ('lens_clear',    (0.9, 0.95, 1.0),     0.0, 0.05, 0.22, None),
 'Material.017': ('lens_clear',    (0.9, 0.95, 1.0),     0.0, 0.05, 0.22, None),
 'Material.008': ('lamp_head',     (1, 1, 1),            0.0, 0.3, 1, (1.0, 0.94, 0.82)),
 'Material.009': ('metal_bright',  (0.73, 0.73, 0.73),   1.0, 0.16, 1, None),
 'Material.010': ('interior',      (0.02, 0.02, 0.022),  0.0, 0.75, 1, None),
 'Material.012': ('lamp_tail',     (0.6, 0.01, 0.0),     0.0, 0.3, 1, (1.0, 0.03, 0.0)),
 'Material.013': ('lens_red',      (0.8, 0.01, 0.0),     0.0, 0.1, 0.7, None),
 'Material.014': ('lamp_tail_ring', (0.9, 0.004, 0.0),   0.3, 0.12, 1, (0.45, 0.0, 0.0)),
 'Material.028': ('lamp_tail_ring', (0.9, 0.004, 0.0),   0.3, 0.12, 1, (0.45, 0.0, 0.0)),
 'Material.018': ('lens_amber',    (0.8, 0.27, 0.0),     0.0, 0.1, 0.75, None),
 'Material.023': ('metal_dark',    (0.2, 0.2, 0.2),      1.0, 0.12, 1, None),
 'Material.024': ('caliper',       (0.40, 0.18, 0.05),   0.8, 0.18, 1, None),
 'Material.025': ('disc_hub',      (0.45, 0.45, 0.45),   0.6, 0.5, 1, None),
 'Material.026': ('disc',          (0.75, 0.75, 0.75),   1.0, 0.26, 1, None),
 'b':            ('glass',         (0.02, 0.03, 0.04),   0.2, 0.03, 0.55, None),
 'Tire.001':     ('tyre',          (0.015, 0.015, 0.016), 0.0, 0.86, 1, None),
}
WHEEL = re.compile(r'^([FR])_([LR])_(Tire|Rim|W_Nut|Disk|B_Caliper)')

def tyre(cx, cy, cz, R, W, r_in, seg):
    """a plain lathe tyre with three grooves. flat across the tread, smooth around the wheel"""
    h = W / 2; g = 0.014
    prof = [(-h * 0.9, r_in), (-h, r_in + 0.035), (-h, R - 0.07), (-h + 0.03, R - 0.018), (-h + 0.075, R)]
    for gx in (-0.42, 0.0, 0.42): prof += [(gx * h - 0.011, R), (gx * h - 0.011, R - g), (gx * h + 0.011, R - g), (gx * h + 0.011, R)]
    prof += [(h - 0.075, R), (h - 0.03, R - 0.018), (h, R - 0.07), (h, r_in + 0.035), (h * 0.9, r_in)]
    P = []; Nn = []; I = []
    for k in range(len(prof) - 1):
        (x0, r0), (x1, r1) = prof[k], prof[k + 1]; dx, dr = x1 - x0, r1 - r0; l = math.hypot(dx, dr) or 1; nx, nr = -dr / l, dx / l
        b = len(P)
        for s in range(seg + 1):
            a = s / seg * 2 * math.pi; ca, sa = math.cos(a), math.sin(a)
            for (x, r) in ((x0, r0), (x1, r1)): P.append((cx + x, cy + r * ca, cz + r * sa)); Nn.append((nx, nr * ca, nr * sa))
        for s in range(seg):
            i = b + s * 2; I += [(i, i + 2, i + 1), (i + 1, i + 2, i + 3)]
    return np.array(P), np.array(Nn), np.array(I, np.int64)

def build(tris):
    """(v,n) index pairs -> unique vertex arrays"""
    seen = {}; idx = []
    for t in tris:
        for k in t:
            i = seen.get(k)
            if i is None: i = seen[k] = len(seen)
            idx.append(i)
    keys = list(seen.keys()); vi = np.array([k[0] for k in keys]); ni = np.array([k[1] for k in keys])
    return V[vi], N[ni], np.array(idx, np.int64).reshape(-1, 3)

def cluster(P, Nn, I, cell):
    q = np.floor(P / cell).astype(np.int64); _, inv, cnt = np.unique(q, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1)
    P2 = np.zeros((len(cnt), 3)); N2 = np.zeros((len(cnt), 3)); np.add.at(P2, inv, P); np.add.at(N2, inv, Nn); P2 /= cnt[:, None]
    l = np.linalg.norm(N2, axis=1); l[l == 0] = 1; N2 /= l[:, None]
    I2 = inv[I]; ok = (I2[:, 0] != I2[:, 1]) & (I2[:, 1] != I2[:, 2]) & (I2[:, 0] != I2[:, 2]); I2 = I2[ok]
    _, first = np.unique(np.sort(I2, axis=1), axis=0, return_index=True); I2 = I2[np.sort(first)]
    used, inv2 = np.unique(I2, return_inverse=True); return P2[used], N2[used], inv2.reshape(-1, 3)

def make(path, lod):
    nodes = {'body': {}, 'wheel_fl': {}, 'wheel_fr': {}, 'wheel_rl': {}, 'wheel_rr': {}}
    def put(node, mat, P, Nn, I):
        if len(I) == 0: return
        e = nodes[node].setdefault(mat, [[], [], [], 0]); e[0].append(P); e[1].append(Nn); e[2].append(I + e[3]); e[3] += len(P)
    rims = {}
    for (o, m), tris in groups.items():
        if 'Logo' in o: continue                                              # badges are left out
        w = WHEEL.match(o); node = 'body'
        if w:
            kind = w.group(3); node = 'wheel_' + w.group(1).lower() + w.group(2).lower()
            if kind == 'Rim' and m in ('Material.021', 'Material.022'): continue   # centre-cap badge
            if kind == 'B_Caliper': node = 'body'
            if lod and kind in ('W_Nut', 'B_Caliper', 'Disk'): continue
        if o.startswith('F_Net') and (lod or m == 'Material.004'): continue      # the honeycomb grille is 42,000 triangles; a dark panel stands in for it
        P, Nn, I = build(tris)
        if w and w.group(3) == 'Tire':
            mn, mx = P.min(0), P.max(0); c = (mn + mx) / 2; rims[node] = (c, (mx[1] - mn[1]) / 2, mx[0] - mn[0]); continue
        if not lod and w and w.group(3) in ('W_Nut', 'B_Caliper'): P, Nn, I = cluster(P, Nn, I, 0.009)
        if lod and m not in ('Material.002', 'b'): P, Nn, I = cluster(P, Nn, I, 0.05 if w or m == 'Material.010' else 0.026)
        put(node, MATS[m][0], P, Nn, I)
    for node, (c, R, W) in rims.items():
        P, Nn, I = tyre(c[0], c[1], c[2], R, W, 0.375, 16 if lod else 44); put(node, 'tyre', P, Nn, I)
    if True:                                                                   # a dark panel where the mesh grille was
        for (x0, x1, y0, y1, z) in ((-0.5, 0.5, 0.31, 0.9, 3.15),) + (((-1.05, 1.05, 0.40, 0.74, 3.05),) if lod else ()):
            P = np.array([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]); put('body', 'trim_dark', P, np.tile((0.0, 0.0, 1.0), (4, 1)), np.array([(0, 1, 2), (0, 2, 3)]))
    bin_ = bytearray(); views = []; accs = []; mats = []; mat_ix = {}; meshes = []; gl_nodes = []
    def view(arr, target):
        while len(bin_) % 4: bin_.append(0)
        views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': arr.nbytes, 'target': target}); bin_.extend(arr.tobytes()); return len(views) - 1
    def mat(name):
        if name in mat_ix: return mat_ix[name]
        d = next(v for v in MATS.values() if v[0] == name)
        m = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [d[1][0], d[1][1], d[1][2], d[4]], 'metallicFactor': d[2], 'roughnessFactor': d[3]}}
        if d[4] < 1: m['alphaMode'] = 'BLEND'; m['doubleSided'] = True
        if d[5]: m['emissiveFactor'] = list(d[5])
        mats.append(m); mat_ix[name] = len(mats) - 1; return mat_ix[name]
    total = 0
    for node, prims in nodes.items():
        pl = []
        for name, (Ps, Ns, Is, _) in prims.items():
            P = np.concatenate(Ps).astype(np.float32); Nn = np.concatenate(Ns).astype(np.float32); I = np.concatenate(Is)
            l = np.linalg.norm(Nn, axis=1); l[l == 0] = 1; Nn = (Nn / l[:, None]).astype(np.float32)
            I = I.astype(np.uint16 if len(P) < 65535 else np.uint32).reshape(-1); total += len(I) // 3
            accs.append({'bufferView': view(P, 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()})
            accs.append({'bufferView': view(Nn, 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3'})
            accs.append({'bufferView': view(I, 34963), 'componentType': 5123 if I.dtype == np.uint16 else 5125, 'count': len(I), 'type': 'SCALAR'})
            pl.append({'attributes': {'POSITION': len(accs) - 3, 'NORMAL': len(accs) - 2}, 'indices': len(accs) - 1, 'material': mat(name)})
        meshes.append({'name': node, 'primitives': pl}); gl_nodes.append({'name': node, 'mesh': len(meshes) - 1})
    gl_nodes.append({'name': 'car', 'children': list(range(len(gl_nodes)))})
    while len(bin_) % 4: bin_.append(0)
    doc = {'asset': {'version': '2.0', 'generator': 'neon-tide obj2glb'}, 'scene': 0, 'scenes': [{'nodes': [len(gl_nodes) - 1]}], 'nodes': gl_nodes, 'meshes': meshes, 'materials': mats, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(bin_))); f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js); f.write(struct.pack('<I4s', len(bin_), b'BIN\0')); f.write(bin_)
    print(path.split('/')[-1], 'triangles', total, 'size MB', round((len(js) + len(bin_)) / 1e6, 2))
    for node, prims in nodes.items(): print('   ', node, {k: sum(len(i) for i in v[2]) for k, v in prims.items()})
make(out_hero, False); make(out_lod, True)
