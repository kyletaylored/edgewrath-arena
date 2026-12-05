# Shrinks a GLB for packing into a PNG: re-encodes its texture maps as smaller JPEGs and drops tangents.
# Usage: uv run --with pillow python dev/models-packed/shrink-glb.py in.glb out.glb [colorSize=512] [otherSize=256]
import io, json, struct, sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
color_size = int(sys.argv[3]) if len(sys.argv) > 3 else 512
other_size = int(sys.argv[4]) if len(sys.argv) > 4 else 256

data = open(src, 'rb').read()
magic, version, total = struct.unpack_from('<III', data, 0)
assert magic == 0x46546C67, 'not a GLB'
off = 12
chunks = {}
while off < total:
    length, ctype = struct.unpack_from('<II', data, off)
    chunks[ctype] = data[off + 8: off + 8 + length]
    off += 8 + length
gltf = json.loads(chunks[0x4E4F534A])
binary = chunks.get(0x004E4942, b'')

def view_bytes(i):
    v = gltf['bufferViews'][i]
    o = v.get('byteOffset', 0)
    return binary[o: o + v['byteLength']]

# Which images are base colour maps (kept bigger) and which are normal / metal-roughness maps.
color_images = set()
for m in gltf.get('materials', []):
    t = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
    if t is not None:
        color_images.add(gltf['textures'][t['index']]['source'])

new_views = {}
for i, im in enumerate(gltf.get('images', [])):
    img = Image.open(io.BytesIO(view_bytes(im['bufferView']))).convert('RGB')
    size = color_size if i in color_images else other_size
    img.thumbnail((size, size), Image.LANCZOS)
    out = io.BytesIO()
    img.save(out, 'JPEG', quality=85 if i in color_images else 90, optimize=True)
    new_views[im['bufferView']] = out.getvalue()
    im['mimeType'] = 'image/jpeg'

# Drop tangents; three.js derives what it needs for normal maps without them.
dropped = set()
for mesh in gltf['meshes']:
    for p in mesh['primitives']:
        a = p['attributes'].pop('TANGENT', None)
        if a is not None:
            dropped.add(a)

# Rebuild the binary chunk with only the views still in use, 4-byte aligned.
used_views = set(new_views)
for i, acc in enumerate(gltf['accessors']):
    if i not in dropped and 'bufferView' in acc:
        used_views.add(acc['bufferView'])
remap = {}
out_bin = bytearray()
new_view_list = []
for i, v in enumerate(gltf['bufferViews']):
    if i not in used_views:
        continue
    b = new_views.get(i, view_bytes(i))
    while len(out_bin) % 4:
        out_bin.append(0)
    nv = {k: val for k, val in v.items() if k not in ('byteOffset', 'byteLength')}
    nv['byteOffset'] = len(out_bin)
    nv['byteLength'] = len(b)
    if i in new_views:
        nv.pop('byteStride', None)
    remap[i] = len(new_view_list)
    new_view_list.append(nv)
    out_bin += b
gltf['bufferViews'] = new_view_list
for i, acc in enumerate(gltf['accessors']):
    if 'bufferView' in acc:
        acc['bufferView'] = remap.get(acc['bufferView'], 0)
for im in gltf.get('images', []):
    im['bufferView'] = remap[im['bufferView']]
gltf['buffers'] = [{'byteLength': len(out_bin)}]

js = json.dumps(gltf, separators=(',', ':')).encode()
js += b' ' * ((4 - len(js) % 4) % 4)
while len(out_bin) % 4:
    out_bin.append(0)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out_bin))
glb += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out_bin), 0x004E4942) + bytes(out_bin)
open(dst, 'wb').write(glb)
print(f'{src}: {len(data)} bytes -> {dst}: {len(glb)} bytes')
