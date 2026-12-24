"""Slim a heavy rigged character .glb for the game: keeps the skeleton and skin weights, drops morph targets, inner-mouth and eye-shell
meshes and the animation track, thins strand hair, and shrinks the textures.
usage: char2glb.py in.glb out.glb [--hair N]   (keep one hair strand in N, default 6)"""
import sys, json, struct, io
import numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
HAIR = int(sys.argv[sys.argv.index('--hair') + 1]) if '--hair' in sys.argv else 6
f = open(src, 'rb'); magic, ver, total, jl, jt = struct.unpack('<4sIII4s', f.read(20)); G = json.loads(f.read(jl)); bl, bt = struct.unpack('<I4s', f.read(8)); BIN = f.read(bl)
A, BV = G['accessors'], G['bufferViews']
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}; DT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
def acc(i):
    a = A[i]; v = BV[a['bufferView']]; n = NC[a['type']]; dt = np.dtype(DT[a['componentType']]); off = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or dt.itemsize * n
    if st == dt.itemsize * n: return np.frombuffer(BIN, dt, a['count'] * n, off).reshape(a['count'], n).copy()
    raw = np.frombuffer(BIN, np.uint8, a['count'] * st, off).reshape(a['count'], st)[:, :dt.itemsize * n]; return np.ascontiguousarray(raw).view(dt).reshape(a['count'], n).copy()
def image(i): v = BV[G['images'][i]['bufferView']]; return Image.open(io.BytesIO(BIN[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))

DROP_MESH = ('EyeOcclusion', 'TearLine', 'Tongue', 'Teeth'); DROP_MAT = ('Cornea',)
out = bytearray(); views = []; accs = []
def view(data, target=None):
    while len(out) % 4: out.append(0)
    v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data)}
    if target: v['target'] = target
    views.append(v); out.extend(data); return len(views) - 1
def put(arr, typ, comp, target=34962, mm=False):
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    if comp in (5121, 5123) and typ == 'VEC4' and arr.dtype != np.uint8 and False: a['normalized'] = True
    accs.append(a); return len(accs) - 1

def thin(I, nv, keep):
    """keep one connected strand in `keep`"""
    parent = np.arange(nv)
    def find(x):
        while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for a, b, c in I:
        ra, rb, rc = find(a), find(b), find(c)
        if ra != rb: parent[max(ra, rb)] = min(ra, rb)
        ra = find(a)
        if ra != rc: parent[max(ra, rc)] = min(ra, rc)
    root = np.array([find(i) for i in range(nv)]); ids, inv = np.unique(root, return_inverse=True)
    ok = (np.arange(len(ids)) % keep == 0)[inv]; return I[ok[I[:, 0]]], len(ids)

tex_ix = {}; images = []; textures = []
def tex(ti, size, alpha):
    key = (ti, size, alpha)
    if key in tex_ix: return tex_ix[key]
    im = image(G['textures'][ti]['source']); w, h = im.size; k = min(1, size / max(w, h))
    if k < 1: im = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    b = io.BytesIO()
    if alpha: im.convert('RGBA').save(b, 'PNG', optimize=True); mime = 'image/png'
    else: im.convert('RGB').save(b, 'JPEG', quality=88); mime = 'image/jpeg'
    images.append({'bufferView': view(b.getvalue()), 'mimeType': mime}); textures.append({'source': len(images) - 1, 'sampler': 0}); tex_ix[key] = len(textures) - 1; return tex_ix[key]

mats = []; mat_ix = {}
def material(mi):
    if mi in mat_ix: return mat_ix[mi]
    m = G['materials'][mi]; n = m.get('name', ''); pb = m.get('pbrMetallicRoughness', {})
    hair = 'Hair' in n; lash = 'Eyelash' in n; head = 'Head' in n; skin = 'Skin' in n; eye = 'Eye' in n and not lash
    size = 2048 if head else 512 if (eye or lash or 'Nails' in n or 'HairCap' in n) else 1024
    o = {'name': n, 'pbrMetallicRoughness': {'baseColorFactor': pb.get('baseColorFactor', [1, 1, 1, 1]), 'metallicFactor': 0.0, 'roughnessFactor': 0.2 if eye else 0.55 if skin else 0.6 if hair else 0.8}, 'doubleSided': bool(hair or lash or n.startswith('pants'))}
    if 'baseColorTexture' in pb: o['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex(pb['baseColorTexture']['index'], size, hair or lash)}
    if 'normalTexture' in m and not (eye or lash): o['normalTexture'] = {'index': tex(m['normalTexture']['index'], 1024, False), 'scale': m['normalTexture'].get('scale', 1)}
    if hair: o['alphaMode'] = 'MASK'; o['alphaCutoff'] = 0.3
    elif lash: o['alphaMode'] = 'BLEND'
    mats.append(o); mat_ix[mi] = len(mats) - 1; return mat_ix[mi]

meshes = []; mesh_map = {}; tri_total = 0
for mi, m in enumerate(G['meshes']):
    if any(d in m.get('name', '') for d in DROP_MESH): continue
    prims = []
    for pr in m['primitives']:
        mn = G['materials'][pr['material']].get('name', '')
        if any(d in mn for d in DROP_MAT): continue
        at = pr['attributes']; P = acc(at['POSITION']).astype(np.float32); N = acc(at['NORMAL']).astype(np.float32); UV = acc(at['TEXCOORD_0']).astype(np.float32); J = acc(at['JOINTS_0']); W = acc(at['WEIGHTS_0']); I = acc(pr['indices']).reshape(-1, 3).astype(np.int64)
        if W.dtype != np.float32: W = W.astype(np.float32) / np.iinfo(W.dtype).max
        if mn == 'Hair' and HAIR > 1:
            I, strands = thin(I, len(P), HAIR); used = np.unique(I); remap = np.full(len(P), -1, np.int64); remap[used] = np.arange(len(used)); I = remap[I]; P, N, UV, J, W = P[used], N[used], UV[used], J[used], W[used]
            print('hair strands', strands, '-> kept', strands // HAIR)
        J = J.astype(np.uint16 if J.max() > 255 else np.uint8); idx = I.reshape(-1).astype(np.uint32 if len(P) > 65535 else np.uint16); tri_total += len(I)
        prims.append({'attributes': {'POSITION': put(P, 'VEC3', 5126, mm=True), 'NORMAL': put(N, 'VEC3', 5126), 'TEXCOORD_0': put(UV, 'VEC2', 5126), 'JOINTS_0': put(J, 'VEC4', 5123 if J.dtype == np.uint16 else 5121), 'WEIGHTS_0': put(W, 'VEC4', 5126)},
                      'indices': put(idx, 'SCALAR', 5125 if idx.dtype == np.uint32 else 5123, target=34963), 'material': material(pr['material'])})
        print(m.get('name'), mn, 'tris', len(I), 'verts', len(P))
    if prims: mesh_map[mi] = len(meshes); meshes.append({'name': m.get('name'), 'primitives': prims})
nodes = []
for n in G['nodes']:
    n = dict(n)
    if 'mesh' in n:
        if n['mesh'] in mesh_map: n['mesh'] = mesh_map[n['mesh']]
        else: n.pop('mesh'); n.pop('skin', None)
    nodes.append(n)
skins = []
for s in G['skins']:
    s = dict(s); s['inverseBindMatrices'] = put(acc(s['inverseBindMatrices']).astype(np.float32), 'MAT4', 5126, target=None); skins.append(s)
while len(out) % 4: out.append(0)
doc = {'asset': {'version': '2.0', 'generator': 'neon-tide char2glb'}, 'scene': 0, 'scenes': G['scenes'], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'skins': skins, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(out)}],
       'images': images, 'textures': textures, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]}
js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(dst, 'wb') as o:
    o.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(out))); o.write(struct.pack('<I4s', len(js), b'JSON')); o.write(js); o.write(struct.pack('<I4s', len(out), b'BIN\0')); o.write(out)
print('wrote', dst, 'triangles', tri_total, 'MB', round((len(js) + len(out)) / 1e6, 2), 'textures', len(images))
