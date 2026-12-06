# Converts a GLB into a compact TypeScript module the game can load without any file upload
# (Playground's 3D games only take code, pasted through its chat).
#
# The mesh is simplified to about --triangles faces, its textures are baked into vertex colours
# (so it suits the game's flat, toy-like shading). With --colors faces (the default) each simplified
# face takes the median texture colour under it, and vertices are split where neighbouring faces
# differ, so bands and trim stay crisp; --colors nearest is the older, softer method that copies the
# nearest original vertex's colour. Positions are quantized to 16 bits inside the
# bounding box, and the result is deflated and base64-encoded in short chunks, each prefixed with
# its own CRC-32 so a mistyped chunk is caught and named. packedModel.tsx decodes it.
#
# Binary layout before deflate (little-endian): "EWM1", uint32 vertex count, uint32 index count,
# 6 float32 bounds (min xyz, max xyz), uint16 xyz per vertex, uint8 rgb per vertex, then uint16 indices.
#
# Usage: uv run --with trimesh --with pyfqmr --with scipy --with pillow --with numpy --with rtree \
#   python dev/models-packed/glb-to-ts.py in.glb out.ts EXPORT_NAME [--triangles 800] [--chunk 1000]
#   [--colors faces|nearest] [--dump preview.glb]
import argparse, base64, struct, zlib
import numpy as np, pyfqmr, trimesh
from scipy.spatial import cKDTree

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('name')
ap.add_argument('--triangles', type=int, default=800)
ap.add_argument('--chunk', type=int, default=1000)
# hex (the default since 6 Dec 2026): Playground's prompt check flagged some base64 chunks as unsafe; hex only uses 0-9 and a-f.
ap.add_argument('--encoding', choices=['hex', 'base64'], default='hex')
ap.add_argument('--colors', choices=['faces', 'nearest'], default='faces')
ap.add_argument('--dump', help='also write the simplified, coloured mesh to this .glb for previewing')
a = ap.parse_args()

scene = trimesh.load(a.src)
meshes = scene.dump(concatenate=False) if isinstance(scene, trimesh.Scene) else [scene]
verts, faces, cols, off = [], [], [], 0
uvs, face_mesh, images = [], [], []
for mi, m in enumerate(meshes):
    try:
        c = m.visual.to_color().vertex_colors[:, :3]
    except Exception:
        c = np.full((len(m.vertices), 3), 200, np.uint8)
    verts.append(np.asarray(m.vertices)); faces.append(np.asarray(m.faces) + off); cols.append(np.asarray(c, np.uint8)); off += len(m.vertices)
    # Keep each mesh's UVs and base colour texture, so faces can be coloured from the texture itself.
    uv = getattr(m.visual, 'uv', None)
    img = None
    try:
        mat = m.visual.material
        img = getattr(mat, 'baseColorTexture', None) or getattr(mat, 'image', None)
    except Exception:
        pass
    uvs.append(np.asarray(uv, float) if uv is not None and img is not None else np.full((len(m.vertices), 2), np.nan))
    images.append(np.asarray(img.convert('RGB'), np.float32) if img is not None else None)
    face_mesh.append(np.full(len(m.faces), mi))
V = np.vstack(verts); F = np.vstack(faces); C = np.vstack(cols)
UV0 = np.vstack(uvs); FM0 = np.concatenate(face_mesh); V0, F0, C0 = V.copy(), F.copy(), C.copy()
src_tris = len(F)

# Weld vertices that share a position (texture seams split them), so the simplifier sees closed surfaces.
key = np.round(V / (np.ptp(V, 0).max() * 1e-5)).astype(np.int64)
_, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
inverse = inverse.reshape(-1)
V, C, F = V[first], C[first], inverse[F]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]

def sample_colour(points):
    """Colour of the original surface (its texture where it has one) at the closest point to each of `points`."""
    orig = trimesh.Trimesh(V0, F0, process=False)
    closest, _, tri = orig.nearest.on_surface(points)
    bary = trimesh.triangles.points_to_barycentric(orig.triangles[tri], closest)
    out = (bary[:, :, None] * C0[F0[tri]].astype(np.float32)).sum(1)
    uv = (bary[:, :, None] * UV0[F0[tri]]).sum(1)
    for mi, img in enumerate(images):
        sel = (FM0[tri] == mi) & np.isfinite(uv).all(1)
        if img is None or not sel.any():
            continue
        h, w = img.shape[:2]
        x = np.clip(((uv[sel, 0] % 1) * w).astype(int), 0, w - 1)
        y = np.clip(((1 - uv[sel, 1] % 1) * h).astype(int), 0, h - 1)
        out[sel] = img[y, x]
    return out


def face_colours(V2, F2, k=4, split=48.0):
    """Colours each simplified face with the median texture colour under it (the median keeps the main
    colour instead of blending bands and trim into mud). A vertex shared by faces of clearly different
    colours is split, so colour edges stay sharp under flat shading."""
    g = np.linspace(0, 1, k + 2)[1:-1]
    bary = np.array([(u, v, 1 - u - v) for u in g for v in g if u + v < 1])
    tri = V2[F2]
    pts = np.einsum('sk,fkd->fsd', bary, tri).reshape(-1, 3)
    cols = sample_colour(pts).reshape(len(F2), len(bary), 3)
    fc = np.median(cols, axis=1)
    area = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) / 2
    incident = [[] for _ in range(len(V2))]
    for fi, f in enumerate(F2):
        for corner, v in enumerate(f):
            incident[v].append((fi, corner))
    newV, newC, F3 = [], [], np.array(F2, copy=True)
    for v, inc in enumerate(incident):
        groups = []  # [leader colour, [(face, corner)]]
        for fi, corner in sorted(inc, key=lambda t: -area[t[0]]):
            for gr in groups:
                if np.linalg.norm(fc[fi] - gr[0]) < split:
                    gr[1].append((fi, corner)); break
            else:
                groups.append([fc[fi], [(fi, corner)]])
        for _, members in groups:
            w = np.array([area[fi] for fi, _ in members]) + 1e-12
            col = (fc[[fi for fi, _ in members]] * w[:, None]).sum(0) / w.sum()
            idx = len(newV); newV.append(V2[v]); newC.append(col)
            for fi, corner in members:
                F3[fi, corner] = idx
    return np.array(newV), F3, np.clip(np.round(np.array(newC)), 0, 255).astype(np.uint8)


# Simplify, then colour the result.
s = pyfqmr.Simplify()
s.setMesh(V, F)
s.simplify_mesh(target_count=a.triangles, aggressiveness=6, preserve_border=False, verbose=0)
V2, F2, _ = s.getMesh()
if a.colors == 'nearest':
    _, nearest = cKDTree(V).query(V2)
    C2 = C[nearest]
else:
    V2, F2, C2 = face_colours(V2, F2)
if a.dump:
    trimesh.Trimesh(V2, F2, vertex_colors=np.hstack([C2, np.full((len(C2), 1), 255)]).astype(np.uint8), process=False).export(a.dump)

lo = V2.min(0); hi = V2.max(0); span = np.maximum(hi - lo, 1e-9)
Q = np.round((V2 - lo) / span * 65535).astype('<u2')
assert len(V2) < 65536
raw = b'EWM1' + struct.pack('<II6f', len(V2), F2.size, *lo, *hi) + Q.tobytes() + C2.astype(np.uint8).tobytes() + F2.astype('<u2').tobytes()
packed = zlib.compress(raw, 9)
b64 = packed.hex() if a.encoding == 'hex' else base64.b64encode(packed).decode()
chunks = [b64[i:i + a.chunk] for i in range(0, len(b64), a.chunk)]
lines = ',\n'.join(f"    '{zlib.crc32(c.encode()) & 0xFFFFFFFF:08x}:{c}'" for c in chunks)
# Only the file name goes in the header (a full path would leak local folder names into the game).
src_name = a.src.replace('\\', '/').split('/')[-1]
ts = f"""/**
 * {a.name}: converted from {src_name} by dev/models-packed/glb-to-ts.py
 * ({len(F2)} triangles, simplified from {src_tris}; textures baked into vertex colours).
 * Each chunk is "crc32:{a.encoding}"; packedModel.tsx decodes and checks them.
 */

// Self-contained (no imports), so a model file can be added before the code that uses it.
export const {a.name} = {{
  triangles: {len(F2)},{chr(10) + "  encoding: 'hex'," if a.encoding == 'hex' else ''}
  chunks: [
{lines},
  ],
}};
"""
open(a.dst, 'w', newline='\n').write(ts)
print(f'{src_tris} -> {len(F2)} triangles, {len(V2)} vertices; raw {len(raw)} B, deflated {len(packed)} B, {a.encoding} {len(b64)} chars in {len(chunks)} chunks; file {len(ts)} chars')
