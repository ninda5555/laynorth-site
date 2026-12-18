# Laynorth Studios — "Green Signal" redesign

## Concept

The current laynorthstudios.com, evolved. The page keeps the brand people already know (graphite, mint,
Montserrat, Inter Tight, pill buttons, hairline rows, the same sections and copy). Behind it, one fixed
WebGL canvas holds about 20,000 glowing dots in mint and white. They form one shape per section and
break apart and rebuild between them. On a mouse, dots move aside around the pointer.

The first version had a holographic whale. Aninda reviewed it on 18 Dec 2026 and asked to drop the whale
and keep the dot animation (the dots streaming into the phone), so the whole site is now built from dots.

Story, one scene per section:

| # | Section | What the 3D does |
|---|---------|------------------|
| 0 | Intro | First visit per session only: a mint logo tile and a 000 to 100 counter that follows real loading, then the tile zooms through into the page (about 1 s, skipped with reduced motion). A terminal line types in the corner HUD. |
| 1 | Hero | A chip with a live dot, the italic accent word, a faint outline "laynorth" wordmark behind, and flowing green light ribbons. The dots gather into the Laynorth mark, which turns with the pointer or phone tilt and lifts away as you scroll. |
| 2 | What we do | One shape per service row as it lights up: a chat bubble with typing dots, a browser window, a rising bar chart. |
| 3 | Knocklane | Pinned. The four real app screenshots float in as glass cards; the inbox card flies onto the phone while the others fly past. The dots fall as data, then rebuild as the phone, and the screenshots step on it. A "Product preview · Sample data" workflow card lights up step by step beside it. |
| 4 | Boring in the ways that matter | Two glass cards (always on, your call). The dots twist into a helix and the green ribbons rise behind. |
| 5 | We set it up | The three numbered steps as glass cards, with a mint line drawn through them. |
| 6 | Let's talk | The dots form a turning globe with two orbits, over the interactive dot grid. |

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

3D world: the same mint and white as the page, plus a green family used only in light (ribbons and glows):
deep green `#0f3d2e`, emerald `#34d399`, lime highlight `#e6ffb3`, teal `#2dd4bf`. The colours live in
`src/three/palette.ts`. Text and buttons stay on the site palette above.

Amber and cyan from the first brief are dropped: mint replaces both (Aninda's update, 18 Dec 2026).

## Type

The two families the current site already self-hosts, plus one accent face the Green Signal brief asked for:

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
- **Every shape is generated in code** (`src/three/shapes.ts`) from a seeded random, so it looks the same on
  every visit and there is nothing to download. The mark follows `favicon.svg` exactly.
- Dot morph on the GPU: every dot carries one position per shape (mark, chat, web, ads, phone, helix, globe),
  plus a random delay. One `uStage` uniform (0 to 7) walks the story; each dot changes shape a little after its
  neighbours and scatters on the way. The data stream and the helix are computed in the shader.
- The dot phone is placed every frame on the HTML phone's on-screen rectangle, so the real screenshots
  (crisp HTML images) sit exactly inside the particle outline.
- Glow is additive blending and soft point sprites instead of a bloom post-pass: same look, no extra full-screen
  passes on phones.
- Quality tiers, chosen at start and lowered automatically when the frame rate stays under 45 fps for 2 s:
  - High: 20k dots, pixel ratio ≤ 2.
  - Low (≤ 4 cores, ≤ 4 GB, or Save-Data): 7k dots, pixel ratio ≤ 1.25, less background dust.
  - Static (no WebGL, or reduced motion): no canvas; a still frame of the dot mark rendered from the same
    shapes (`public/media/poster-*.webp`) behind the hero, all content visible.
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

## Interface effects (added 18 Dec 2026)

Aninda asked for effects from React Bits and GetLayers. GetLayers layers need a paid plan to ship, so only
free React Bits pieces are used, ported to plain TypeScript and CSS (the site has no React), in mint only:

- **Dot Grid** behind "Let's talk": a field of dots that bends around the mouse and ripples out from a click
  or tap. Runs only while something moves, then sleeps.
- **Spotlight Card** on the service rows and the three steps: a soft mint light follows the mouse.
- **Decrypted Text** on the section headings: each resolves from random characters the first time it shows.
- **Shiny Text** on "business." in the headline, **Star Border** on the outline buttons, **Click Spark** on
  every click or tap.

All of them load after the page is ready and are skipped with reduced motion. Licence: `THIRD_PARTY_NOTICES.md`.

## Green Signal (added 18 Dec 2026)

Aninda sent a merged brief from five reference sites with the GetLayers green template as the priority.
What changed, all drawn in code: intro tile and counter, italic accent word, chip eyebrow, outline wordmark,
green light ribbons (one full-screen shader), glass cards for services, steps and the new section, floating
screenshot cards in Knocklane, the sample workflow card, and the new "Boring in the ways that matter"
section. The whale stays removed. Copy rules unchanged: facts only, no prices, no numbers we cannot prove.

## Relay pass (added 18 Dec 2026)

Aninda asked for the look and feel of his green reference (a "Relay" site), with his own content. What it does:

- **Aura:** one band of green light fixed behind the whole page (`src/aura.ts`). Each section has a resting place
  for the band (low on the left in the hero, sweeping down through "Boring in the ways that matter", low again by
  "Let's talk"). The band glides between them as you scroll. The 3D layer draws it as fine light fibres at the
  screen's own resolution, so it stays sharp on a 2K screen; the ribbon Flow clip adds a soft moving glow under it
  and is the whole aura when WebGL is off.
- **Type:** headlines in Inter Tight 600 with tight tracking instead of Montserrat 700, one italic serif word,
  small monospace labels in outlined pills (system monospace, no download).
- **Hero:** a sample Knocklane workflow card (Product preview · Sample data) with a light pulse running along it.
- **Lime tile:** the intro screen starts lime and shrinks into the logo tile; after Knocklane a small lime tile
  grows into a full card as you scroll ("Your front desk, always on WhatsApp.") and shrinks back.
- **Flow clips:** the rain-into-phone clip plays behind the phone in Knocklane before the real app screens fade
  in; the globe clip sits beside "Let's talk". The dots step back where a clip shows the same thing.

## Pro pass (added 18 Dec 2026, midday)

Aninda's review: the green dots made it look AI-generated, the phone clip looked uneasy, and the aura needed to be
bolder and flow down as you scroll. The brief is in the project files (laynorth-relay-pro-pass-prompt.md).

- No dots anywhere: the 3D dot field, dust, grid, dotted hero pattern, contact dot grid, click sparks and scrambled
  headings are gone. All three Flow clips are off the site (the ribbon clip's particles and the dotted globe read
  as dots too; the phone clip read as uneasy).
- The aura is the main visual: a wider, brighter band of fibres that keeps moving through each section and pours
  downward as you scroll (on phones from top to bottom). A plain CSS band stands in until WebGL starts.
- Knocklane keeps a small, plain app picture that drifts slower than the page.
- Motion: headlines rise word by word, cards fly and tilt in, the phone number rises letter by letter, a strip of
  what Knocklane does runs across the page and speeds up or turns with the scroll, and the hero workflow card draws
  its lines and nodes in order.
