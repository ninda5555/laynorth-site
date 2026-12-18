/**
 * Small interface effects adapted from React Bits by David Haz (https://reactbits.dev):
 * Spotlight Card, Star Border and Shiny Text, rewritten in plain
 * TypeScript and CSS for this site. MIT + Commons Clause licence: see THIRD_PARTY_NOTICES.md.
 */

/** Spotlight Card: a soft mint light and a lit edge follow the pointer over a block. */
function spotlight(fine: boolean) {
  if (!fine) return;
  document.querySelectorAll<HTMLElement>('[data-spot]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
      el.classList.add('spot-on');
    });
    el.addEventListener('pointerleave', () => el.classList.remove('spot-on'));
  });
}

export function initEffects() {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  spotlight(fine);
  document.documentElement.classList.add('fx-on');
}
