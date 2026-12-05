# Packs any binary file (a GLB) into a lossless 8-bit greyscale PNG, one byte per pixel, so it can be
# uploaded where only PNG images are accepted. The game's packedModel.tsx unpacks it.
# Layout of the pixel bytes: "GLBPNG01" (8 bytes), payload length (uint32 LE), CRC-32 of the payload
# (uint32 LE), the payload, then zero padding to fill the last row. Rows use PNG filter 0 and the file
# has no gamma or colour-profile chunks, so nothing should alter the values.
# Usage: python3 dev/models-packed/pack-png.py in.glb out.png [width=512]
import struct, sys, zlib

src, dst = sys.argv[1], sys.argv[2]
width = int(sys.argv[3]) if len(sys.argv) > 3 else 512
payload = open(src, 'rb').read()
data = b'GLBPNG01' + struct.pack('<II', len(payload), zlib.crc32(payload) & 0xFFFFFFFF) + payload
height = (len(data) + width - 1) // width
data += b'\0' * (width * height - len(data))
raw = b''.join(b'\0' + data[y * width:(y + 1) * width] for y in range(height))

def chunk(tag, body):
    return struct.pack('>I', len(body)) + tag + body + struct.pack('>I', zlib.crc32(tag + body) & 0xFFFFFFFF)

png = b'\x89PNG\r\n\x1a\n'
png += chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 0, 0, 0, 0))
png += chunk(b'IDAT', zlib.compress(raw, 9))
png += chunk(b'IEND', b'')
open(dst, 'wb').write(png)
print(f'{src}: {len(payload)} bytes -> {dst}: {len(png)} bytes, {width}x{height}, crc32 {zlib.crc32(payload) & 0xFFFFFFFF:08x}')
