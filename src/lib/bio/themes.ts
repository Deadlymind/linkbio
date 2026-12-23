import type { Background, Theme } from "./types";

export interface ThemePreset {
  id: string;
  name: string;
  blurb: string;
  theme: Theme;
}

type Some<T> = { [K in keyof T]?: T[K] extends object ? Partial<T[K]> : T[K] };

const BASE: Theme = {
  preset: "picnic",
  background: {
    type: "color",
    color: "#e2f3ff",
    pattern: { kind: "gingham", ink: "#8fd3ff", size: 44 },
    gradient: { kind: "linear", angle: 160, from: "#e2f3ff", via: null, to: "#ffc4dc" },
    imageId: null,
    overlay: "#000000",
    overlayOpacity: 35,
    blur: 0,
    sheet: false,
  },
  colors: { text: "#3a0f2b", accent: "#d3184b", buttonBg: "#ffffff", buttonText: "#3a0f2b", shadow: "#3a0f2b" },
  button: { style: "fill", shape: "pill" },
  fonts: { heading: "shrikhand", body: "rethink-sans", size: "md", scale: 2.5 },
  spacing: { gap: 14, width: 560, padding: 24 },
  animation: { entrance: "pop", hover: "tilt" },
};

function make(id: string, over: Some<Theme>): Theme {
  const background: Background = { ...BASE.background, ...over.background };
  return {
    preset: id,
    background: { ...background, pattern: { ...background.pattern }, gradient: { ...background.gradient } },
    colors: { ...BASE.colors, ...over.colors },
    button: { ...BASE.button, ...over.button },
    fonts: { ...BASE.fonts, ...over.fonts },
    spacing: { ...BASE.spacing, ...over.spacing },
    animation: { ...BASE.animation, ...over.animation },
  };
}

const plain = (color: string) => ({ type: "color" as const, color });
const pattern = (kind: Background["pattern"]["kind"], color: string, ink: string, size: number) => ({ type: "pattern" as const, color, pattern: { kind, ink, size } });
const gradient = (angle: number, from: string, via: string | null, to: string, color = from) => ({ type: "gradient" as const, color, gradient: { kind: "linear" as const, angle, from, via, to } });

/** Twelve looks, drawn for LinkBio. A test holds every text on every one of them to WCAG AA. */
export const THEMES: ThemePreset[] = [
  { id: "picnic", name: "Picnic", blurb: "Blue gingham, white buttons, cherry red", theme: make("picnic", { background: pattern("gingham", "#e2f3ff", "#8fd3ff", 44) }) },
  {
    id: "bubblegum",
    name: "Bubblegum",
    blurb: "Pink dots and very fat letters",
    theme: make("bubblegum", {
      background: pattern("dots", "#ffc4dc", "#ffaacb", 36),
      colors: { text: "#3a0f2b", accent: "#cdef45", buttonBg: "#c2105f", buttonText: "#ffffff", shadow: "#3a0f2b" },
      button: { style: "sticker", shape: "pill" },
      fonts: { heading: "bagel-fat-one", body: "nunito", scale: 2.5 },
      animation: { entrance: "pop", hover: "grow" },
    }),
  },
  {
    id: "tangerine",
    name: "Tangerine",
    blurb: "Seventies flowers and a soft serif",
    theme: make("tangerine", {
      background: pattern("flowers", "#ff8a3d", "#ffa05e", 52),
      colors: { text: "#30091f", accent: "#ffe14d", buttonBg: "#30091f", buttonText: "#ffe9d2", shadow: "#30091f" },
      button: { style: "fill", shape: "bubble" },
      fonts: { heading: "fraunces", body: "nunito", scale: 2.5 },
      animation: { entrance: "rise", hover: "tilt" },
    }),
  },
  {
    id: "sorbet",
    name: "Sorbet",
    blurb: "Peach melting into raspberry",
    theme: make("sorbet", {
      background: gradient(155, "#ffd6a5", "#ffb3a7", "#ff8fab", "#ffc2a8"),
      colors: { text: "#4a1230", accent: "#b3124f", buttonBg: "#ffffff", buttonText: "#7a1740", shadow: "#b3124f" },
      button: { style: "fill", shape: "pill" },
      fonts: { heading: "nunito", body: "nunito", scale: 2 },
      animation: { entrance: "pop", hover: "grow" },
    }),
  },
  {
    id: "marquee",
    name: "Marquee",
    blurb: "Poster capitals on mustard stripes",
    theme: make("marquee", {
      background: pattern("stripes", "#f7bd3a", "#f0ad1c", 60),
      colors: { text: "#1c1207", accent: "#a3151f", buttonBg: "#1c1207", buttonText: "#f7bd3a", shadow: "#a3151f" },
      button: { style: "fill", shape: "square" },
      fonts: { heading: "bebas-neue", body: "space-grotesk", size: "lg", scale: 3.2 },
      animation: { entrance: "rise", hover: "tilt" },
    }),
  },
  {
    id: "notebook",
    name: "Notebook",
    blurb: "Handwriting on lined paper, wobbly boxes",
    theme: make("notebook", {
      background: pattern("lines", "#f7fbff", "#bcd6f5", 30),
      colors: { text: "#17254a", accent: "#c9321b", buttonBg: "#17254a", buttonText: "#17254a", shadow: "#17254a" },
      button: { style: "outline", shape: "wobble" },
      fonts: { heading: "caveat", body: "inter", scale: 3 },
      animation: { entrance: "rise", hover: "tilt" },
    }),
  },
  {
    id: "ink",
    name: "Ink",
    blurb: "White, black, wide letters, nothing extra",
    theme: make("ink", {
      background: plain("#ffffff"),
      colors: { text: "#0a0a0a", accent: "#0a0a0a", buttonBg: "#0a0a0a", buttonText: "#0a0a0a", shadow: "#0a0a0a" },
      button: { style: "outline", shape: "square" },
      fonts: { heading: "syne", body: "inter", scale: 2 },
      animation: { entrance: "none", hover: "lift" },
    }),
  },
  {
    id: "moss",
    name: "Moss",
    blurb: "Forest green scales with cream outlines",
    theme: make("moss", {
      background: pattern("scallops", "#1f3a2c", "#2b4d3b", 48),
      colors: { text: "#f2ecd9", accent: "#e3c76a", buttonBg: "#f2ecd9", buttonText: "#f2ecd9", shadow: "#0f1f17" },
      button: { style: "outline", shape: "leaf" },
      fonts: { heading: "playfair-display", body: "lora", scale: 2.3 },
      animation: { entrance: "fade", hover: "lift" },
    }),
  },
  {
    id: "lagoon",
    name: "Lagoon",
    blurb: "Teal waves with sea-foam buttons",
    theme: make("lagoon", {
      background: pattern("waves", "#06444f", "#0b5663", 52),
      colors: { text: "#e6fbf7", accent: "#7df0d6", buttonBg: "#7df0d6", buttonText: "#e6fbf7", shadow: "#021e25" },
      button: { style: "soft", shape: "leaf" },
      fonts: { heading: "manrope", body: "manrope", scale: 2.1 },
      animation: { entrance: "rise", hover: "lift" },
    }),
  },
  {
    id: "blueprint",
    name: "Blueprint",
    blurb: "Drafting blue, white outlines, typewriter letters",
    theme: make("blueprint", {
      background: pattern("grid", "#12409b", "#2b58b3", 28),
      colors: { text: "#eef4ff", accent: "#ffd84d", buttonBg: "#eef4ff", buttonText: "#eef4ff", shadow: "#0a2763" },
      button: { style: "outline", shape: "square" },
      fonts: { heading: "jetbrains-mono", body: "jetbrains-mono", size: "sm", scale: 1.8 },
      animation: { entrance: "fade", hover: "tilt" },
    }),
  },
  {
    id: "midnight",
    name: "Midnight",
    blurb: "Stars, periwinkle buttons and one yellow light",
    theme: make("midnight", {
      background: pattern("stars", "#171340", "#342c74", 64),
      colors: { text: "#eef0ff", accent: "#ffd52e", buttonBg: "#9aa8ff", buttonText: "#eef0ff", shadow: "#05070f" },
      button: { style: "soft", shape: "pill" },
      fonts: { heading: "outfit", body: "outfit", scale: 2.2 },
      animation: { entrance: "rise", hover: "lift" },
    }),
  },
  {
    id: "arcade",
    name: "Arcade",
    blurb: "Black, electric lime and pixels",
    theme: make("arcade", {
      background: pattern("grid", "#0d0b1a", "#271d52", 32),
      colors: { text: "#f4ffe1", accent: "#ff5fa2", buttonBg: "#cdef45", buttonText: "#0d0b1a", shadow: "#ff3d9a" },
      button: { style: "shadow", shape: "square" },
      fonts: { heading: "pixelify-sans", body: "jetbrains-mono", size: "sm", scale: 2.6 },
      animation: { entrance: "pop", hover: "tilt" },
    }),
  },
];

export const DEFAULT_THEME: Theme = THEMES[0].theme;

export function getPreset(id: string): ThemePreset | undefined {
  return THEMES.find((one) => one.id === id);
}

export function cloneTheme(theme: Theme): Theme {
  return {
    preset: theme.preset,
    background: { ...theme.background, pattern: { ...theme.background.pattern }, gradient: { ...theme.background.gradient } },
    colors: { ...theme.colors },
    button: { ...theme.button },
    fonts: { ...theme.fonts },
    spacing: { ...theme.spacing },
    animation: { ...theme.animation },
    ...(theme.classic ? { classic: true } : {}),
  };
}

/** Puts a look on a page that already has a background picture or a width of its own: those stay. */
export function wear(current: Theme, next: Theme): Theme {
  return { ...cloneTheme(next), background: { ...cloneTheme(next).background, imageId: current.background.imageId }, spacing: { ...next.spacing, width: current.spacing.width } };
}

/** Equal in every value, whatever the order of the keys. */
const equal = (a: unknown, b: unknown): boolean => {
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return a === b;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => equal(a[key as keyof typeof a], b[key as keyof typeof b]));
};

/** Whether two themes look the same. A picture that is kept but not shown does not count. */
export function sameLook(a: Theme, b: Theme): boolean {
  const look = ({ background, colors, button, fonts, animation, classic }: Theme) => ({ background: { ...background, imageId: background.type === "image" ? background.imageId : null }, colors, button, fonts, animation, classic: Boolean(classic) });
  return equal(look(a), look(b));
}
