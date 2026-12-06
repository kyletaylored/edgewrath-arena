# Rewrites a base64 code model (model*.ts from glb-to-ts.py) as hex, keeping the model data byte for byte.
# Usage: python3 dev/models-packed/to-hex.py modelPropCrate.ts [--chunk 1000]
import base64,re,sys,zlib
src=sys.argv[1]; size=int(sys.argv[sys.argv.index('--chunk')+1]) if '--chunk' in sys.argv else 1000
s=open(src).read()
chunks=re.findall(r"'([0-9a-f]{8}):([^']+)'",s)
assert "encoding: 'hex'" not in s and chunks
for c,b in chunks: assert int(c,16)==zlib.crc32(b.encode())&0xFFFFFFFF
hx=base64.b64decode(''.join(b for _,b in chunks)).hex()
lines=',\n'.join(f"    '{zlib.crc32(h.encode())&0xFFFFFFFF:08x}:{h}'" for h in (hx[i:i+size] for i in range(0,len(hx),size)))
start=s.index('  chunks: [\n')+len('  chunks: [\n'); end=s.index('\n  ],\n')
s=s[:start]+lines+s[end:]
s=s.replace('Each chunk is "crc32:base64"','Each chunk is "crc32:hex"').replace("  chunks: [\n","  encoding: 'hex',\n  chunks: [\n",1)
open(src,'w',newline='\n').write(s)
print(src,len(s),'chars',len(hx)//size+1,'chunks')
