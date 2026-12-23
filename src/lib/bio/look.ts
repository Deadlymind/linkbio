/** What a theme means in colours: what lies behind the texts, and whether they can be read there. */
import { contrast, fixContrast, lowest, mix, rgba } from "./color";
import { patternSurfaces } from "./patterns";
import { getArt, paints } from "./stickers";
import type { PageDoc, Sticker, Theme } from "./types";

/** How much of its colour a "soft" button shows. */
export const SOFT = 0.18;
/** The least contrast of running text (WCAG AA). */
export const READABLE = 4.5;

/** The one colour that stands for the page's background, for the browser's own bars. */
export function baseBackground(theme: Theme): string {
  const b = theme.background;
  if (b.type === "gradient") return b.gradient.via ?? mix(b.gradient.from, b.gradient.to, 0.5);
  if (b.type === "image") return mix("#808080", b.overlay, b.overlayOpacity / 100);
  return b.color;
}

/** Every colour the background can take behind the texts, the hardest ones included. */
export function backgroundSamples(theme: Theme): string[] {
  const b = theme.background;
  if (b.sheet || b.type === "color") return [b.color];
  if (b.type === "gradient") {
    const stops = [b.gradient.from, ...(b.gradient.via ? [b.gradient.via] : []), b.gradient.to];
    // Between two stops the colour can be harder to read on than at either of them.
    return stops.flatMap((stop, at) => (at ? [mix(stops[at - 1], stop, 0.25), mix(stops[at - 1], stop, 0.5), mix(stops[at - 1], stop, 0.75), stop] : [stop]));
  }
  if (b.type === "pattern") return patternSurfaces(b.pattern.kind, b.color, b.pattern.ink);
  if (b.type === "image") {
    const amount = b.overlayOpacity / 100;
    return [mix("#000000", b.overlay, amount), mix("#ffffff", b.overlay, amount)];
  }
  return [b.color];
}

/**
 * What lies directly under the buttons. A pattern would run through their labels, so there hollow
 * buttons are filled with its ground.
 */
export const underButtons = (theme: Theme): string[] => (theme.background.type === "pattern" ? [theme.background.color] : backgroundSamples(theme));

/** The filling of the buttons, or null when the background shines through. */
export function buttonFill(theme: Theme): string | null {
  const { style } = theme.button;
  if (style !== "outline" && style !== "soft") return theme.colors.buttonBg;
  const under = underButtons(theme);
  if (under.length > 1) return null;
  return style === "soft" ? mix(under[0], theme.colors.buttonBg, SOFT) : under[0];
}

/** What a button's label stands on, for each colour of the background. */
export function buttonSurfaces(theme: Theme): string[] {
  const { style } = theme.button;
  if (style === "soft") return underButtons(theme).map((one) => mix(one, theme.colors.buttonBg, SOFT));
  if (style === "outline") return underButtons(theme);
  return [theme.colors.buttonBg];
}

/**
 * What cards are filled with: lighter than a light page, with a little light on a dark one. On a
 * pattern they are nearly solid, so that it does not run through their texts. A filling that would
 * make a text harder to read than it may be gives way to one that makes it easier.
 */
export function cardFill(theme: Theme): string {
  const under = backgroundSamples(theme);
  const { text } = theme.colors;
  const dark = lowest("#ffffff", under) > lowest("#000000", under);
  const white = !dark && under.every((one) => contrast(one, "#ffffff") < 1.12);
  const solid = theme.background.type === "pattern" && !theme.background.sheet;
  const [colour, alpha] = dark || white ? [solid ? mix(theme.background.color, text, 0.1) : text, solid ? 0.9 : dark ? 0.09 : 0.05] : ["#ffffff", solid ? 0.76 : 0.5];
  // Cards may lie on cards.
  const once = under.map((one) => mix(one, colour, alpha));
  const twice = once.map((one) => mix(one, colour, alpha));
  return lowest(text, [...once, ...twice]) >= READABLE ? rgba(colour, alpha) : rgba(dark ? "#000000" : "#ffffff", 0.4);
}

/** The quieter text colour, only as pale as it can be and still be read. `shapes` are colours that lie behind texts as well. */
export function mutedText(theme: Theme, shapes: readonly string[] = []): string {
  const surfaces = [...backgroundSamples(theme), ...shapes];
  const { text } = theme.colors;
  // A little more than needed: screens round what they mix.
  for (let percent = 74; percent < 100; percent += 4) if (surfaces.every((one) => contrast(mix(one, text, percent / 100), one) >= READABLE + 0.06)) return rgba(text, percent / 100);
  return text;
}

/** The drawings that lie behind texts: they are a part of what these stand on. */
export const underTexts = (doc: Pick<PageDoc, "stickers" | "blocks">): Sticker[] =>
  doc.stickers.filter((one) => {
    if (!one.behind || !one.art || one.size < 80) return false;
    // As large as this it reaches over to the parts above and below.
    if (one.on === "profile" || one.size >= 200) return true;
    const on = doc.blocks.find((block) => block.id === one.on);
    return Boolean(on?.visible && (on.type === "header" || on.type === "text"));
  });

/** The colours a drawing shows on its whole body. A chessboard has two of them. */
export function bodyColours(one: Pick<Sticker, "art" | "colour" | "second">): string[] {
  const art = one.art ? getArt(one.art) : undefined;
  if (!art) return [];
  const colours = paints(art, one.colour, one.second);
  return art.group === "shapes" && art.body.some(({ paint }) => paint === "2") ? [colours["1"], colours["2"]] : [colours["1"]];
}

/** A colour close to `fg` that can be read on every one of the surfaces, or null when no single colour can. */
export function readableAlternative(fg: string, surfaces: readonly string[], target = READABLE): string | null {
  if (lowest(fg, surfaces) >= target) return fg;
  const pole = lowest("#000000", surfaces) >= lowest("#ffffff", surfaces) ? "#000000" : "#ffffff";
  if (lowest(pole, surfaces) < target) return null;
  for (let step = 1; step <= 40; step++) {
    const next = mix(fg, pole, step / 40);
    if (lowest(next, surfaces) >= target) return next;
  }
  return pole;
}

/**
 * The same theme with texts that can be read. Usually the text colour gives way. When the background
 * has light and dark places no colour reads on, those move towards each other.
 */
export function readableTheme(theme: Theme, target = READABLE): Theme {
  let next = theme;
  let text = readableAlternative(theme.colors.text, backgroundSamples(theme), target);
  if (!text) {
    const surfaces = backgroundSamples(theme);
    const dark = lowest("#ffffff", surfaces) >= lowest("#000000", surfaces);
    const pole = dark ? "#000000" : "#ffffff";
    const reach = (colour: string) => fixContrast(colour, dark ? "#ffffff" : "#000000", target + 1.5);
    const b = theme.background;
    next = {
      ...theme,
      background: {
        ...b,
        color: reach(b.color),
        pattern: { ...b.pattern, ink: reach(b.pattern.ink) },
        gradient: { ...b.gradient, from: reach(b.gradient.from), via: b.gradient.via && reach(b.gradient.via), to: reach(b.gradient.to) },
        // A photo keeps its colours, its veil gets thicker.
        ...(b.type === "image" ? { overlay: mix(b.overlay, pole, 0.8), overlayOpacity: Math.max(b.overlayOpacity, 62) } : {}),
      },
    };
    text = readableAlternative(theme.colors.text, backgroundSamples(next), target) ?? (dark ? "#ffffff" : "#000000");
  }
  next = { ...next, colors: { ...next.colors, text } };
  const label = readableAlternative(next.colors.buttonText, buttonSurfaces(next), target) ?? (lowest("#ffffff", buttonSurfaces(next)) >= lowest("#000000", buttonSurfaces(next)) ? "#ffffff" : "#000000");
  return { ...next, colors: { ...next.colors, buttonText: label } };
}
