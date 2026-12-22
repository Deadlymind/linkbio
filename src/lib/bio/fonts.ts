/**
 * Fonts a page can use. The bundled files live in `public/fonts` (Latin subsets, SIL Open Font
 * License) and are embedded into the export, so an exported page never asks a font service for
 * anything. "System" stacks add no bytes at all and cover every script the device supports.
 */
export interface FontDef {
  id: string;
  label: string;
  kind: "sans" | "serif" | "display" | "mono" | "hand";
  /** File name in /fonts, or null for a system stack. */
  file: string | null;
  /** CSS font-family value (without the fallback stack). */
  family: string;
  fallback: string;
  /** Weight range of the file: "400" or "100 900". */
  weights: string;
  /** Weight used for headings and button labels. */
  bold: number;
  /** How wide its letters are, compared with an ordinary sans. Long names are set smaller by this. */
  wide?: number;
}

const SANS = 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
const SERIF = 'Georgia,"Times New Roman",Times,serif';
const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace';

export const FONTS: FontDef[] = [
  { id: "system", label: "System sans", kind: "sans", file: null, family: "", fallback: SANS, weights: "", bold: 700 },
  { id: "system-serif", label: "System serif", kind: "serif", file: null, family: "", fallback: SERIF, weights: "", bold: 700 },
  { id: "system-round", label: "System rounded", kind: "sans", file: null, family: "", fallback: `ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN","Arial Rounded MT Bold",${SANS}`, weights: "", bold: 700 },
  { id: "system-mono", label: "System mono", kind: "mono", file: null, family: "", fallback: MONO, weights: "", bold: 700 },
  { id: "inter", label: "Inter", kind: "sans", file: "inter.woff2", family: "LB Inter", fallback: SANS, weights: "100 900", bold: 650 },
  { id: "outfit", label: "Outfit", kind: "sans", file: "outfit.woff2", family: "LB Outfit", fallback: SANS, weights: "100 900", bold: 650 },
  { id: "space-grotesk", label: "Space Grotesk", kind: "sans", file: "space-grotesk.woff2", family: "LB Space Grotesk", fallback: SANS, weights: "300 700", bold: 700 },
  { id: "manrope", label: "Manrope", kind: "sans", file: "manrope.woff2", family: "LB Manrope", fallback: SANS, weights: "200 800", bold: 750 },
  { id: "nunito", label: "Nunito", kind: "sans", file: "nunito.woff2", family: "LB Nunito", fallback: SANS, weights: "200 1000", bold: 800 },
  { id: "fraunces", label: "Fraunces", kind: "serif", file: "fraunces.woff2", family: "LB Fraunces", fallback: SERIF, weights: "100 900", bold: 650 },
  { id: "playfair-display", label: "Playfair Display", kind: "serif", file: "playfair-display.woff2", family: "LB Playfair", fallback: SERIF, weights: "400 900", bold: 700 },
  { id: "lora", label: "Lora", kind: "serif", file: "lora.woff2", family: "LB Lora", fallback: SERIF, weights: "400 700", bold: 650 },
  { id: "dm-serif-display", label: "DM Serif Display", kind: "display", file: "dm-serif-display.woff2", family: "LB DM Serif", fallback: SERIF, weights: "400", bold: 400 },
  { id: "bebas-neue", label: "Bebas Neue", kind: "display", file: "bebas-neue.woff2", family: "LB Bebas", fallback: `Impact,"Arial Narrow",${SANS}`, weights: "400", bold: 400, wide: 0.68 },
  { id: "jetbrains-mono", label: "JetBrains Mono", kind: "mono", file: "jetbrains-mono.woff2", family: "LB JetBrains Mono", fallback: MONO, weights: "100 800", bold: 700 },
  { id: "caveat", label: "Caveat", kind: "hand", file: "caveat.woff2", family: "LB Caveat", fallback: `"Comic Sans MS","Segoe Print",cursive`, weights: "400 700", bold: 700, wide: 0.75 },
  { id: "bagel-fat-one", label: "Bagel Fat One", kind: "display", file: "bagel-fat-one.woff2", family: "LB Bagel", fallback: `ui-rounded,"Arial Rounded MT Bold",${SANS}`, weights: "400", bold: 400, wide: 1.02 },
  { id: "shrikhand", label: "Shrikhand", kind: "display", file: "shrikhand.woff2", family: "LB Shrikhand", fallback: `"Cooper Black",${SERIF}`, weights: "400", bold: 400, wide: 1.05 },
  { id: "pixelify-sans", label: "Pixelify Sans", kind: "display", file: "pixelify-sans.woff2", family: "LB Pixelify", fallback: MONO, weights: "400 700", bold: 700, wide: 1.05 },
  { id: "syne", label: "Syne", kind: "display", file: "syne.woff2", family: "LB Syne", fallback: SANS, weights: "400 800", bold: 800, wide: 1.25 },
  { id: "rethink-sans", label: "Rethink Sans", kind: "sans", file: "rethink-sans.woff2", family: "LB Rethink", fallback: SANS, weights: "400 800", bold: 800 },
];

const BY_ID = new Map(FONTS.map((f) => [f.id, f]));

export function getFont(id: string): FontDef {
  return BY_ID.get(id) ?? FONTS[0];
}

export function isFontId(id: unknown): id is string {
  return typeof id === "string" && BY_ID.has(id);
}

export function fontStack(font: FontDef): string {
  return font.family ? `"${font.family}",${font.fallback}` : font.fallback;
}
