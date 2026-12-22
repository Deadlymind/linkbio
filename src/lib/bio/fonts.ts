import { GAPS } from "./letters";

/** Alphabets that have a file of their own. A page takes one along only when it has such letters. */
export const ALPHABETS = ["ext", "vietnamese", "cyrillic"] as const;
export type Alphabet = (typeof ALPHABETS)[number];
export const RANGES: Record<Alphabet, string> = {
  // Accents beyond the western ones: Polish, Turkish, Czech, Hungarian, Romanian and others.
  ext: "U+100-130,U+132-151,U+154-2BA,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C0",
  vietnamese: "U+102-103,U+110-111,U+128-129,U+168-169,U+1A0-1A1,U+1AF-1B0,U+300-301,U+303,U+309,U+323,U+1EA0-1EF9,U+20AB",
  cyrillic: "U+400-45F,U+490-491,U+4B0-4B1,U+2116",
};
/** What every bundled file has: the letters of western Europe, digits and signs. */
const BASIC = "U+0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+304,U+308,U+329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

/**
 * Fonts a page can use. The bundled files live in `public/fonts` (basic letters) and
 * `public/letters` (other alphabets), all under the SIL Open Font License. They are embedded into
 * the export, so an exported page never asks a font service for anything. "System" stacks add no
 * bytes at all and cover every script the device supports.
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
  /** The other alphabets it has. */
  letters?: readonly Alphabet[];
}

const SANS = 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
const SERIF = 'Georgia,"Times New Roman",Times,serif';
const EVERY = ALPHABETS;
const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace';

export const FONTS: FontDef[] = [
  { id: "system", label: "System sans", kind: "sans", file: null, family: "", fallback: SANS, weights: "", bold: 700 },
  { id: "system-serif", label: "System serif", kind: "serif", file: null, family: "", fallback: SERIF, weights: "", bold: 700 },
  { id: "system-round", label: "System rounded", kind: "sans", file: null, family: "", fallback: `ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN","Arial Rounded MT Bold",${SANS}`, weights: "", bold: 700 },
  { id: "system-mono", label: "System mono", kind: "mono", file: null, family: "", fallback: MONO, weights: "", bold: 700 },
  { id: "inter", label: "Inter", kind: "sans", file: "inter.woff2", family: "LB Inter", fallback: SANS, weights: "100 900", bold: 650, letters: EVERY },
  { id: "outfit", label: "Outfit", kind: "sans", file: "outfit.woff2", family: "LB Outfit", fallback: SANS, weights: "100 900", bold: 650, letters: ["ext"] },
  { id: "space-grotesk", label: "Space Grotesk", kind: "sans", file: "space-grotesk.woff2", family: "LB Space Grotesk", fallback: SANS, weights: "300 700", bold: 700, letters: ["ext", "vietnamese"] },
  { id: "manrope", label: "Manrope", kind: "sans", file: "manrope.woff2", family: "LB Manrope", fallback: SANS, weights: "200 800", bold: 750, letters: EVERY },
  { id: "nunito", label: "Nunito", kind: "sans", file: "nunito.woff2", family: "LB Nunito", fallback: SANS, weights: "200 1000", bold: 800, letters: EVERY },
  { id: "fraunces", label: "Fraunces", kind: "serif", file: "fraunces.woff2", family: "LB Fraunces", fallback: SERIF, weights: "100 900", bold: 650, letters: ["ext", "vietnamese"] },
  { id: "playfair-display", label: "Playfair Display", kind: "serif", file: "playfair-display.woff2", family: "LB Playfair", fallback: SERIF, weights: "400 900", bold: 700, letters: EVERY },
  { id: "lora", label: "Lora", kind: "serif", file: "lora.woff2", family: "LB Lora", fallback: SERIF, weights: "400 700", bold: 650, letters: EVERY },
  { id: "dm-serif-display", label: "DM Serif Display", kind: "display", file: "dm-serif-display.woff2", family: "LB DM Serif", fallback: SERIF, weights: "400", bold: 400, letters: ["ext"] },
  { id: "bebas-neue", label: "Bebas Neue", kind: "display", file: "bebas-neue.woff2", family: "LB Bebas", fallback: `Impact,"Arial Narrow",${SANS}`, weights: "400", bold: 400, wide: 0.68, letters: ["ext"] },
  { id: "jetbrains-mono", label: "JetBrains Mono", kind: "mono", file: "jetbrains-mono.woff2", family: "LB JetBrains Mono", fallback: MONO, weights: "100 800", bold: 700, letters: EVERY },
  { id: "caveat", label: "Caveat", kind: "hand", file: "caveat.woff2", family: "LB Caveat", fallback: `"Comic Sans MS","Segoe Print",cursive`, weights: "400 700", bold: 700, wide: 0.75, letters: ["ext", "cyrillic"] },
  { id: "bagel-fat-one", label: "Bagel Fat One", kind: "display", file: "bagel-fat-one.woff2", family: "LB Bagel", fallback: `ui-rounded,"Arial Rounded MT Bold",${SANS}`, weights: "400", bold: 400, wide: 1.02 },
  { id: "shrikhand", label: "Shrikhand", kind: "display", file: "shrikhand.woff2", family: "LB Shrikhand", fallback: `"Cooper Black",${SERIF}`, weights: "400", bold: 400, wide: 1.05, letters: ["ext"] },
  { id: "pixelify-sans", label: "Pixelify Sans", kind: "display", file: "pixelify-sans.woff2", family: "LB Pixelify", fallback: MONO, weights: "400 700", bold: 700, wide: 1.05, letters: ["ext", "cyrillic"] },
  { id: "syne", label: "Syne", kind: "display", file: "syne.woff2", family: "LB Syne", fallback: SANS, weights: "400 800", bold: 800, wide: 1.25, letters: ["ext"] },
  { id: "rethink-sans", label: "Rethink Sans", kind: "sans", file: "rethink-sans.woff2", family: "LB Rethink", fallback: SANS, weights: "400 800", bold: 800, letters: ["ext"] },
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

type Span = readonly [from: number, to: number];
const spans = (range: string): Span[] =>
  range.split(",").map((one) => {
    const [from, to = from] = one.slice(2).split("-");
    return [parseInt(from, 16), parseInt(to, 16)];
  });
const TABLE: Record<Alphabet, Span[]> = { ext: spans(RANGES.ext), vietnamese: spans(RANGES.vietnamese), cyrillic: spans(RANGES.cyrillic) };
const HOLES = new Map(Object.entries(GAPS).map(([name, range]) => [name, spans(range ?? "")]));
const basic = spans(BASIC);
const within = (list: readonly Span[], letter: string) => {
  const code = letter.codePointAt(0) ?? 0;
  return list.some(([from, to]) => code >= from && code <= to);
};

/** Which of its other alphabets a font needs for a text, and the letters it does not have at all. */
export function lettersFor(font: FontDef, text: string): { parts: Alphabet[]; missing: string[] } {
  let rest = [...new Set(text)].filter((letter) => !within(basic, letter));
  const has = (part: Alphabet, letter: string) => Boolean(font.letters?.includes(part)) && within(TABLE[part], letter) && !within(HOLES.get(`${font.id}-${part}`) ?? [], letter);
  const parts: Alphabet[] = [];
  for (const part of ["cyrillic", "vietnamese", "ext"] as const) {
    const own = rest.filter((letter) => has(part, letter));
    // Two files share a few letters. For those alone the smaller alphabet does not come along.
    if (!own.length || (part === "vietnamese" && own.every((letter) => has("ext", letter)))) continue;
    parts.push(part);
    rest = rest.filter((letter) => !own.includes(letter));
  }
  return { parts: ALPHABETS.filter((part) => parts.includes(part)), missing: rest.filter((letter) => /\p{L}/u.test(letter)) };
}

/** Where a file of a font lies in this app. */
export const fontPath = (font: FontDef, part?: Alphabet): string => (part ? `/letters/${font.id}-${part}.woff2` : `/fonts/${font.file}`);
