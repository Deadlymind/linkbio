/**
 * A new look at the press of a button: one that belongs together, and that can always be read.
 *
 * Chance picks a mood, a hue, a harmony, a pair of typefaces, a shape and a background. Colours are
 * mixed by lightness, chroma and hue, so light and dark are planned instead of hoped for, and at the
 * end every text is measured against everything it can stand on.
 */
import { contrast, lowest, readableOn } from "./color";
import { backgroundSamples, baseBackground, buttonSurfaces, READABLE, readableAlternative, readableTheme, underButtons } from "./look";
import { fromLch, toLch } from "./oklch";
import type { PatternKind } from "./patterns";
import { cloneTheme, sameLook } from "./themes";
import type { AvatarShape, Background, ButtonShape, ButtonStyle, Theme } from "./types";

export interface Look {
  theme: Theme;
  avatarShape: AvatarShape;
}

/** What should stay as it is. */
export interface Locks {
  type?: boolean;
  colours?: boolean;
  shapes?: boolean;
  background?: boolean;
}

/** Numbers that look like chance but are the same for the same seed. */
function dice(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (low: number, high: number) => low + next() * (high - low);
  /** One of the entries; the number behind each says how often it comes up. */
  const pick = <T>(list: readonly (readonly [T, number])[]): T => {
    let left = next() * list.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [one, weight] of list) {
      left -= weight;
      if (left <= 0) return one;
    }
    return list[list.length - 1][0];
  };
  return { next, between, pick, one: <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(next() * list.length))] };
}
type Dice = ReturnType<typeof dice>;

/** Typefaces that suit each other: headings, running text, how large the name is. */
const PAIRS: readonly (readonly [heading: string, body: string, scale: number, size?: Theme["fonts"]["size"]])[] = [
  ["bagel-fat-one", "nunito", 2.5],
  ["bagel-fat-one", "rethink-sans", 2.4],
  ["shrikhand", "rethink-sans", 2.5],
  ["shrikhand", "outfit", 2.4],
  ["syne", "inter", 2],
  ["syne", "space-grotesk", 1.9],
  ["bebas-neue", "space-grotesk", 3.2, "lg"],
  ["bebas-neue", "manrope", 3.1],
  ["pixelify-sans", "jetbrains-mono", 2.5, "sm"],
  ["pixelify-sans", "space-grotesk", 2.4],
  ["caveat", "inter", 3],
  ["caveat", "nunito", 3.1],
  ["fraunces", "manrope", 2.4],
  ["fraunces", "inter", 2.3],
  ["playfair-display", "lora", 2.3],
  ["playfair-display", "outfit", 2.4],
  ["dm-serif-display", "manrope", 2.5],
  ["dm-serif-display", "rethink-sans", 2.4],
  ["outfit", "outfit", 2.2],
  ["nunito", "nunito", 2.2],
  ["space-grotesk", "jetbrains-mono", 2.1, "sm"],
  ["rethink-sans", "rethink-sans", 2.3],
  ["lora", "inter", 2.1],
  ["jetbrains-mono", "inter", 1.8],
  ["manrope", "manrope", 2.1],
];

interface Palette {
  ground: string;
  /** The second colour of a pattern, close to the ground. */
  ink: string;
  /** Where a gradient ends. */
  far: string;
  text: string;
  accent: string;
  button: string;
  shadow: string;
}

/** Orange and yellow turn into brown and olive when they get darker. There the hue moves on to red or green. */
function clear(l: number, c: number, h: number): string {
  const hue = ((h % 360) + 360) % 360;
  if (l < 0.6 && hue > 32 && hue < 100) return fromLch([l, c, 24]);
  if (l < 0.74 && hue > 62 && hue < 132) return fromLch([l, c, hue < 100 ? 44 : 146]);
  return fromLch([l, c, hue]);
}

/** How different two colours look: 0 is the same, above 0.12 nobody mixes them up. */
function apart(a: string, b: string): number {
  const [l, c, h] = toLch(a);
  const [m, d, i] = toLch(b);
  return Math.hypot(l - m, c * Math.cos((h * Math.PI) / 180) - d * Math.cos((i * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180) - d * Math.sin((i * Math.PI) / 180));
}

/** The same hue, lighter or darker, until it stands out from everything behind it by this much. */
function standOut(colour: string, grounds: readonly string[], least: number): string {
  const [l, c, h] = toLch(colour);
  const dark = lowest("#ffffff", grounds) > lowest("#000000", grounds);
  for (let step = 0; step <= 24; step++) {
    // The nearest shade, whichever way it lies: a pale colour on a bright page would turn grey on its way to a darker one.
    for (const way of dark ? [0.03, -0.03] : [-0.03, 0.03]) {
      const next = clear(l + way * step, c, h);
      if (lowest(next, grounds) >= least) return next;
    }
  }
  return dark ? "#ffffff" : "#111111";
}

function mixPalette(roll: Dice): Palette {
  const hue = roll.between(0, 360);
  const turn = roll.pick([[180, 3], [150, 2], [210, 2], [120, 2], [240, 2], [40, 1.5], [-40, 1.5], [70, 1]] as const);
  const second = hue + turn + roll.between(-12, 12);
  const third = hue + turn / 2 + roll.between(-15, 15);
  /** Yellow is only yellow when it is light. */
  const yellow = (h: number) => Math.max(0, 1 - Math.abs(((((h - 100) % 360) + 540) % 360) - 180) / 40);
  const drift = roll.between(25, 60) * (roll.next() < 0.5 ? -1 : 1);
  switch (roll.pick([["candy", 34], ["vivid", 26], ["deep", 22], ["white", 14]] as const)) {
    case "candy": {
      const l = roll.between(0.87, 0.93) + yellow(hue) * 0.03;
      const c = roll.between(0.055, 0.1) + yellow(hue) * 0.05;
      const dark = roll.one([hue, second]);
      return {
        ground: fromLch([l, c, hue]),
        ink: fromLch([l - roll.between(0.045, 0.085), c + 0.03, hue + roll.between(-14, 14)]),
        far: fromLch([l - 0.02, c + 0.02, hue + drift]),
        text: fromLch([roll.between(0.24, 0.3), roll.between(0.06, 0.1), dark]),
        accent: clear(roll.between(0.52, 0.66), roll.between(0.19, 0.25), second),
        button: roll.pick([["#ffffff", 3], [fromLch([0.27, 0.09, dark]), 2], [clear(0.58, 0.21, third), 2], [fromLch([0.82, 0.15, third]), 1]] as const),
        shadow: fromLch([0.27, 0.09, dark]),
      };
    }
    case "vivid": {
      const l = roll.between(0.71, 0.8) + yellow(hue) * 0.08;
      const c = roll.between(0.13, 0.19);
      return {
        ground: fromLch([l, c, hue]),
        ink: fromLch([l + roll.pick([[0.055, 1], [-0.05, 1]] as const), c, hue + roll.between(-10, 10)]),
        far: fromLch([l + 0.03, c, hue + drift]),
        text: fromLch([roll.between(0.19, 0.24), roll.between(0.05, 0.09), roll.one([hue, second])]),
        // A light highlight glows on orange and pink, and disappears on yellow.
        accent: roll.next() < 0.6 && l < 0.79 ? fromLch([0.95, 0.12, second]) : clear(0.45, 0.2, second),
        button: roll.pick([[fromLch([0.22, 0.08, second]), 3], ["#ffffff", 3], [fromLch([0.93, 0.08, third]), 2]] as const),
        shadow: fromLch([0.22, 0.08, second]),
      };
    }
    case "deep": {
      const l = roll.between(0.2, 0.3);
      const c = roll.between(0.05, 0.11);
      const bright = fromLch([roll.between(0.8, 0.88), roll.between(0.13, 0.18), second]);
      return {
        ground: fromLch([l, c, hue]),
        ink: fromLch([l + roll.between(0.055, 0.085), c + 0.015, hue + roll.between(-12, 12)]),
        far: fromLch([l + 0.05, c + 0.02, hue + drift]),
        text: fromLch([0.955, 0.03, roll.one([hue, second])]),
        accent: bright,
        button: roll.pick([[bright, 2], [fromLch([0.95, 0.04, second]), 2], [fromLch([0.76, 0.15, third]), 2]] as const),
        shadow: roll.one([fromLch([0.68, 0.2, third]), fromLch([0.12, 0.03, hue])]),
      };
    }
    default: {
      const dark = fromLch([0.22, 0.05, hue]);
      return {
        ground: roll.one(["#ffffff", fromLch([0.985, 0.012, hue])]),
        ink: fromLch([0.92, 0.06, hue]),
        far: fromLch([0.92, 0.08, hue + drift]),
        text: dark,
        accent: clear(0.56, 0.23, second),
        button: roll.pick([[dark, 3], [clear(0.55, 0.22, hue), 2], [fromLch([0.87, 0.13, second]), 2]] as const),
        shadow: roll.one([dark, clear(0.6, 0.22, second)]),
      };
    }
  }
}

/** The colours a page already wears, as a palette to go on with. */
function palette(theme: Theme): Palette {
  const ground = baseBackground(theme);
  const { background: b, colors: c } = theme;
  const [l, chroma, hue] = toLch(ground);
  const dark = contrast(ground, "#ffffff") > contrast(ground, "#000000");
  return {
    ground,
    ink: b.type === "pattern" ? b.pattern.ink : fromLch([l + (dark ? 0.07 : -0.065), chroma + 0.02, hue]),
    far: b.type === "gradient" ? b.gradient.to : fromLch([l, chroma + 0.02, hue + 35]),
    text: c.text,
    accent: c.accent,
    button: c.buttonBg,
    shadow: c.shadow,
  };
}

function ground(roll: Dice, colours: Palette, before: Background, heading: string): Background {
  const plain = { ...before, sheet: false, color: colours.ground, pattern: { ...before.pattern, ink: colours.ink }, gradient: { ...before.gradient, from: colours.ground, via: null, to: colours.far } };
  const type = roll.pick([["pattern", 50], ["gradient", 24], ["color", 26]] as const);
  const sheet = roll.next() < 0.22;
  if (type === "gradient") return { ...plain, type, gradient: { kind: roll.pick([["linear", 4], ["radial", 1]] as const), angle: roll.one([135, 155, 180, 200, 225]), from: colours.ground, via: null, to: colours.far } };
  if (type === "color") return { ...plain, type };
  const kind = roll.pick<PatternKind>([
    ["dots", 3],
    ["gingham", 2.5],
    ["checks", 2],
    ["stripes", 2.5],
    ["lines", heading === "caveat" ? 5 : 1],
    ["grid", heading === "pixelify-sans" || heading === "jetbrains-mono" ? 6 : 1.5],
    ["waves", 2],
    ["scallops", 2],
    ["stars", 2],
    ["hearts", 1.5],
    ["flowers", 2],
    ["confetti", 2],
  ]);
  const size = Math.round(roll.between(...(({ dots: [22, 44], gingham: [32, 64], checks: [36, 88], stripes: [28, 80], lines: [26, 34], grid: [22, 40] }[kind as string] as [number, number] | undefined) ?? [40, 68])));
  return { ...plain, type, sheet, pattern: { kind, ink: colours.ink, size } };
}

/** The label for a button of this colour: first in one of the page's own colours. */
const label = (button: string, own: readonly string[]) => own.find((one) => contrast(one, button) >= 5) ?? readableOn(button);

/** A line has to differ this much from the page to be seen. */
const LINE = 1.5;
const isHollow = (style: ButtonStyle) => style === "outline" || style === "soft";
/** Whether a filling can be told from everything that lies behind it. */
const stands = (colour: string, grounds: readonly string[]) => grounds.every((one) => apart(colour, one) > 0.09);

/** Whether people see that there is a button: by its line or veil, by its filling, or by what is around that. */
function buttonShows(theme: Theme): boolean {
  const { button, colors } = theme;
  const grounds = underButtons(theme);
  if (isHollow(button.style)) return lowest(colors.buttonBg, grounds) >= LINE;
  return stands(colors.buttonBg, grounds) || (button.style === "shadow" && lowest(colors.shadow, grounds) >= LINE) || (button.style === "sticker" && stands("#ffffff", grounds));
}

/** The look that belongs to this number. The same number always gives the same look. */
export function remix(seed: number, current: Look, locks: Locks = {}): Look {
  const roll = dice(seed);
  const before = cloneTheme(current.theme);

  // Everything is rolled, also what is locked. So a lock does not change what the other parts become.
  const fresh = mixPalette(roll);
  const colours = { ...(locks.colours ? palette(before) : fresh) };
  const [heading, body, scale, size = "md"] = roll.one(PAIRS);
  const fonts = locks.type ? before.fonts : { heading, body, size, scale };
  const style = roll.pick<ButtonStyle>([["fill", 34], ["sticker", 20], ["shadow", 18], ["outline", 15], ["soft", 13]]);
  const shape = roll.pick<ButtonShape>([
    ["pill", fonts.heading === "pixelify-sans" ? 0 : 30],
    ["rounded", 20],
    ["square", fonts.heading === "pixelify-sans" ? 60 : 15],
    ["leaf", 12],
    ["bubble", 12],
    ["wobble", fonts.heading === "caveat" ? 40 : 9],
  ]);
  const avatarShape = roll.pick<AvatarShape>([["circle", 22], ["flower", 20], ["arch", 16], ["burst", 12], ["blob", 14], ["rounded", 10], ["square", 6]]);
  const behind = ground(roll, colours, before.background, fonts.heading);
  const gap = roll.one([10, 12, 14, 16, 18]);

  /** What is locked goes into the new look letter by letter. */
  const make = (background: Background, kind: ButtonStyle, colors: Theme["colors"]): Theme => ({
    preset: "remix",
    background: locks.background ? before.background : background,
    colors: locks.colours ? before.colors : colors,
    button: locks.shapes ? before.button : { style: kind, shape },
    fonts,
    spacing: { ...before.spacing, gap: locks.shapes ? before.spacing.gap : gap },
    animation: before.animation,
    // The small things of the classic design are a matter of type and colours.
    ...(before.classic && (locks.type || locks.colours) ? { classic: true } : {}),
  });
  const done = (theme: Theme): Look => ({ theme, avatarShape: locks.shapes ? current.avatarShape : avatarShape });

  if (locks.colours) {
    // No colour may give way here. So the ground and the buttons are chosen by whether everything can be read as well as before.
    const texts = (theme: Theme) => lowest(theme.colors.text, backgroundSamples(theme));
    const labels = (theme: Theme) => lowest(theme.colors.buttonText, buttonSurfaces(theme));
    const [least, leastLabel] = [Math.min(READABLE, texts(before)), Math.min(READABLE, labels(before))];
    const grounds: Background[] = [behind, { ...behind, type: "color", sheet: false }, before.background];
    const kinds = new Set<ButtonStyle>([style, "fill", "sticker", "shadow", "outline", "soft"]);
    const tries = grounds.flatMap((one) => [...kinds].map((kind) => make(one, kind, before.colors)));
    return done(tries.find((one) => texts(one) >= least && labels(one) >= leastLabel && buttonShows(one)) ?? make(before.background, before.button.style, before.colors));
  }

  const page = make(behind, style, before.colors);
  const samples = backgroundSamples(page);
  const grounds = underButtons(page);
  let { text } = colours;
  if (locks.background) {
    // New colours on the old ground: a light text for a dark page would only turn grey on a light one.
    if (lowest(text, samples) < 7) text = fromLch(lowest("#ffffff", samples) > lowest("#000000", samples) ? [0.96, 0.03, toLch(text)[2]] : [0.25, 0.08, toLch(text)[2]]);
    text = readableAlternative(text, samples) ?? (lowest("#ffffff", samples) > lowest("#000000", samples) ? "#ffffff" : "#000000");
  }
  const accent = standOut(colours.accent, grounds, LINE);
  const shadow = lowest(colours.shadow, grounds) < LINE ? text : colours.shadow;
  const dressed = (kind: ButtonStyle): Theme => {
    // Buttons without a filling show their colour as a line or a veil. Of the others one may be highlighted: it has to look different from them, and all of them from the page.
    const buttonBg = kind === "outline" ? text : kind === "soft" ? accent : ([colours.button, "#ffffff", text].find((one) => stands(one, grounds) && apart(one, accent) > 0.14) ?? text);
    return make(behind, kind, { text, accent, buttonBg, buttonText: isHollow(kind) ? text : label(buttonBg, [text, colours.ground, "#ffffff"]), shadow });
  };
  const wanted = locks.shapes ? before.button.style : style;
  if (!locks.background) return done(readableTheme(dressed(wanted)));
  const theme = dressed(wanted);
  const surfaces = buttonSurfaces(theme);
  const buttonText = readableAlternative(theme.colors.buttonText, surfaces);
  if (!buttonText && !locks.shapes) return done(dressed("fill"));
  return done({ ...theme, colors: { ...theme.colors, buttonText: buttonText ?? (lowest("#ffffff", surfaces) > lowest("#000000", surfaces) ? "#ffffff" : "#000000") } });
}

const hueOf = (theme: Theme) => toLch(baseBackground(theme));

/** Like remix, but never a look that could be taken for the one before. */
export function surprise(seed: number, current: Look, locks: Locks = {}): Look {
  const [l, c, h] = hueOf(current.theme);
  let other: Look | null = null;
  for (let more = 0; more < 24; more++) {
    const look = remix((seed + more * 7919) >>> 0, current, locks);
    if (sameLook(look.theme, current.theme) && look.avatarShape === current.avatarShape) continue;
    const [nextL, nextC, nextH] = hueOf(look.theme);
    const turned = Math.abs((((nextH - h) % 360) + 540) % 360 - 180);
    const colours = locks.colours || locks.background || Math.abs(nextL - l) > 0.25 || (turned > 45 && Math.max(c, nextC) > 0.03);
    if (colours && (locks.type || look.theme.fonts.heading !== current.theme.fonts.heading)) return look;
    other ??= look;
  }
  return other ?? remix(seed, current, locks);
}
