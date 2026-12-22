/** Hex colour helpers and WCAG contrast maths. Colours in a document are always `#rrggbb`. */

export type Rgb = [number, number, number];

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isHex(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value.trim());
}

/** Returns a clean `#rrggbb`, or the fallback when the value is not a hex colour. */
export function cleanHex(value: unknown, fallback: string): string {
  if (!isHex(value)) return fallback;
  let h = value.trim().slice(1).toLowerCase();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return `#${h}`;
}

export function toRgb(hex: string): Rgb {
  const h = cleanHex(hex, "#000000").slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function toHex([r, g, b]: Rgb): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Mixes `a` toward `b`: 0 gives `a`, 1 gives `b`. */
export function mix(a: string, b: string, amount: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  const t = Math.max(0, Math.min(1, amount));
  return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3).replace(/\.?0+$/, "") || "0"})`;
}

export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Black or white, whichever reads better on the colour. On every colour one of the two reaches 4.5. */
export function readableOn(bg: string): string {
  const white = contrast(bg, "#ffffff");
  const soft = contrast(bg, "#111111");
  if (Math.max(white, soft) >= 4.5) return white >= soft ? "#ffffff" : "#111111";
  // In between, such as on #777777, only pure black does.
  return "#000000";
}

/** The lowest contrast of a colour against several surfaces. */
export const lowest = (fg: string, surfaces: readonly string[]): number => Math.min(...surfaces.map((one) => contrast(fg, one)));

/**
 * Nudges `fg` toward black or white until it reaches the wanted contrast against `bg`, keeping
 * as much of the original colour as possible.
 */
export function fixContrast(fg: string, bg: string, target = 4.5): string {
  if (contrast(fg, bg) >= target) return fg;
  // Pure black or white: on mid-tones such as #777777 only black reaches 4.5, and #111111 does not.
  const pole = contrast("#000000", bg) >= contrast("#ffffff", bg) ? "#000000" : "#ffffff";
  for (let i = 1; i <= 20; i++) {
    const c = mix(fg, pole, i / 20);
    if (contrast(c, bg) >= target) return c;
  }
  return pole;
}
