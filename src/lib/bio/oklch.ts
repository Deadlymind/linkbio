/**
 * Colours by lightness, chroma and hue (OKLCH). Unlike with hex or HSL, two colours of the same
 * lightness look equally light here, so mixed palettes stay calm and contrast can be planned.
 */
import { toHex, toRgb, type Rgb } from "./color";

/** Lightness 0 to 1, chroma 0 to about 0.37, hue in degrees. */
export type Lch = [l: number, c: number, h: number];

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const curved = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

export function toLch(hex: string): Lch {
  const [r, g, b] = toRgb(hex).map((v) => linear(v / 255)) as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const d = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, d), ((Math.atan2(d, a) * 180) / Math.PI + 360) % 360];
}

function toLinear([lightness, chroma, hue]: Lch): Rgb {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

const fits = (rgb: Rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);

/** The colour as hex. When a screen cannot show it, it gets paler until one can; its hue and lightness stay. */
export function fromLch([l, c, h]: Lch): string {
  const light = Math.max(0, Math.min(1, l));
  let chroma = Math.max(0, c);
  if (!fits(toLinear([light, chroma, h]))) {
    let low = 0;
    let high = chroma;
    for (let step = 0; step < 14; step++) {
      const middle = (low + high) / 2;
      if (fits(toLinear([light, middle, h]))) low = middle;
      else high = middle;
    }
    chroma = low;
  }
  return toHex(toLinear([light, chroma, h]).map((v) => curved(Math.max(0, Math.min(1, v))) * 255) as Rgb);
}
