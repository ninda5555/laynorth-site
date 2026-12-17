# Media

No stock footage, stock photos or camera footage is used anywhere on the site.

| Asset | How it was made | Credits spent |
|-------|-----------------|---------------|
| Live 3D whale, ocean, particles, Laynorth mark | Generated in code at runtime (`src/three/`) | 0 |
| `public/media/poster-wide.webp`, `poster-tall.webp` | Still frames rendered from the same whale geometry by `scripts/render_stills.py` | 0 |
| `public/media/og.jpg` (1200×630) | Same renderer, plus the logo mark and wordmark drawn in code with Montserrat 700 | 0 |
| `public/media/icon-512.png` | The logo mark drawn in code | 0 |
| `public/img/*.webp` | Real Knocklane app screenshots with sample data (unchanged from the current site) | 0 |

Why no generated clips: on 17 Dec 2026 the Higgsfield balance was 0 credits (free plan), and no
Google Flow clips for this site were found in Drive. The site is complete without clips.

To add clips later (C1 hero atmosphere, C2 whale, C3 data stream from the brief): put the MP4 and WebM
files in `public/media/`, keep each around 2 MB, muted and looping, and see "Replace a clip" in README.md.

To regenerate the still frames after changing the whale:

```
node scripts/whale-points.ts /tmp/whale.json      # Node 22.18 or newer
python3 scripts/render_stills.py /tmp/whale.json public/media   # needs numpy, Pillow, fonttools, brotli
```
