"""Turn a downloaded .gltf car (scene.gltf + scene.bin + textures) into two game-ready .glb files:
a detailed one for the car you drive and a light one for traffic. Wheels are split off so they can spin and steer,
the body colour becomes a material called "paint" so the game can recolour it, and lamps are named so they can switch on.
usage: gltf2glb.py scene.gltf out_hero.glb out_traffic.glb [--wheels REGEX] [--paint r,g,b] [--info]"""
import sys, re, json, struct, os
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith('--')]; opts = sys.argv[1:]
def opt(name, default=None):
    return opts[opts.index(name) + 1] if name in opts else default
src, out_hero, out_lod = args[:3]; base = os.path.dirname(src)
G = json.load(open(src)); BIN = [open(os.path.join(base, b['uri']), 'rb').read() for b in G['buffers']]
WHEEL = re.compile(opt('--wheels', r'wheel|tyre|tire|rim|jante'), re.I)
PAINT = [float(x) for x in opt('--paint', '').split(',')] if opt('--paint') else None
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0); stride = v.get('byteStride', 0) or dt.itemsize * n; buf = BIN[v['buffer']]
    if stride == dt.itemsize * n: return np.frombuffer(buf, dt, a['count'] * n, off).reshape(a['count'], n).astype(np.float64 if dt == np.float32 else np.int64)
    out = np.zeros((a['count'], n)); 
    for k in range(a['count']): out[k] = np.frombuffer(buf, dt, n, off + k * stride)
    return out
def local(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    m = np.eye(4); t = n.get('translation'); r = n.get('rotation'); s = n.get('scale')
    if s: m = m @ np.diag([s[0], s[1], s[2], 1])
    if r:
        x, y, z, w = r; R = np.eye(4); R[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; m = R @ m
    if t: T = np.eye(4); T[:3, 3] = t; m = T @ m
    return m
prims = []          # (path of names, material index, P, N, UV or None, I)
def walk(i, M, path):
    n = G['nodes'][i]; M = M @ local(n); path = path + [n.get('name', '')]
    if 'mesh' in n:
        for pr in G['meshes'][n['mesh']]['primitives']:
            if pr.get('mode', 4) != 4 or 'POSITION' not in pr['attributes']: continue
            P = acc(pr['attributes']['POSITION']); P = P @ M[:3, :3].T + M[:3, 3]
            I = acc(pr['indices']).reshape(-1, 3) if 'indices' in pr else np.arange(len(P)).reshape(-1, 3)
            if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
            if 'NORMAL' in pr['attributes']: Nn = acc(pr['attributes']['NORMAL']) @ np.linalg.inv(M[:3, :3])
            else:
                Nn = np.zeros_like(P); fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
                for k in range(3): np.add.at(Nn, I[:, k], fn)
            UV = acc(pr['attributes']['TEXCOORD_0'])[:, :2] if 'TEXCOORD_0' in pr['attributes'] else None
            prims.append(('/'.join(path), pr.get('material', -1), P, Nn, UV, I))
    for c in n.get('children', []): walk(c, M, path)
for r in G['scenes'][G.get('scene', 0)]['nodes']: walk(r, np.eye(4), [])

def texcolor(mi):
    try:
        from PIL import Image
        t = G['materials'][mi]['pbrMetallicRoughness']['baseColorTexture']['index']; uri = G['images'][G['textures'][t]['source']]['uri']
        im = np.asarray(Image.open(os.path.join(base, uri)).convert('RGB').resize((32, 32)), float) / 255; return (im.reshape(-1, 3).mean(0) ** 2.2).tolist()
    except Exception: return [0.3, 0.3, 0.3]
def describe(mi):
    """one output material per distinct look"""
    if mi < 0: return ('plain', (0.5, 0.5, 0.5, 1), 0, 0.6, None, None)
    m = G['materials'][mi]; pb = m.get('pbrMetallicRoughness', {}); b = pb.get('baseColorFactor', [1, 1, 1, 1]); tex = pb.get('baseColorTexture', {}).get('index')
    met = pb.get('metallicFactor', 1); ro = pb.get('roughnessFactor', 1); em = m.get('emissiveFactor'); em = tuple(em) if em and max(em) > 0 else None
    if b[3] <= 0.01: return None                                                    # fully transparent helpers
    if PAINT and tex is None and not em and max(abs(b[k] - PAINT[k]) for k in range(3)) < 0.12: return ('paint', (1, 1, 1, 1), 0.55, 0.26, None, None)
    if em: return ('lamp_tail' if em[0] > em[2] * 2 else 'lamp_head', (b[0], b[1], b[2], 1), 0, 0.4, em, None)
    if 'KHR_materials_transmission' in m.get('extensions', {}) or (m.get('alphaMode') == 'BLEND' and b[3] < 0.9): return ('glass', (0.03, 0.04, 0.05, 0.5), 0.2, 0.04, None, None)
    if ro <= 0.15 and tex is not None: return ('carbon', (1, 1, 1, 1), 0.3, 0.3, None, tex)                # lacquered carbon weave
    if ro <= 0.15 and met < 0.5 and max(b[:3]) < 0.12: return ('gloss', (0.012, 0.012, 0.014, 1), 0.0, 0.28, None, None)   # piano-black bodywork
    return ('m', (round(b[0], 2), round(b[1], 2), round(b[2], 2), 1), round(met, 1), max(0.08, round(ro, 1)), None, tex)

def cluster(P, Nn, I, cell):
    q = np.floor(P / cell).astype(np.int64); _, inv, cnt = np.unique(q, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1)
    P2 = np.zeros((len(cnt), 3)); N2 = np.zeros((len(cnt), 3)); np.add.at(P2, inv, P); np.add.at(N2, inv, Nn); P2 /= cnt[:, None]
    I2 = inv[I]; ok = (I2[:, 0] != I2[:, 1]) & (I2[:, 1] != I2[:, 2]) & (I2[:, 0] != I2[:, 2]); I2 = I2[ok]
    if len(I2) == 0: return P2[:0], N2[:0], I2
    _, first = np.unique(np.sort(I2, axis=1), axis=0, return_index=True); I2 = I2[np.sort(first)]
    used, inv2 = np.unique(I2, return_inverse=True); return P2[used], N2[used], inv2.reshape(-1, 3)

allP = np.concatenate([p[2] for p in prims if describe(p[1])]); mn, mx = allP.min(0), allP.max(0); ctr = (mn + mx) / 2; size = mx - mn
long_ax = 0 if size[0] > size[2] else 2; side_ax = 2 - long_ax
if '--info' in opts:
    print('size', size.round(3), 'long axis', 'xz'[long_ax // 2 * 1] if False else long_ax)
    seen = {}
    for path, mi, P, Nn, UV, I in prims:
        k = path.split('/')[-1]; e = seen.setdefault(k, [0, P.min(0), P.max(0)]); e[0] += len(I); e[1] = np.minimum(e[1], P.min(0)); e[2] = np.maximum(e[2], P.max(0))
    for k, e in seen.items(): print('  %-46s %6d  %s  %s  %s' % (k[:46], e[0], (e[1] - ctr).round(2), (e[2] - ctr).round(2), 'WHEEL' if WHEEL.search(k) else ''))
    sys.exit()

# wheels: the parts the --wheels pattern names are the seeds; anything else that sits on the same axle centre (rim, disc, nut) joins them
corner = lambda P: ('a' if ((P.min(0) + P.max(0)) / 2 - ctr)[long_ax] > 0 else 'b') + ('l' if ((P.min(0) + P.max(0)) / 2 - ctr)[side_ax] > 0 else 'r')
seed = {}
for pth, mi, P, Nn, UV, I in prims:
    if WHEEL.search(pth.split('/')[-1]) and describe(mi):
        e = seed.setdefault(corner(P), [P.min(0), P.max(0)]); e[0] = np.minimum(e[0], P.min(0)); e[1] = np.maximum(e[1], P.max(0))
axle = {k: ((e[0] + e[1]) / 2, max(e[1][1] - e[0][1], e[1][long_ax] - e[0][long_ax]) / 2) for k, e in seed.items()}
def wheel_of(name, P):
    k = corner(P)
    if k not in axle: return None
    if WHEEL.search(name): return k
    c, R = axle[k]; lo, hi = P.min(0), P.max(0); m = (lo + hi) / 2
    ok = abs(m[1] - c[1]) < 0.07 * R and abs(m[long_ax] - c[long_ax]) < 0.07 * R and (hi[1] - lo[1]) / 2 < 1.05 * R and (hi[long_ax] - lo[long_ax]) / 2 < 1.05 * R and abs(m[side_ax] - c[side_ax]) < 0.8 * R
    return k if ok else None

def make(path, lod):
    nodes = {}; mats = []; mat_ix = {}
    def mat(d):
        key = d if d[5] is None or not lod else d[:5] + (None,)
        if key in mat_ix: return mat_ix[key]
        name, b, met, ro, em, tex = key
        m = {'name': name if name != 'm' else 'm%d' % len(mats), 'pbrMetallicRoughness': {'baseColorFactor': list(b), 'metallicFactor': met, 'roughnessFactor': ro}}
        if b[3] < 1: m['alphaMode'] = 'BLEND'; m['doubleSided'] = True
        if em: m['emissiveFactor'] = [min(1, x) for x in em]
        if name in ('paint', 'gloss', 'carbon'): m['extensions'] = {'KHR_materials_clearcoat': {'clearcoatFactor': 1, 'clearcoatRoughnessFactor': 0.04}}
        if tex is not None: m['_tex'] = tex
        mats.append(m); mat_ix[key] = len(mats) - 1; return mat_ix[key]
    for pth, mi, P, Nn, UV, I in prims:
        d = describe(mi)
        if d is None or len(I) == 0: continue
        name = pth.split('/')[-1]; node = 'body'
        wk = wheel_of(name, P)
        if wk: node = 'wheel_' + wk
        if lod:
            if d[5] is not None: d = d[:1] + (tuple(texcolor(mi)) + (1,),) + d[2:5] + (None,); UV = None
            u = size[long_ax] / 4.6; P, Nn, I = cluster(P, Nn, I, u * (0.022 if d[0] == 'paint' else 0.06 if node != 'body' else 0.045))
            if len(I) == 0: continue
        if d[5] is None: UV = None
        e = nodes.setdefault(node, {}).setdefault(mat(d), [[], [], [], [], 0]); e[0].append(P); e[1].append(Nn); e[2].append(UV); e[3].append(I + e[4]); e[4] += len(P)
    bin_ = bytearray(); views = []; accs = []; meshes = []; gl_nodes = []; images = []; textures = []; total = 0
    def view(data, target=None):
        while len(bin_) % 4: bin_.append(0)
        v = {'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(data)}
        if target: v['target'] = target
        views.append(v); bin_.extend(data); return len(views) - 1
    for node, pm in nodes.items():
        pl = []
        for mi, (Ps, Ns, UVs, Is, _) in pm.items():
            P = np.concatenate(Ps).astype(np.float32); Nn = np.concatenate(Ns); l = np.linalg.norm(Nn, axis=1); l[l == 0] = 1; Nn = (Nn / l[:, None]).astype(np.float32)
            I = np.concatenate(Is); I = I.astype(np.uint16 if len(P) < 65535 else np.uint32).reshape(-1); total += len(I) // 3; at = {}
            accs.append({'bufferView': view(P.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()}); at['POSITION'] = len(accs) - 1
            accs.append({'bufferView': view(Nn.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3'}); at['NORMAL'] = len(accs) - 1
            if UVs[0] is not None: accs.append({'bufferView': view(np.concatenate(UVs).astype(np.float32).tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC2'}); at['TEXCOORD_0'] = len(accs) - 1
            accs.append({'bufferView': view(I.tobytes(), 34963), 'componentType': 5123 if I.dtype == np.uint16 else 5125, 'count': len(I), 'type': 'SCALAR'})
            pl.append({'attributes': at, 'indices': len(accs) - 1, 'material': mi})
        meshes.append({'name': node, 'primitives': pl}); gl_nodes.append({'name': node, 'mesh': len(meshes) - 1})
    gl_nodes.append({'name': 'car', 'children': list(range(len(gl_nodes)))}); tex_ix = {}
    for m in mats:
        t = m.pop('_tex', None)
        if t is None: continue
        if t not in tex_ix:
            uri = G['images'][G['textures'][t]['source']]['uri']; data = open(os.path.join(base, uri), 'rb').read()
            images.append({'bufferView': view(data), 'mimeType': 'image/png' if uri.lower().endswith('png') else 'image/jpeg'}); textures.append({'source': len(images) - 1, 'sampler': 0}); tex_ix[t] = len(textures) - 1
        m['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex_ix[t]}
    while len(bin_) % 4: bin_.append(0)
    doc = {'asset': {'version': '2.0', 'generator': 'neon-tide gltf2glb'}, 'scene': 0, 'scenes': [{'nodes': [len(gl_nodes) - 1]}], 'nodes': gl_nodes, 'meshes': meshes, 'materials': mats, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
    if images: doc['images'] = images; doc['textures'] = textures; doc['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    if any('extensions' in m for m in mats): doc['extensionsUsed'] = ['KHR_materials_clearcoat']
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(bin_))); f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js); f.write(struct.pack('<I4s', len(bin_), b'BIN\0')); f.write(bin_)
    print(os.path.basename(path), 'triangles', total, 'materials', len(mats), 'MB', round((len(js) + len(bin_)) / 1e6, 2), 'nodes', {k: sum(sum(len(i) for i in v[3]) for v in pm.values()) for k, pm in nodes.items()})
make(out_hero, False); make(out_lod, True)
