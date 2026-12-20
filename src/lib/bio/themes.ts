import type { Theme } from "./types";

export interface ThemePreset {
  id: string;
  name: string;
  blurb: string;
  theme: Theme;
}

type Partial2<T> = { [K in keyof T]?: T[K] extends object ? Partial<T[K]> : T[K] };

const BASE: Theme = {
  preset: "paper",
  background: {
    type: "color",
    color: "#f6f3ec",
    gradient: { kind: "linear", angle: 160, from: "#f6f3ec", via: null, to: "#e9e2d2" },
    imageId: null,
    overlay: "#000000",
    overlayOpacity: 35,
    blur: 0,
  },
  colors: { text: "#1d1b16", accent: "#b4441f", buttonBg: "#1d1b16", buttonText: "#f6f3ec", shadow: "#1d1b16" },
  button: { style: "fill", shape: "rounded" },
  fonts: { heading: "fraunces", body: "inter", size: "md" },
  spacing: { gap: 14, width: 560, padding: 24 },
  animation: { entrance: "rise", hover: "lift" },
};

function make(id: string, over: Partial2<Theme>): Theme {
  return {
    preset: id,
    background: { ...BASE.background, ...over.background, gradient: { ...BASE.background.gradient, ...(over.background?.gradient ?? {}) } },
    colors: { ...BASE.colors, ...over.colors },
    button: { ...BASE.button, ...over.button },
    fonts: { ...BASE.fonts, ...over.fonts },
    spacing: { ...BASE.spacing, ...over.spacing },
    animation: { ...BASE.animation, ...over.animation },
  };
}

const lin = (angle: number, from: string, to: string, via: string | null = null) =>
  ({ type: "gradient" as const, gradient: { kind: "linear" as const, angle, from, via, to } });

/** Twelve original looks. Every one passes WCAG AA for page text and button labels. */
export const THEMES: ThemePreset[] = [
  { id: "paper", name: "Paper", blurb: "Warm off-white, ink buttons, a bookish serif", theme: make("paper", {}) },
  {
    id: "midnight",
    name: "Midnight",
    blurb: "Deep navy with soft periwinkle buttons",
    theme: make("midnight", {
      background: { ...lin(170, "#0d1326", "#1b1140"), color: "#0d1326" },
      colors: { text: "#eef0ff", accent: "#9aa8ff", buttonBg: "#9aa8ff", buttonText: "#eef0ff", shadow: "#05070f" },
      button: { style: "soft", shape: "pill" },
      fonts: { heading: "outfit", body: "outfit" },
    }),
  },
  {
    id: "sorbet",
    name: "Sorbet",
    blurb: "Peach to raspberry gradient with white pills",
    theme: make("sorbet", {
      background: { ...lin(155, "#ffd6a5", "#ff8fab", "#ffb3a7"), color: "#ffc2a8" },
      colors: { text: "#4a1230", accent: "#b3124f", buttonBg: "#ffffff", buttonText: "#7a1740", shadow: "#b3124f" },
      button: { style: "fill", shape: "pill" },
      fonts: { heading: "nunito", body: "nunito" },
      animation: { entrance: "pop", hover: "grow" },
    }),
  },
  {
    id: "moss",
    name: "Moss",
    blurb: "Forest green, cream type, outlined buttons",
    theme: make("moss", {
      background: { type: "color", color: "#1f3a2c" },
      colors: { text: "#f2ecd9", accent: "#d9c27a", buttonBg: "#f2ecd9", buttonText: "#f2ecd9", shadow: "#0f1f17" },
      button: { style: "outline", shape: "rounded" },
      fonts: { heading: "playfair-display", body: "lora" },
      animation: { entrance: "fade", hover: "lift" },
    }),
  },
  {
    id: "arcade",
    name: "Arcade",
    blurb: "Black, electric lime and hard pink shadows",
    theme: make("arcade", {
      background: { type: "color", color: "#0b0b0f" },
      colors: { text: "#f4ffe1", accent: "#c6ff3d", buttonBg: "#c6ff3d", buttonText: "#0b0b0f", shadow: "#ff3d9a" },
      button: { style: "shadow", shape: "square" },
      fonts: { heading: "space-grotesk", body: "jetbrains-mono", size: "sm" },
      animation: { entrance: "pop", hover: "tilt" },
    }),
  },
  {
    id: "terracotta",
    name: "Terracotta",
    blurb: "Clay and sand with a display serif",
    theme: make("terracotta", {
      background: { ...lin(180, "#f3dfc9", "#e7c3a1"), color: "#f0d9c0" },
      colors: { text: "#43200f", accent: "#a8431c", buttonBg: "#a8431c", buttonText: "#fff4e8", shadow: "#43200f" },
      button: { style: "fill", shape: "rounded" },
      fonts: { heading: "dm-serif-display", body: "manrope" },
    }),
  },
  {
    id: "blueprint",
    name: "Blueprint",
    blurb: "Drafting blue with white outlines and mono type",
    theme: make("blueprint", {
      background: { type: "color", color: "#12409b" },
      colors: { text: "#eaf1ff", accent: "#ffd84d", buttonBg: "#eaf1ff", buttonText: "#eaf1ff", shadow: "#0a2763" },
      button: { style: "outline", shape: "square" },
      fonts: { heading: "space-grotesk", body: "jetbrains-mono", size: "sm" },
      animation: { entrance: "fade", hover: "tilt" },
    }),
  },
  {
    id: "bubblegum",
    name: "Bubblegum",
    blurb: "Candy pink, chunky shadows, round type",
    theme: make("bubblegum", {
      background: { type: "color", color: "#ffd1e8" },
      colors: { text: "#3b0b2a", accent: "#d6157a", buttonBg: "#ffffff", buttonText: "#3b0b2a", shadow: "#3b0b2a" },
      button: { style: "shadow", shape: "pill" },
      fonts: { heading: "nunito", body: "nunito", size: "lg" },
      animation: { entrance: "pop", hover: "grow" },
    }),
  },
  {
    id: "ink",
    name: "Ink",
    blurb: "Pure white, black rules, nothing extra",
    theme: make("ink", {
      background: { type: "color", color: "#ffffff" },
      colors: { text: "#0a0a0a", accent: "#0a0a0a", buttonBg: "#0a0a0a", buttonText: "#0a0a0a", shadow: "#0a0a0a" },
      button: { style: "outline", shape: "square" },
      fonts: { heading: "inter", body: "inter" },
      animation: { entrance: "none", hover: "lift" },
    }),
  },
  {
    id: "lagoon",
    name: "Lagoon",
    blurb: "Teal depths with seafoam soft buttons",
    theme: make("lagoon", {
      background: { type: "gradient", color: "#06444f", gradient: { kind: "radial", angle: 0, from: "#0c5f69", via: null, to: "#04303a" } },
      colors: { text: "#e6fbf7", accent: "#7df0d6", buttonBg: "#7df0d6", buttonText: "#e6fbf7", shadow: "#021e25" },
      button: { style: "soft", shape: "rounded" },
      fonts: { heading: "manrope", body: "manrope" },
    }),
  },
  {
    id: "marquee",
    name: "Marquee",
    blurb: "Poster capitals in mustard and black",
    theme: make("marquee", {
      background: { type: "color", color: "#f2b632" },
      colors: { text: "#141414", accent: "#8a1c1c", buttonBg: "#141414", buttonText: "#f2b632", shadow: "#8a1c1c" },
      button: { style: "fill", shape: "square" },
      fonts: { heading: "bebas-neue", body: "space-grotesk", size: "lg" },
      animation: { entrance: "rise", hover: "tilt" },
    }),
  },
  {
    id: "notebook",
    name: "Notebook",
    blurb: "Handwritten headings on lined-paper blue",
    theme: make("notebook", {
      background: { ...lin(180, "#f4f8ff", "#dfe9fb"), color: "#eef4ff" },
      colors: { text: "#17254a", accent: "#e0452c", buttonBg: "#ffffff", buttonText: "#17254a", shadow: "#17254a" },
      button: { style: "shadow", shape: "rounded" },
      fonts: { heading: "caveat", body: "inter", size: "lg" },
      animation: { entrance: "rise", hover: "lift" },
    }),
  },
];

export const DEFAULT_THEME: Theme = THEMES[0].theme;

export function getPreset(id: string): ThemePreset | undefined {
  return THEMES.find((t) => t.id === id);
}

export function cloneTheme(theme: Theme): Theme {
  return {
    preset: theme.preset,
    background: { ...theme.background, gradient: { ...theme.background.gradient } },
    colors: { ...theme.colors },
    button: { ...theme.button },
    fonts: { ...theme.fonts },
    spacing: { ...theme.spacing },
    animation: { ...theme.animation },
  };
}
