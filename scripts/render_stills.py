"""Renders the still frames (static-tier posters, Open Graph image, icon) from the same dot shapes the live site uses.
Usage: node scripts/dot-points.ts /tmp/dots.json && python3 scripts/render_stills.py /tmp/dots.json public/media [sheet.png]
No stock or camera footage: every pixel is computed here."""
import json, math, sys, io
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

src, out = sys.argv[1], sys.argv[2]
sheet = sys.argv[3] if len(sys.argv) > 3 else None
D = json.load(open(src))
MARK = np.array(D['mark'], dtype=np.float32).reshape(-1, 4)
BG = np.array([16, 17, 20]) / 255; DEEP = np.array([11, 37, 69]) / 255
MINT = np.array([167, 243, 160]) / 255; WHITE = np.array([245, 245, 245]) / 255

def rot(p, yaw, pitch):
    cy, sy = math.cos(yaw), math.sin(yaw); cx, sx = math.cos(pitch), math.sin(pitch)
    x = cy * p[:, 0] + sy * p[:, 2]; z = -sy * p[:, 0] + cy * p[:, 2]; y = p[:, 1]
    return np.stack([x, cx * y - sx * z, sx * y + cx * z], 1)

def project(p, W, H):
    t = math.tan(math.radians(17.5)); a = W / H; zc = 10 - p[:, 2]
    return (p[:, 0] / (zc * t * a) * 0.5 + 0.5) * W, (0.5 - p[:, 1] / (zc * t) * 0.5) * H

def backdrop(W, H, gx, gy):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / W; v = 1 - yy / H; a = W / H
    g = np.clip(1 - np.sqrt(((u - gx) * a) ** 2 + (v - gy) ** 2) / 0.85, 0, 1); g = g * g * (3 - 2 * g)
    return BG[None, None] + DEEP[None, None] * (g * .55)[..., None] + MINT[None, None] * (g ** 3 * .035)[..., None]

def blur(a, r):
    ch = [np.asarray(Image.fromarray(np.clip(a[..., c] * 255 / 3, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255 * 3 for c in range(3)]
    return np.stack(ch, -1)

def render(W, H, pts, cols, place, yaw=-0.35, pitch=0.08, gain=1.0, glow=(0.72, 0.48)):
    x, y, z, s = place
    p = rot(pts, yaw, pitch) * s + np.array([x, y, z])
    sx, sy = project(p, W, H)
    img = backdrop(W, H, *glow)
    acc = np.zeros((H, W, 3), np.float32)
    ix, iy = sx.astype(int), sy.astype(int); ok = (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H)
    rng = np.random.default_rng(5); inten = (0.45 + 0.55 * rng.random(len(p))) * 0.33 * gain * (W / 1920) ** -0.2
    for c in range(3): np.add.at(acc[..., c], (iy[ok], ix[ok]), cols[ok, c] * inten[ok])
    dots = blur(acc, max(0.8, W / 1400)) * 2.2
    glowc = blur(acc, W / 90) * 1.6
    # dust
    n = int(W * H / 2600); px, py = rng.integers(0, W, n), rng.integers(0, H, n); pa = rng.random(n) ** 3 * .45
    spk = np.zeros((H, W, 3), np.float32)
    for c in range(3): np.add.at(spk[..., c], (py, px), pa * np.where(rng.random(n) > .45, MINT[c], WHITE[c]))
    img = img + dots + glowc + blur(spk, 1.1) * 3
    img += (rng.random((H, W, 1)) - .5) / 255
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))

mark_cols = np.where((MARK[:, 3] == 2)[:, None], WHITE[None] * 0.9 + MINT[None] * 0.1, MINT[None])

if sheet:
    tiles = []
    for name in ['mark', 'chat', 'web', 'ads', 'globe']:
        P = np.array(D[name], dtype=np.float32).reshape(-1, 4 if name == 'mark' else 3)[:, :3]
        cols = mark_cols if name == 'mark' else np.tile(MINT[None], (len(P), 1))
        tiles.append(render(640, 480, P, cols, (0, 0, 0, 1.25), glow=(0.5, 0.5)))
    sh = Image.new('RGB', (640 * 5, 480)); [sh.paste(t, (i * 640, 0)) for i, t in enumerate(tiles)]; sh.save(sheet)
    print('sheet'); sys.exit()

P = MARK[:, :3]
wide = render(1920, 1080, P, mark_cols, (3.2, -0.15, 0, 1.45), gain=2.3, glow=(0.79, 0.5))
wide.save(f'{out}/poster-wide.webp', 'WEBP', quality=74, method=6)
tall = render(900, 1600, P, mark_cols, (0, -1.85, 0, 1.0), gain=1.9, glow=(0.5, 0.3))
tall.save(f'{out}/poster-tall.webp', 'WEBP', quality=74, method=6)

# Open Graph 1200x630: the dot mark + wordmark drawn in code
og = render(1200, 630, P, mark_cols, (2.35, -0.05, 0, 1.2), gain=1.1, glow=(0.75, 0.5)).convert('RGB')
from fontTools.ttLib import TTFont
f = TTFont('public/fonts/mont-700.woff2'); f.flavor = None; buf = io.BytesIO(); f.save(buf); buf.seek(0)
font = ImageFont.truetype(buf, 64)
d = ImageDraw.Draw(og)
def mark(draw, ox, oy, s):
    P_ = lambda x, y: (ox + x * s, oy + y * s)
    w = max(2, int(7.5 * s))
    draw.line([P_(12, 66), P_(60, 90), P_(108, 66)], fill=(245, 245, 245), width=w, joint='curve')
    draw.line([P_(12, 48), P_(60, 72), P_(108, 48)], fill=(167, 243, 160), width=w, joint='curve')
    draw.polygon([P_(60, 8), P_(108, 31), P_(60, 55), P_(12, 31)], fill=(167, 243, 160))
x0 = 84; d.text((x0, 250), 'laynorth', font=font, fill=(245, 245, 245))
d.text((x0 + d.textlength('laynorth', font=font), 250), 'studios.', font=font, fill=(167, 243, 160))
f2 = TTFont('public/fonts/it.woff2'); f2.flavor = None; b2 = io.BytesIO(); f2.save(b2); b2.seek(0)
small = ImageFont.truetype(b2, 30)
d.text((86, 342), 'Tools that run your business.', font=small, fill=(201, 203, 207))
og.save(f'{out}/og.jpg', 'JPEG', quality=84, optimize=True, progressive=True)

# icon for the Organization logo and apple-touch-icon
icon = Image.new('RGB', (512, 512), (16, 17, 20)); mark(ImageDraw.Draw(icon), 76, 90, 3.0)
icon.save(f'{out}/icon-512.png', optimize=True)

print('done')
