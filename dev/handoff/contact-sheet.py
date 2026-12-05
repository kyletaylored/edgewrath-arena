# Tiles images into one contact sheet, for checking a sequence of frames at a glance.
# Usage: uv run --with pillow python dev/handoff/contact-sheet.py <dir> [glob=*.jpg] [cols=4] [out=<dir>/sheet.jpg]
import glob, os, sys
from PIL import Image

d = sys.argv[1]
pattern = sys.argv[2] if len(sys.argv) > 2 else '*.jpg'
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
out = sys.argv[4] if len(sys.argv) > 4 else os.path.join(d, 'sheet.jpg')
files = sorted(f for f in glob.glob(os.path.join(d, pattern)) if os.path.abspath(f) != os.path.abspath(out))
ims = [Image.open(f).convert('RGB') for f in files]
w = 480
h = int(w * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (w * cols, h * rows))
for i, im in enumerate(ims):
    sheet.paste(im.resize((w, h)), ((i % cols) * w, (i // cols) * h))
sheet.save(out, quality=82)
print(out)
