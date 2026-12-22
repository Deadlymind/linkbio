/**
 * Patterns for the page's background. They are drawn by the browser from a few characters of CSS or
 * a tiny tile, so a patterned page is hardly larger than a plain one.
 */
import { mix, rgba } from "./color";

export const PATTERNS = ["dots", "gingham", "checks", "stripes", "lines", "grid", "waves", "scallops", "stars", "hearts", "flowers", "confetti"] as const;
export type PatternKind = (typeof PATTERNS)[number];

export const PATTERN_NAMES: Record<PatternKind, string> = {
  dots: "Dots",
  gingham: "Gingham",
  checks: "Checks",
  stripes: "Stripes",
  lines: "Lines",
  grid: "Grid",
  waves: "Waves",
  scallops: "Scallops",
  stars: "Stars",
  hearts: "Hearts",
  flowers: "Flowers",
  confetti: "Confetti",
};

/** What is on one tile of 40 by 40, in the pattern's colour. Nothing touches the edge unless it goes on over there. */
function tile(kind: PatternKind, ink: string): string {
  const fill = (d: string) => `<path d="${d}" fill="${ink}"/>`;
  const line = (d: string, width: number) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round"/>`;
  const dot = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/>`;
  const star = "M0-6.5l1.9 4.3 4.7.4-3.6 3.1 1.1 4.6L0 3.5l-4.1 2.4 1.1-4.6-3.6-3.1 4.7-.4z";
  const heart = "M0 6C-5 2.5-7 0-6.7-2.9-6.3-6-2.3-6.7 0-3.3 2.3-6.7 6.3-6 6.7-2.9 7 0 5 2.5 0 6z";
  const at = (x: number, y: number, inner: string, turn = 0) => `<g transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ""}">${inner}</g>`;
  switch (kind) {
    case "dots":
      return dot(10, 10, 5) + dot(30, 30, 5);
    case "waves":
      return line("M-10 12c5-8 15-8 20 0s15 8 20 0 15-8 20 0M-10 32c5-8 15-8 20 0s15 8 20 0 15-8 20 0", 3);
    case "scallops":
      return line("M0 20a20 20 0 0 0 40 0M-20 40a20 20 0 0 0 40 0M20 40a20 20 0 0 0 40 0M-20 0a20 20 0 0 0 40 0M20 0a20 20 0 0 0 40 0", 2.4);
    case "stars":
      return at(10, 11, fill(star), -10) + at(30, 30, fill(star), 14) + dot(31, 8, 1.4) + dot(9, 31, 1.4);
    case "hearts":
      return at(10, 11, fill(heart), -12) + at(30, 31, fill(heart), 12);
    case "flowers":
      return [[10, 10], [30, 30]].map(([x, y]) => [0, 72, 144, 216, 288].map((turn) => dot(+(x + Math.sin((turn * Math.PI) / 180) * 4).toFixed(1), +(y - Math.cos((turn * Math.PI) / 180) * 4).toFixed(1), 2.7)).join("")).join("");
    case "confetti":
      return line("M7 7l4 3M28 6l-3 4M18 19h4.5M34 18l2 4.5M7 27l1.5 4.5M24 32l4.5-2", 3) + dot(17, 8, 1.8) + dot(36, 31, 1.8) + dot(13, 36, 1.8) + dot(5, 17, 1.8);
    default:
      return "";
  }
}

const tiled = (kind: PatternKind, ink: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">${tile(kind, ink)}</svg>`;
/** Only what an address in CSS needs escaped, so it stays short. */
const address = (svg: string) => `data:image/svg+xml,${svg.replace(/"/g, "'").replace(/%/g, "%25").replace(/#/g, "%23").replace(/</g, "%3C").replace(/>/g, "%3E")}`;

/** The value for `background`. `size` is the length of one repeat in pixels. */
export function patternCss(kind: PatternKind, ground: string, ink: string, size: number): string {
  const half = size / 2;
  switch (kind) {
    case "gingham":
      return `repeating-linear-gradient(90deg,${rgba(ink, 0.5)} 0 ${half}px,transparent 0 ${size}px),repeating-linear-gradient(${rgba(ink, 0.5)} 0 ${half}px,transparent 0 ${size}px),${ground}`;
    case "checks":
      return `repeating-conic-gradient(${ink} 0 25%,${ground} 0 50%) 0 0/${size}px ${size}px`;
    case "stripes":
      return `repeating-linear-gradient(135deg,${ink} 0 ${half}px,${ground} 0 ${size}px)`;
    case "lines":
      return `linear-gradient(${ink} 2px,transparent 0) 0 ${half}px/100% ${size}px,${ground}`;
    case "grid":
      return `linear-gradient(${ink} 1.5px,transparent 0) 0 0/${size}px ${size}px,linear-gradient(90deg,${ink} 1.5px,transparent 0) 0 0/${size}px ${size}px,${ground}`;
    default:
      return `${ground} url("${address(tiled(kind, ink))}") 0 0/${size}px ${size}px`;
  }
}

/** The same pattern as a picture of a given size, for the share card. */
export function patternPicture(kind: PatternKind, ground: string, ink: string, size: number, width: number, height: number): string {
  const half = size / 2;
  const box = (x: number, y: number, w: number, h: number, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${ink}"${more}/>`;
  let inner = `<g transform="scale(${size / 40})">${tile(kind, ink)}</g>`;
  let turn = "";
  if (kind === "gingham") inner = box(0, 0, half, size, ' opacity=".5"') + box(0, 0, size, half, ' opacity=".5"');
  if (kind === "checks") inner = box(half, 0, half, half) + box(0, half, half, half);
  if (kind === "stripes") {
    inner = box(0, 0, half, size);
    turn = ' patternTransform="rotate(45)"';
  }
  if (kind === "lines") inner = box(0, half, size, 2);
  if (kind === "grid") inner = box(0, 0, size, 1.5) + box(0, 0, 1.5, size);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><pattern id="p" width="${size}" height="${size}" patternUnits="userSpaceOnUse"${turn}>${inner}</pattern></defs><rect width="100%" height="100%" fill="${ground}"/><rect width="100%" height="100%" fill="url(#p)"/></svg>`;
}

/** The colours that text on this pattern may stand on. */
export const patternSurfaces = (kind: PatternKind, ground: string, ink: string): string[] => (kind === "gingham" ? [ground, mix(ground, ink, 0.75)] : [ground, ink]);
