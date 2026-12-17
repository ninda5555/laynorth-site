# Laynorth Studios — "Cyber Whale" redesign

## Concept

The current laynorthstudios.com, evolved. The page keeps the brand people already know (graphite, mint,
Montserrat, Inter Tight, pill buttons, hairline rows, the same sections and copy). Behind it, one fixed
WebGL canvas holds a living ocean: a holographic blue whale made of light, particles and circuit veins,
glowing mint like bioluminescence. The ocean fades into the `#101114` page so 3D and page read as one piece.

Story, one scene per section:

| # | Section | What the 3D does |
|---|---------|------------------|
| 0 | Boot | A 1.2 s terminal line types in the corner HUD (first visit per session only, never over the hero text, skipped with reduced motion). |
| 1 | Hero | The whale glides through the deep blue ocean, follows the pointer (or phone tilt after a tap) and dives slightly as you scroll. |
| 2 | What we do | The whale drifts into the dark. The Laynorth mark appears as three extruded glass layers that separate as you scroll: one layer per service row. |
| 3 | Knocklane | Pinned. The whale breaks into its particles, they fall as data along vertical lines, then rebuild as a phone. The real app screenshots (inbox → calendar → 9 PM summary → daily cash) step on that phone. |
| 4 | We set it up | The phone dissolves back into the data stream; a mint line draws through the three numbered steps. |
| 5 | Let's talk | The particles form the whale again and it swims off into the dark. |

The brief's separate "Readout" counter section was dropped: Aninda's update of 18 Dec asked for the current
section order and copy, which has no such section.

## Palette (source: current `style.css` `:root` and `favicon.svg`, commit e0274e2)

Page and UI (exact values from the live site):

| Token | Value | Use |
|-------|-------|-----|
| `--bg` | `#101114` (`--g`) | page background, ocean floor colour |
| `--panel` | `#16181c` (`--g2`) | panels |
| `--panel-2` | `#1d2025` (`--g3`) | raised panels |
| `--line` | `#2a2e34` | hairline borders and dividers |
| `--mint` | `#a7f3a0` | the only accent: booking buttons, eyebrow, last H1 word, focus rings, dots, logo |
| `--text` | `#f5f5f5` (`--off`) | headings, logo bottom chevron |
| `--body` | `#c9cbcf` | body text (11.3:1 on `--bg`) |
| `--muted` | `#9a9a9a` (`--soft`) | muted text and HUD (6.6:1 on `--bg`) |

3D world only (never on buttons or text): ocean `#0B2545` up to whale blue `#1E6FD9`, with mint `#a7f3a0`
as the glow (particles, scan lines, rim light). The colours live in `src/three/palette.ts`.

Amber and cyan from the first brief are dropped: mint replaces both (Aninda's update, 18 Dec 2026).

## Type

Only the two families the current site already self-hosts (no new family):

- Montserrat 700 and 500 (`public/fonts/mont-*.woff2`): headings, logo wordmark.
- Inter Tight variable (`public/fonts/it.woff2`): body. HUD and labels use Inter Tight uppercase, wide
  tracking and `font-variant-numeric: tabular-nums`.

## Tech choices

- Vite + vanilla TypeScript, Three.js (`WebGLRenderer`), GSAP + ScrollTrigger + ScrambleText, Lenis.
  No framework: one page, must stay small for mid-range Android phones and deploy as static files.
- Loading order, so the first screen is instant on a 4G phone:
  1. HTML, CSS and fonts paint the hero (headline animation is pure CSS). First-load JS is about 2 KB gzip.
  2. A still frame of the same 3D scene (`public/media/poster-*.webp`) sits behind the hero.
  3. The motion code (GSAP, ScrollTrigger, Lenis) loads when the browser is idle on desktop, and on the first
     touch on phones.
  4. The live 3D (Three.js, about 150 KB gzip) starts on the first real input (touch, wheel, key, pointer
     move), or 4 s after load on desktop, then cross-fades over the still frame.
  Measured with Google PageSpeed (lab) on 17 Dec 2026: 100 mobile and 100 desktop for Performance,
  Accessibility, Best Practices and SEO.
- **The whale is generated in code** (`src/three/whaleGeometry.ts`): a parametric body of revolution with
  flukes, flippers and a dorsal fin, ~9k triangles, zero download. Higgsfield had 0 credits on 17 Dec 2026, so a
  generated model was not possible; a procedural mesh is also lighter than any model file and needs no
  Draco/meshopt decoder (so the CSP needs no `wasm-unsafe-eval`).
- Swim motion: a vertex-shader body wave (`swim()` in `src/three/glsl.ts`) shared by the mesh, the
  wireframe and the particles, so they always move together. No rig.
- Hologram: Fresnel rim (mint) over whale blue, scan lines sweeping along the body, circuit veins from a
  hashed grid in the body's UV space with pulses travelling along them.
- Particle morph on the GPU: every particle carries a whale position (`MeshSurfaceSampler`), a data-stream
  column and a phone position, plus a random delay. One `uMorph` uniform (0 whale, 1 stream, 2 phone) drives it.
- The particle phone is placed every frame on the HTML phone's on-screen rectangle, so the real screenshots
  (crisp HTML images) sit exactly inside the particle outline.
- Glow is additive blending and soft point sprites instead of a bloom post-pass: same look, no extra full-screen
  passes on phones.
- Quality tiers, chosen at start and lowered automatically when the frame rate stays under 45 fps for 2 s:
  - High: ~18k particles, pixel ratio ≤ 2.
  - Low (≤ 4 cores, ≤ 4 GB, or Save-Data): ~6k particles, pixel ratio ≤ 1.25, fewer plankton.
  - Static (no WebGL, or reduced motion): no canvas; a still frame of the whale rendered from the same
    geometry (`public/media/poster-*.webp`) behind the hero, all content visible.
- Test switches: `?tier=high|low|static`.

## Motion rules

Large things move slowly and with weight (0.8–1.6 s, expo-out / `cubic-bezier(.16,1,.3,1)`); interface feedback
is 120–200 ms. One scroll-linked entrance per section. Lenis smooth scroll runs on the GSAP ticker, anchors stay
native. Desktop only: a mint glow ring follows the pointer (the real cursor stays) and booking buttons are
magnetic. Reduced motion: no boot, no smooth scroll, no morph, still frame, everything visible. No sound.

## Media

No clips were used: no Flow clips for this site were found in Drive, and the Higgsfield balance was 0 credits.
Every visual is drawn live in code, plus the real Knocklane screenshots in `public/img/`. See `MEDIA.md`.

## Budgets

JS before 3D ≤ 80 KB gzip; all JS ≤ 300 KB gzip; first load ≤ 2.5 MB. Mobile Lighthouse ≥ 90/95/95/95.

## Deploy plan

Option (a) from the brief: `wrangler.toml` now has `[assets] directory = "./dist"` and the built `dist/` is
committed, so the existing Cloudflare Workers auto-deploy keeps working with no new Cloudflare settings.
`dist/` holds only the site (checked by `scripts/postbuild.mjs`). Clean URLs `/privacy` and `/terms` keep
working through Workers' default HTML handling. Headers and caching are in `public/_headers`.

## Research notes (techniques, not designs)

- Surface-sampled point clouds + per-particle random delay make morphs feel organic rather than linear.
- Driving a single "story" value from ScrollTrigger progress and damping it in the render loop keeps 3D smooth
  even when the user flicks the page.
- Fresnel `pow(1 - dot(N, V), k)` with additive blending is the cheapest convincing hologram; scan lines in
  world space sell the "projected light" look.
- Rendering on the GSAP ticker (shared with Lenis) avoids two competing rAF loops.
