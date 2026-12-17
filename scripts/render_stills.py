"""Renders the still frames (static-tier posters, Open Graph image, icon, grain) from the code-generated whale.
Usage: python3 scripts/render_stills.py /tmp/whale.json public/media
No stock or camera footage: every pixel is computed here from the same geometry the live site renders."""
import json, math, sys, io
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

src, out = sys.argv[1], sys.argv[2]
D = json.load(open(src))
P = np.array(D['pts'], dtype=np.float32).reshape(-1, 6)
L = np.array(D['lines'], dtype=np.float32).reshape(-1, 3)
BG = np.array([16, 17, 20]) / 255; DEEP = np.array([11, 37, 69]) / 255
WHALE = np.array([30, 111, 217]) / 255; MINT = np.array([167, 243, 160]) / 255
HALF = 3.0; T = 1.1

def swim(p):
    p = p.copy(); u = (p[:, 0] + HALF) / (2 * HALF)
    w = np.clip(1 - u, 0, 1.35) ** 1.8; ph = T * 1.2 - p[:, 0] * 0.8
    p[:, 1] += np.sin(ph) * 0.34 * w; p[:, 2] += np.sin(ph * 0.5 + 1.3) * 0.05 * w
    return p

def pose(p, x, y, z, yaw, pitch, s, roll=-0.25):
    p = p * s
    cz, sz = math.cos(pitch), math.sin(pitch); cy, sy = math.cos(yaw), math.sin(yaw); cx, sx = math.cos(roll), math.sin(roll)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]); Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    R = Rx @ Ry @ Rz
    return (p @ R.T) + np.array([x, y, z]), R

def project(p, W, H):
    t = math.tan(math.radians(17.5)); a = W / H; zc = 10 - p[:, 2]
    sx = (p[:, 0] / (zc * t * a) * 0.5 + 0.5) * W; sy = (0.5 - p[:, 1] / (zc * t) * 0.5) * H
    return sx, sy, zc

def ocean(W, H):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = xx / W; v = 1 - yy / H; a = W / H
    g = np.clip((v + 0.1) / 1.15, 0, 1); g = g * g * (3 - 2 * g)
    col = BG[None, None] * (1 - g[..., None] * .95) + DEEP[None, None] * (g[..., None] * .95)
    qx, qy = (u - .64) * a, v - 1.18; ang = np.arctan2(qx, -qy)
    rays = (0.5 + 0.5 * np.sin(ang * 13 + np.sin(ang * 3) * 1.6)) * (0.5 + 0.5 * np.sin(ang * 5)); rays = rays ** 2.5
    rl = np.sqrt(qx ** 2 + qy ** 2); rays *= np.clip((1.6 - rl) / 1.5, 0, 1)
    col += WHALE[None, None] * rays[..., None] * .16
    gl = np.sqrt(((u - .68) * a) ** 2 + (v - .48) ** 2); col += WHALE[None, None] * (.08 * np.clip(1 - gl / .9, 0, 1))[..., None]
    vig = np.clip((np.sqrt(((u - .55) * a * .7) ** 2 + ((v - .6) * 1.1) ** 2) - .45) / .7, 0, 1)
    bot = np.clip((0.35 - v) / 0.35, 0, 1) * .8
    m = np.clip(vig + bot, 0, 1)[..., None]
    return col * (1 - m) + BG[None, None] * m

def render(W, H, pz, extra_scale=1.0):
    img = ocean(W, H)
    pos, R = pose(swim(P[:, :3]), *pz)
    nrm = P[:, 3:] @ R.T
    sx, sy, zc = project(pos, W, H)
    view = np.stack([-pos[:, 0], -pos[:, 1], 10 - pos[:, 2]], 1); view /= np.linalg.norm(view, axis=1, keepdims=True)
    fres = np.clip(1 - np.abs(np.nan_to_num((nrm * view).sum(1))), 0, 1) ** 2.2
    col = WHALE[None] * (0.25 + fres[:, None]) + MINT[None] * (fres[:, None] ** 2 * .9)
    inten = 0.06 + fres * 0.38
    acc = np.zeros((H, W, 3), np.float32)
    ix, iy = sx.astype(int), sy.astype(int); ok = (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H)
    for c in range(3): np.add.at(acc[..., c], (iy[ok], ix[ok]), (col[ok, c] * inten[ok]) * 0.55 * extra_scale)
    # wireframe
    lp, _ = pose(swim(L), *pz); lx, ly, _ = project(lp, W, H)
    lim = Image.new('L', (W, H), 0); d = ImageDraw.Draw(lim)
    for i in range(0, len(lx), 2): d.line([(lx[i], ly[i]), (lx[i + 1], ly[i + 1])], fill=46, width=1)
    lines = np.asarray(lim, np.float32)[..., None] / 255 * (WHALE * .7 + MINT * .3)[None, None]
    # glow: blur copies of the splats
    def blur(a, r):
        ch = [np.asarray(Image.fromarray(np.clip(a[..., c] * 255 / 3, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255 * 3 for c in range(3)]
        return np.stack(ch, -1)
    glow = blur(acc, max(2, W / 300)) * 1.0 + blur(acc, W / 60) * 1.8
    # mint plankton specks
    rng = np.random.default_rng(7); n = int(W * H / 2500)
    px, py = rng.integers(0, W, n), rng.integers(0, H, n); pa = rng.random(n) ** 3 * .5
    spk = np.zeros((H, W, 3), np.float32)
    for c in range(3): np.add.at(spk[..., c], (py, px), pa * np.where(rng.random(n) > .45, MINT[c], WHALE[c]))
    spk = blur(spk, 1.2) * 3
    img = img + acc + lines + glow + spk
    img += (rng.random((H, W, 1)) - .5) / 255
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))

wide = render(1920, 1080, (2.55, -0.25, 0, math.pi + 0.42, -0.04, 0.72))
wide.save(f'{out}/poster-wide.webp', 'WEBP', quality=72, method=6)
tall = render(900, 1600, (0.5, -1.75, 0, math.pi + 0.35, -0.02, 0.44), 1.6)
tall.save(f'{out}/poster-tall.webp', 'WEBP', quality=72, method=6)

# Open Graph 1200x630: whale + mark + wordmark drawn in code
og = render(1200, 630, (2.0, -0.35, 0, math.pi + 0.42, -0.04, 0.66), 0.9).convert('RGB')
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
mark(d, 80, 238, 0.9)
x0 = 200; d.text((x0, 250), 'laynorth', font=font, fill=(245, 245, 245))
d.text((x0 + d.textlength('laynorth', font=font), 250), 'studios.', font=font, fill=(167, 243, 160))
f2 = TTFont('public/fonts/it.woff2'); f2.flavor = None; b2 = io.BytesIO(); f2.save(b2); b2.seek(0)
small = ImageFont.truetype(b2, 30)
d.text((84, 352), 'Tools that run your business.', font=small, fill=(201, 203, 207))
og.save(f'{out}/og.jpg', 'JPEG', quality=84, optimize=True, progressive=True)

# icon for the Organization logo and apple-touch-icon
icon = Image.new('RGB', (512, 512), (16, 17, 20)); mark(ImageDraw.Draw(icon), 76, 90, 3.0)
icon.save(f'{out}/icon-512.png', optimize=True)

# film grain tile
g = (np.random.default_rng(3).random((160, 160)) * 255).astype(np.uint8)
Image.fromarray(g, 'L').save(f'{out}/grain.png', optimize=True)
print('done')
