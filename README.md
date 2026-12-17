# laynorthstudios.com

The Laynorth Studios website: a one-page site with a live 3D field of glowing dots behind it,
plus `/privacy` and `/terms`. Vite + TypeScript + Three.js + GSAP + Lenis. See `DESIGN.md` for the concept.

## Run, build, deploy

```
npm ci            # install exactly what package-lock.json lists
npm run dev       # local preview at http://localhost:5173
npm run build     # type-check, build into dist/, pin the CSP hash, check dist/
```

**Deploy:** Cloudflare Workers serves `dist/` (see `wrangler.toml`), and every push to `main` goes live
on laynorthstudios.com. So always run `npm run build` and commit `dist/` with your change. CI fails a pull
request whose `dist/` doesn't match its source.

Test switches: add `?tier=high`, `?tier=low` or `?tier=static` to the URL to force a quality tier, and
`?debug` to show which tier is running.

## Where things live

- `index.html`, `privacy.html`, `terms.html`: the pages (all text is real HTML).
- `src/styles/base.css`: design tokens (the live site's palette) and shared styles; `home.css` the home page.
- `src/main.ts`: smooth scroll, scroll story, HUD, cursor, and loading the 3D.
- `src/three/world.ts`: the 3D scene; `shapes.ts` every shape the dots form (logo mark, chat, web, ads,
  phone, helix, globe); `glsl.ts` all shaders; `palette.ts` the 3D colours.
- `public/_headers`: security and cache headers (also copied into `vercel.json` by the build).

## Change a dot shape

Each shape is one function in `src/three/shapes.ts` that returns a point for a dot, in a box about 2 units
wide. Edit or replace a function and every dot follows. Then re-render the still frames (see `MEDIA.md`).

## Replace a clip

There are no clips yet. To add a hero background clip, place `hero.mp4` and `hero.webm` in `public/media/`,
add a muted, looping, `playsinline` `<video>` with `preload="none"` inside `.hero`, and start it only when the
hero is on screen. Keep `media-src 'self'` in the CSP.
