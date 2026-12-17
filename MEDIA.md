# Media

No stock footage, stock photos or camera footage is used anywhere on the site. The three clips in
`public/media/clips/` are Aninda's own generated Flow clips (sent 18 Dec 2026).

| Asset | How it was made | Credits spent |
|-------|-----------------|---------------|
| Live 3D dots (Laynorth mark, service icons, data stream, phone, helix, globe) and green light ribbons | Generated in code at runtime (`src/three/`) | 0 |
| Floating screenshot cards in Knocklane | The same `public/img/*.webp` screenshots, drawn on 3D planes | 0 |
| `public/media/poster-wide.webp`, `poster-tall.webp` | Still frames rendered from the same dot shapes by `scripts/render_stills.py` | 0 |
| `public/media/og.jpg` (1200×630) | Same renderer, plus the wordmark drawn in code with Montserrat 700 | 0 |
| `public/media/icon-512.png` | The logo mark drawn in code | 0 |
| `public/media/clips/aura.mp4` | Aninda's ribbon Flow clip, cropped to remove the corner mark, cut to a 5 s seamless loop, no sound | 0 |
| `public/media/clips/phone.mp4` | Aninda's rain-into-phone Flow clip, cropped, no sound, plays once | 0 |
| `public/media/clips/globe.mp4` | Aninda's globe Flow clip, cropped, 7 s seamless loop, no sound | 0 |
| `public/media/clips/*.webp` | First frames of those clips, shown until each clip loads | 0 |
| `public/img/*.webp` | Real Knocklane app screenshots with sample data (unchanged from the current site) | 0 |

Why no generated clips: on 17 Dec 2026 the Higgsfield balance was 0 credits (free plan), and no
Google Flow clips for this site were found in Drive. The site is complete without clips.

To add clips later (for example a hero atmosphere or a data stream): put the MP4 and WebM
files in `public/media/`, keep each around 2 MB, muted and looping, and see "Replace a clip" in README.md.

To regenerate the still frames after changing a shape:

```
node scripts/dot-points.ts /tmp/dots.json      # Node 22.18 or newer
python3 scripts/render_stills.py /tmp/dots.json public/media   # needs numpy, Pillow, fonttools, brotli
```
