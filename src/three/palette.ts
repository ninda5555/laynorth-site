import { Color } from 'three';

/** 3D world colours: the site theme plus a green family for light. Mint dots, a few white ones, green ribbons. */
export const palette = {
  bg: new Color('#101114'), // page background
  deep: new Color('#0f3d2e'), // deep green glow behind the dots and in the light ribbons
  emerald: new Color('#34d399'), // light ribbons
  lime: new Color('#e6ffb3'), // brightest core of the ribbons
  teal: new Color('#2dd4bf'), // a touch inside the ribbons
  mint: new Color('#a7f3a0'), // the accent: most dots
  white: new Color('#f5f5f5'), // some dots, like the white chevron in the logo
};
