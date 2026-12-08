"""
share-icon — package an icon animation for handoff: one .zip holding the MP4 and
a full-resolution sprite sheet whose cells are cropped to the icon.

    python scripts/share-icon.py ScissorsSnip-Square [--crop x0,y0,x1,y1]

Renders the composition as a PNG sequence (Studio resolution, transparent) and an
H.264 MP4, crops every frame to one shared box, packs them into a grid, and writes
out/<Name>.zip  →  <Name>/<Name>.mp4 + <Name>/<Name>.png. Sheet layout (frame size,
grid) is printed for whoever plays it back.

Crop: by default the union of all frames' non-empty pixels. Animations that enter
from off-frame or throw particles past the edge make that union near-full, so pass
--crop with the icon's own box in frame pixels (measure a few frames' bounds).
Needs Pillow.
"""
import math, os, shutil, subprocess, sys, zipfile
from PIL import Image

comp = sys.argv[1]
crop = sys.argv[sys.argv.index('--crop') + 1] if '--crop' in sys.argv else None
name = comp.rsplit('-', 1)[0]
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
frames_dir, work = f'out/frames/{name}', f'out/share/{name}'
os.makedirs(work, exist_ok=True)

# node + the CLI path, not npx: on Windows npx goes via cmd and mangles arguments.
cli = [shutil.which('node'), 'node_modules/@remotion/cli/remotion-cli.js']
subprocess.run(cli + ['render', 'src/index.jsx', comp, frames_dir, '--sequence', '--image-format=png', '--log=error'], check=True)
subprocess.run(cli + ['render', 'src/index.jsx', comp, f'{work}/{name}.mp4', '--codec=h264', '--log=error'], check=True)

frames = [Image.open(os.path.join(frames_dir, f)).convert('RGBA') for f in sorted(os.listdir(frames_dir)) if f.endswith('.png')]
if crop:
    box = tuple(int(v) for v in crop.split(','))
else:
    boxes = [b for b in (im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox() for im in frames) if b]
    W, H = frames[0].size
    box = (max(0, min(b[0] for b in boxes) - 8), max(0, min(b[1] for b in boxes) - 8),
           min(W, max(b[2] for b in boxes) + 8), min(H, max(b[3] for b in boxes) + 8))
fw, fh = box[2] - box[0], box[3] - box[1]
cols = max(1, min(len(frames), 16000 // fw, round(math.sqrt(len(frames) * fh / fw))))  # ~square sheet, ≤16k px wide
rows = math.ceil(len(frames) / cols)
sheet = Image.new('RGBA', (cols * fw, rows * fh), (0, 0, 0, 0))
for i, im in enumerate(frames):
    sheet.paste(im.crop(box), ((i % cols) * fw, (i // cols) * fh))
sheet.save(f'{work}/{name}.png', optimize=True)
shutil.rmtree(frames_dir)

with zipfile.ZipFile(f'out/{name}.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for ext in ('mp4', 'png'):
        z.write(f'{work}/{name}.{ext}', f'{name}/{name}.{ext}')
print(f'out/{name}.zip  frames={len(frames)} frame={fw}x{fh} grid={cols}x{rows} sheet={sheet.size[0]}x{sheet.size[1]} crop={box}')
