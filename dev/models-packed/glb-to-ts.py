# Converts a GLB into a compact TypeScript module the game can load without any file upload
# (Playground's 3D games only take code, pasted through its chat).
#
# The mesh is simplified to about --triangles faces, its textures are baked into vertex colours
# (so it suits the game's flat, toy-like shading), positions are quantized to 16 bits inside the
# bounding box, and the result is deflated and base64-encoded in short chunks, each prefixed with
# its own CRC-32 so a mistyped chunk is caught and named. packedModel.tsx decodes it.
#
# Binary layout before deflate (little-endian): "EWM1", uint32 vertex count, uint32 index count,
# 6 float32 bounds (min xyz, max xyz), uint16 xyz per vertex, uint8 rgb per vertex, then uint16 indices.
#
# Usage: uv run --with trimesh --with pyfqmr --with scipy --with pillow --with numpy \
#   python dev/models-packed/glb-to-ts.py in.glb out.ts EXPORT_NAME [--triangles 800] [--chunk 1000]
import argparse, base64, struct, zlib
import numpy as np, pyfqmr, trimesh
from scipy.spatial import cKDTree

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('name')
ap.add_argument('--triangles', type=int, default=800)
ap.add_argument('--chunk', type=int, default=1000)
a = ap.parse_args()

scene = trimesh.load(a.src)
meshes = scene.dump(concatenate=False) if isinstance(scene, trimesh.Scene) else [scene]
verts, faces, cols, off = [], [], [], 0
for m in meshes:
    try:
        c = m.visual.to_color().vertex_colors[:, :3]
    except Exception:
        c = np.full((len(m.vertices), 3), 200, np.uint8)
    verts.append(np.asarray(m.vertices)); faces.append(np.asarray(m.faces) + off); cols.append(np.asarray(c, np.uint8)); off += len(m.vertices)
V = np.vstack(verts); F = np.vstack(faces); C = np.vstack(cols)
src_tris = len(F)

# Weld vertices that share a position (texture seams split them), so the simplifier sees closed surfaces.
key = np.round(V / (np.ptp(V, 0).max() * 1e-5)).astype(np.int64)
_, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
inverse = inverse.reshape(-1)
V, C, F = V[first], C[first], inverse[F]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]

# Simplify, then give each new vertex the colour of the nearest original vertex.
s = pyfqmr.Simplify()
s.setMesh(V, F)
s.simplify_mesh(target_count=a.triangles, aggressiveness=6, preserve_border=False, verbose=0)
V2, F2, _ = s.getMesh()
_, nearest = cKDTree(V).query(V2)
C2 = C[nearest]

lo = V2.min(0); hi = V2.max(0); span = np.maximum(hi - lo, 1e-9)
Q = np.round((V2 - lo) / span * 65535).astype('<u2')
assert len(V2) < 65536
raw = b'EWM1' + struct.pack('<II6f', len(V2), F2.size, *lo, *hi) + Q.tobytes() + C2.astype(np.uint8).tobytes() + F2.astype('<u2').tobytes()
packed = zlib.compress(raw, 9)
b64 = base64.b64encode(packed).decode()
chunks = [b64[i:i + a.chunk] for i in range(0, len(b64), a.chunk)]
lines = ',\n'.join(f"    '{zlib.crc32(c.encode()) & 0xFFFFFFFF:08x}:{c}'" for c in chunks)
# Only the file name goes in the header (a full path would leak local folder names into the game).
src_name = a.src.replace('\\', '/').split('/')[-1]
ts = f"""/**
 * {a.name}: converted from {src_name} by dev/models-packed/glb-to-ts.py
 * ({len(F2)} triangles, simplified from {src_tris}; textures baked into vertex colours).
 * Each chunk is "crc32:base64"; packedModel.tsx decodes and checks them.
 */

// Self-contained (no imports), so a model file can be added before the code that uses it.
export const {a.name} = {{
  triangles: {len(F2)},
  chunks: [
{lines},
  ],
}};
"""
open(a.dst, 'w', newline='\n').write(ts)
print(f'{src_tris} -> {len(F2)} triangles, {len(V2)} vertices; raw {len(raw)} B, deflated {len(packed)} B, base64 {len(b64)} chars in {len(chunks)} chunks; file {len(ts)} chars')
