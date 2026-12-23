import { describe, expect, it } from "vitest";
import { buttonContrast, repaired, textContrast } from "./checks";
import { contrast, fixContrast, lowest, mix, readableOn, toRgb } from "./color";
import { backgroundSamples, buttonFill, buttonSurfaces, cardFill, mutedText, readableAlternative, underButtons } from "./look";
import { fromLch, toLch } from "./oklch";
import { PATTERNS, patternCss, patternPicture, patternSurfaces } from "./patterns";
import { type Locks, type Look, remix, surprise } from "./remix";
import { STICKERS, stickerSvg, wordSize, wordWidth } from "./stickers";
import { cloneTheme, DEFAULT_THEME, sameLook, THEMES, wear } from "./themes";
import type { Theme } from "./types";

/** Every text of a look with the lowest contrast it has anywhere. */
function texts(theme: Theme): Record<string, number> {
  const quiet = mutedText(theme);
  const alpha = Number(/,([\d.]+)\)$/.exec(quiet)?.[1] ?? 1);
  // A card on the page, and another one on that card.
  const [r, g, b, a] = (cardFill(theme).match(/[\d.]+/g) ?? []).map(Number);
  const card = `#${[r, g, b].map((one) => one.toString(16).padStart(2, "0")).join("")}`;
  const once = backgroundSamples(theme).map((one) => mix(one, card, a));
  return {
    card: lowest(theme.colors.text, [...once, ...once.map((one) => mix(one, card, a))]),
    text: lowest(theme.colors.text, backgroundSamples(theme)),
    quiet: Math.min(...backgroundSamples(theme).map((one) => contrast(quiet.startsWith("#") ? quiet : mix(one, theme.colors.text, alpha), one))),
    button: lowest(theme.colors.buttonText, buttonSurfaces(theme)),
    highlight: contrast(readableOn(theme.colors.accent), theme.colors.accent),
  };
}
const worst = (theme: Theme) => Math.min(...Object.values(texts(theme)));
const start: Look = { theme: DEFAULT_THEME, avatarShape: "circle" };

describe("the twelve themes", () => {
  it.each(THEMES.map((one) => [one.name, one.theme] as const))("%s can be read", (_, theme) => {
    for (const [what, ratio] of Object.entries(texts(theme))) expect(ratio, what).toBeGreaterThanOrEqual(4.5);
  });

  it("are twelve different ones", () => {
    expect(THEMES).toHaveLength(12);
    expect(new Set(THEMES.map((one) => one.theme.fonts.heading)).size).toBe(12);
    for (const one of THEMES) for (const other of THEMES) expect(sameLook(one.theme, other.theme)).toBe(one === other);
  });

  it("change the look, not the width and not the picture that was chosen", () => {
    const mine = { ...cloneTheme(DEFAULT_THEME), spacing: { ...DEFAULT_THEME.spacing, width: 700 } };
    mine.background.imageId = "photo";
    const next = wear(mine, THEMES[3].theme);
    expect(next.spacing.width).toBe(700);
    expect(next.background.imageId).toBe("photo");
    expect(sameLook(next, THEMES[3].theme)).toBe(true);
    // The theme itself must not change with the page that wears it.
    next.background.gradient.from = "#000000";
    expect(THEMES[3].theme.background.gradient.from).not.toBe("#000000");
  });
});

describe("remix", () => {
  it("can be read, two thousand times in a row", () => {
    for (let seed = 0; seed < 2000; seed++) {
      const { theme } = remix(seed * 2654435761, start);
      if (worst(theme) < 4.5) throw new Error(`Seed ${seed}: ${JSON.stringify(texts(theme))} ${JSON.stringify(theme)}`);
    }
  });

  it("gives the same look for the same number, and many different ones otherwise", () => {
    expect(remix(42, start)).toEqual(remix(42, start));
    const looks = Array.from({ length: 200 }, (_, seed) => remix(seed, start));
    expect(new Set(looks.map((one) => one.theme.fonts.heading)).size).toBeGreaterThan(10);
    expect(new Set(looks.map((one) => one.theme.button.shape)).size).toBe(6);
    expect(new Set(looks.map((one) => one.theme.button.style)).size).toBe(5);
    expect(new Set(looks.map((one) => one.theme.background.color)).size).toBeGreaterThan(180);
  });

  it("leaves alone what is locked, and is readable then too", () => {
    const mine: Look = { theme: cloneTheme(THEMES[5].theme), avatarShape: "arch" };
    for (let seed = 0; seed < 300; seed++) {
      expect(remix(seed, mine, { type: true }).theme.fonts).toEqual(mine.theme.fonts);
      const shapes = remix(seed, mine, { shapes: true });
      expect(shapes.theme.button).toEqual(mine.theme.button);
      expect(shapes.avatarShape).toBe("arch");
      const back = remix(seed, mine, { background: true }).theme;
      expect(back.background).toMatchObject({ type: "pattern", color: "#f7fbff", pattern: { kind: "lines" } });
      expect(worst(back)).toBeGreaterThanOrEqual(4.5);
      const colours = remix(seed, mine, { colours: true }).theme;
      expect(colours.colors.accent).toBe(mine.theme.colors.accent);
      expect(worst(colours)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps a locked part to the letter, on every theme", () => {
    for (const { theme } of THEMES) {
      const mine: Look = { theme: cloneTheme(theme), avatarShape: "arch" };
      for (let seed = 0; seed < 80; seed++) {
        expect(remix(seed, mine, { colours: true }).theme.colors).toEqual(theme.colors);
        expect(remix(seed, mine, { background: true }).theme.background).toEqual(theme.background);
        const two = remix(seed, mine, { colours: true, shapes: true });
        expect([two.theme.colors, two.theme.button, two.theme.spacing.gap, two.avatarShape]).toEqual([theme.colors, theme.button, theme.spacing.gap, "arch"]);
        const three = remix(seed, mine, { colours: true, background: true, type: true }).theme;
        expect([three.colors, three.background, three.fonts]).toEqual([theme.colors, theme.background, theme.fonts]);
      }
    }
  });

  it("leaves a locked photo with its veil alone", () => {
    const theme = cloneTheme(THEMES[2].theme);
    theme.background = { ...theme.background, type: "image", imageId: "photo", overlay: "#301020", overlayOpacity: 45, blur: 6 };
    for (let seed = 0; seed < 200; seed++) expect(remix(seed, { theme, avatarShape: "circle" }, { background: true }).theme.background).toEqual(theme.background);
  });

  it("gives buttons that can be seen and read, with every lock", () => {
    const far = (a: string, b: string) => Math.hypot(...toRgb(a).map((one, at) => one - toRgb(b)[at]));
    /** Everything a button can lie on. Between the squares of a pattern it lies on the ground. */
    const grounds = (theme: Theme) => (theme.background.type === "pattern" ? [theme.background.color] : backgroundSamples(theme));
    const seen = ({ button, colors, ...theme }: Theme) => {
      const under = grounds({ button, colors, ...theme });
      if (button.style === "outline" || button.style === "soft") return lowest(colors.buttonBg, under) >= 1.5;
      const edge = button.style === "shadow" ? colors.shadow : button.style === "sticker" ? "#ffffff" : colors.buttonBg;
      return under.every((one) => far(colors.buttonBg, one) > 24 || far(edge, one) > 24);
    };
    const sets: Locks[] = [{}, { colours: true }, { background: true }, { type: true }, { shapes: true }, { colours: true, background: true }, { colours: true, shapes: true }, { background: true, shapes: true }];
    for (const { name, theme } of THEMES) {
      const mine: Look = { theme: cloneTheme(theme), avatarShape: "circle" };
      expect(seen(theme), name).toBe(true);
      for (const locks of sets) for (let seed = 0; seed < 60; seed++) {
        const next = remix(seed, mine, locks).theme;
        if (!seen(next) || worst(next) < 4.5) throw new Error(`${name}, seed ${seed}, ${JSON.stringify(locks)}: ${JSON.stringify(texts(next))} ${JSON.stringify(next)}`);
      }
    }
  });

  it("changes something at every press as long as one part is free", () => {
    const keys = ["type", "colours", "shapes", "background"] as const;
    for (const free of keys) {
      const locks = Object.fromEntries(keys.map((key) => [key, key !== free]));
      let look: Look = { theme: cloneTheme(THEMES[1].theme), avatarShape: "circle" };
      for (let seed = 1; seed < 60; seed++) {
        const next = surprise(seed * 31, look, locks);
        expect(sameLook(next.theme, look.theme) && next.avatarShape === look.avatarShape, `${free} ${seed}`).toBe(false);
        look = next;
      }
    }
  });

  it("never hands back what one could take for the look before", () => {
    let look = start;
    for (let seed = 1; seed < 100; seed++) {
      const next = surprise(seed * 97, look);
      expect(next.theme.fonts.heading === look.theme.fonts.heading && next.theme.background.color === look.theme.background.color).toBe(false);
      look = next;
    }
  });
});

describe("the accent of a new look", () => {
  const outfits = [DEFAULT_THEME, ...THEMES.map((one) => one.theme)];
  // Pale colours on bright gradients: once they were hard to see there, and later grey.
  const pale = [795, 1267, 2378, 3075, 3441, 3730, 4597, 5652, 5980];

  it("can be told from the page, and is no grey", () => {
    for (const at of [...pale, ...Array.from({ length: 600 }, (_, one) => one)]) {
      const { theme } = remix(at * 101 + 3, { theme: outfits[at % outfits.length], avatarShape: "circle" });
      const { accent } = theme.colors;
      expect(lowest(accent, underButtons(theme)), `look ${at}: ${accent}`).toBeGreaterThanOrEqual(1.5);
      const [lightness, chroma] = toLch(accent);
      expect(chroma >= 0.045 || lightness >= 0.9 || lightness <= 0.35, `look ${at}: ${accent}`).toBe(true);
    }
  });
});

describe("contrast", () => {
  it("finds a colour for every surface, or says that there is none", () => {
    for (let grey = 0; grey <= 255; grey += 5) {
      const surface = `#${grey.toString(16).padStart(2, "0").repeat(3)}`;
      expect(contrast(readableOn(surface), surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(fixContrast(surface, surface), surface)).toBeGreaterThanOrEqual(4.5);
    }
    expect(readableAlternative("#888888", ["#000000", "#ffffff"])).toBeNull();
    expect(readableAlternative("#111111", ["#ffffff"])).toBe("#111111");
  });

  it("looks between the ends of a gradient and at the lines of a pattern", () => {
    const theme = cloneTheme(DEFAULT_THEME);
    theme.background = { ...theme.background, type: "gradient", gradient: { kind: "linear", angle: 90, from: "#ffffff", via: null, to: "#000000" } };
    expect(textContrast(theme).pass).toBe(false);
    expect(textContrast(theme).suggestion).toBeNull();
    // No text colour helps there, so the repair moves the background too.
    expect(textContrast(repaired(theme, "text")).pass).toBe(true);
    const striped = { ...theme, background: { ...theme.background, type: "pattern" as const, color: "#ffffff", pattern: { kind: "stripes" as const, ink: "#3a0f2b", size: 40 } } };
    expect(textContrast(striped).pass).toBe(false);
    expect(textContrast({ ...striped, background: { ...striped.background, sheet: true } }).pass).toBe(true);
  });

  it("repairs a button without touching the rest", () => {
    const theme = cloneTheme(DEFAULT_THEME);
    theme.colors.buttonText = "#dddddd";
    expect(buttonContrast(theme).pass).toBe(false);
    const after = repaired(theme, "button");
    expect(buttonContrast(after).pass).toBe(true);
    expect({ ...after.colors, buttonText: "" }).toEqual({ ...theme.colors, buttonText: "" });
  });

  it("fills hollow buttons on a pattern, so that nothing runs through their labels", () => {
    const on = (type: Theme["background"]["type"]): Theme => ({ ...DEFAULT_THEME, background: { ...DEFAULT_THEME.background, type }, button: { style: "outline", shape: "pill" } });
    expect(buttonFill(on("pattern"))).toBe(DEFAULT_THEME.background.color);
    expect(buttonFill(on("gradient"))).toBeNull();
  });

  it("calms a pattern below the texts of a card", () => {
    const alpha = (theme: Theme) => Number(/,([\d.]+)\)$/.exec(cardFill(theme))?.[1]);
    const picnic = cloneTheme(DEFAULT_THEME);
    expect(picnic.background.type).toBe("pattern");
    expect(alpha(picnic)).toBeGreaterThan(0.7);
    expect(alpha({ ...picnic, background: { ...picnic.background, type: "color" } })).toBeLessThan(0.6);
    // A grey text on white, just readable: the card must not take away what little there is.
    const pale: Theme = { ...picnic, background: { ...picnic.background, type: "color", color: "#ffffff" }, colors: { ...picnic.colors, text: "#767676" } };
    expect(cardFill(pale)).toBe("rgba(255,255,255,0.4)");
  });

  it("goes to lightness, chroma and hue and back", () => {
    for (const hex of ["#c2105f", "#cdef45", "#8fd3ff", "#3a0f2b", "#ffffff", "#000000"]) expect(fromLch(toLch(hex))).toBe(hex);
    // Out of what a screen can show: the hue stays, the chroma gives way.
    expect(Math.abs(toLch(fromLch([0.6, 0.4, 150]))[2] - 150)).toBeLessThan(3);
  });
});

describe("patterns and stickers", () => {
  it("draws every pattern without asking anybody for a file", () => {
    for (const kind of PATTERNS) {
      expect(patternCss(kind, "#ffffff", "#8fd3ff", 40)).not.toMatch(/https?:(?!\/\/www\.w3\.org)/);
      expect(patternPicture(kind, "#ffffff", "#8fd3ff", 40, 100, 100)).toMatch(/^<svg/);
      expect(patternSurfaces(kind, "#ffffff", "#8fd3ff")).toContain("#ffffff");
    }
  });

  it("draws every sticker as clean SVG with one name of its own", () => {
    expect(new Set(STICKERS.map((art) => art.id)).size).toBe(STICKERS.length);
    for (const art of STICKERS) {
      const svg = stickerSvg(art, { colour: "#112233" });
      expect(svg, art.id).toMatch(/^<svg [^>]*>.*<\/svg>$/);
      expect(svg, art.id).not.toMatch(/NaN|undefined|\sid=|url\(/);
      expect(svg.includes("#fff")).toBe(art.group !== "shapes" || svg.includes("#ffffff"));
    }
  });

  it("writes any word so that it fits, and never as code", () => {
    const burst = STICKERS.find((art) => art.id === "burst")!;
    for (const text of ["I", "New", "Ausverkauft", "WWWWWWWWWWWWWWWW", "新しいステッカーです"]) expect(wordSize(burst, text) * wordWidth(text)).toBeLessThanOrEqual(burst.word!.width + 1);
    expect(stickerSvg(burst, { text: "<b>&" })).toContain("&lt;b&gt;&amp;");
    // Some typefaces are a quarter wider than others.
    const banner = STICKERS.find((art) => art.id === "banner")!;
    expect(wordSize(banner, "This week", 1.25) * wordWidth("This week") * 1.25).toBeLessThanOrEqual(banner.word!.width + 1);
    expect(stickerSvg(banner, { text: "This week", wide: 1.25 })).toContain(`font-size="${wordSize(banner, "This week", 1.25)}"`);
    expect(wordSize(banner, "This week", 0.7)).toBe(wordSize(banner, "This week"));
  });
});
