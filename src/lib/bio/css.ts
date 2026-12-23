/** The styles of a page. Only what the page uses goes into it, so a small page is a small file. */
import { contrast, lowest, mix, readableOn, rgba } from "./color";
import { type Alphabet, type FontDef, fontStack, getFont, lettersFor, RANGES } from "./fonts";
import { backgroundSamples, baseBackground, bodyColours, buttonFill, cardFill, mutedText, SOFT, underTexts } from "./look";
import { patternCss } from "./patterns";
import { wordWidth } from "./stickers";
import type { AvatarShape, ButtonShape, PageDoc } from "./types";

export interface CssOptions {
  /**
   * "page" is the exported file, "preview" the same with marks for the workspace, "mini" a still
   * copy that lives inside a shadow root of the app.
   */
  scope: "page" | "preview" | "mini";
  fontUrl: (font: FontDef, part?: Alphabet) => string;
  /** What is set in the font for headings, and what in the one for texts. */
  words: { heading: string; text: string };
  /** Address of the background picture. */
  picture: string | null;
}

/** Makes a string safe inside a double-quoted CSS `url("…")`. */
const cssUrl = (value: string) => value.replace(/[\\"\n\r\f<>]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);

/** The rule for one file of a font. */
export const fontFace = (font: FontDef, url: CssOptions["fontUrl"], part?: Alphabet): string =>
  `@font-face{font-family:"${font.family}";src:url("${cssUrl(url(font, part))}") format("woff2");font-weight:${font.weights};font-style:normal;font-display:swap${part ? `;unicode-range:${RANGES[part]}` : ""}}`;
/** The rules for a font. An alphabet of its own comes after the basic letters, so that its letters count. */
export const fontFaces = (font: FontDef, parts: readonly Alphabet[], url: CssOptions["fontUrl"]): string => fontFace(font, url) + parts.map((part) => fontFace(font, url, part)).join("");

/** Corners of buttons, of cards and of small pictures. */
const CORNERS: Record<ButtonShape, readonly [button: string, card: string, small: string]> = {
  pill: ["999px", "18px", "12px"],
  rounded: ["14px", "14px", "10px"],
  square: ["2px", "2px", "2px"],
  leaf: ["26px 5px", "24px 5px", "12px 3px"],
  bubble: ["24px 24px 24px 5px", "22px 22px 22px 5px", "12px 12px 12px 3px"],
  wobble: ["255px 18px 225px 18px/18px 225px 18px 255px", "38px 10px 30px 12px/12px 30px 10px 38px", "12px 5px 11px 6px/6px 11px 5px 12px"],
};

/** A closed outline around the middle, as a list of points for `clip-path`. */
function outline(count: number, far: (at: number) => number): string {
  return `polygon(${Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    const r = far(index / count) * 50;
    return `${+(50 + Math.sin(angle) * r).toFixed(1)}% ${+(50 - Math.cos(angle) * r).toFixed(1)}%`;
  }).join(",")})`;
}
const FLOWER = outline(120, (at) => 0.905 + 0.095 * Math.cos(at * Math.PI * 2 * 8));
const BURST = outline(28, (at) => (Math.round(at * 28) % 2 ? 0.86 : 1));

/** The outline of the profile picture. */
export const AVATAR_OUTLINE: Record<AvatarShape, { borderRadius: string } | { clipPath: string }> = {
  circle: { borderRadius: "50%" },
  rounded: { borderRadius: "26%" },
  square: { borderRadius: "4px" },
  blob: { borderRadius: "42% 58% 55% 45%/48% 42% 58% 52%" },
  arch: { borderRadius: "50% 50% 12% 12%" },
  flower: { clipPath: FLOWER },
  burst: { clipPath: BURST },
};
const avatarRule = (shape: AvatarShape): string => {
  const outline = AVATAR_OUTLINE[shape];
  return `.av--${shape}{${"clipPath" in outline ? `clip-path:${outline.clipPath}` : `border-radius:${outline.borderRadius}`}}`;
};

/** How wide the longest word of the name is, in letters of one em, so that it never runs out of the page. */
function widestWord(name: string, wide: number): number {
  return Math.max(...name.split(/\s+/).map((word) => wordWidth(word) * wide), 1);
}

/**
 * The small things that make a page of the classic design look the way it did there: its quiet cards and
 * dates, sizes and lines. They stand behind the ordinary rules, and only where the page has such parts.
 */
function classicRules(has: (part: string, css: string) => string, accent: string): string {
  return [
    has("name", `.name{line-height:1.2;letter-spacing:-.01em;text-wrap:wrap}`),
    has("vf", `.vf{vertical-align:-.12em;margin-inline-start:.25em;width:.85em;height:.85em;color:var(--accent)}`),
    has("handle", `.handle{margin:4px 0 0}`),
    has("bio", `.bio{text-wrap:wrap}`),
    has("btn", `.btn__label{text-wrap:wrap}.btn__sub{font-size:.84em;opacity:.86}@media (max-width:380px){.btn{gap:10px;padding:8px 14px}.btn :is(.btn__lead,.btn__trail,.btn__lead img){width:40px;height:40px}}`),
    has("hd", `.hd{margin-top:10px;line-height:1.3;text-wrap:wrap}`),
    has("im", `.im figcaption{font-size:.9em}`),
    has("dv", `.dv--line{height:1px}.dv--dots i{width:5px;height:5px}`),
    has("vd", `.vd__link{background:linear-gradient(135deg,${mix(accent, "#000000", 0.35)},${mix(accent, "#000000", 0.8)})}.vd__shade{background:linear-gradient(to top,rgba(0,0,0,.72),rgba(0,0,0,.18))}.vd__play{box-shadow:0 8px 30px rgba(0,0,0,.4)}.vd__title{text-shadow:0 1px 8px rgba(0,0,0,.6)}.vd__note{font-size:.78em;opacity:.9;text-shadow:0 1px 8px rgba(0,0,0,.6)}`),
    has(
      "cd",
      `.cd__title{font-size:1.1em;line-height:1.5}.cd__grid{flex-wrap:nowrap}.cd__grid div{min-width:0;flex:0 1 72px;overflow-wrap:anywhere}.cd__grid b{font-size:1.7em;font-weight:bolder;white-space:normal}.cd__grid span{font-size:.74em;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}` +
        `.cd__date{color:var(--muted);font-size:.88em}.cd__done{font-size:1.3em}@media (max-width:380px){.cd__grid div{min-width:52px}}`,
    ),
    has("fq", `.fq__a{color:var(--muted)}`),
    has("foot", `.foot{font-size:.84em}`),
  ].join("");
}

const ENTRANCES: Record<string, string> = {
  fade: "@keyframes in{from{opacity:0}}",
  rise: "@keyframes in{from{opacity:0;transform:translateY(16px)}}",
  pop: "@keyframes in{0%{opacity:0;transform:scale(.9)}70%{opacity:1;transform:scale(1.02)}}",
};

/** `used` are the classes in the markup of the page. Rules for others are left out. */
export function pageCss(doc: PageDoc, used: ReadonlySet<string>, options: CssOptions): string {
  const { theme, profile } = doc;
  const { background: bg, colors, button } = theme;
  const mini = options.scope === "mini";
  const heading = getFont(theme.fonts.heading);
  const body = getFont(theme.fonts.body);
  const base = baseBackground(theme);
  /** Two of the fonts turn "(1)", "(c)" or "->" into signs of their own. What somebody writes should stay what it is. */
  const literal = !theme.classic && [heading.id, body.id].some((id) => id === "rethink-sans" || id === "manrope") ? ";font-variant-ligatures:no-common-ligatures" : "";
  /** Cards that are nearly see-through hold no text on a pattern, which the classic design does not have. */
  const quiet = Boolean(theme.classic) && bg.type !== "pattern";
  const dark = contrast(base, "#ffffff") > contrast(base, "#000000");
  const has = (part: string, css: string) => (used.has(part) ? css : "");
  const hover = (css: string) => (mini ? "" : `@media (hover:hover){${css}}`);

  let fill = buttonFill(theme) ?? (button.style === "soft" ? rgba(colors.buttonBg, SOFT) : "transparent");
  let edge = "transparent";
  let edgeWidth = 0;
  let shadow = "none";
  let raised = `0 10px ${theme.classic ? 24 : 22}px -12px ${rgba(dark ? "#000000" : colors.text, 0.55)}`;
  if (button.style === "outline") {
    edge = colors.buttonBg;
    edgeWidth = 2;
  } else if (button.style === "soft") {
    edge = rgba(colors.buttonBg, 0.34);
    edgeWidth = 1;
  } else if (button.style === "shadow") {
    edge = colors.shadow;
    edgeWidth = 2;
    shadow = `${theme.classic ? "5px 5px" : "4px 5px"} 0 ${colors.shadow}`;
    raised = `${theme.classic ? "7px 7px" : "6px 8px"} 0 ${colors.shadow}`;
  } else if (button.style === "sticker") {
    fill = colors.buttonBg;
    edge = "#fff";
    edgeWidth = 4;
    shadow = "0 1px 3px rgba(40,10,30,.38)";
    raised = "0 6px 12px -3px rgba(40,10,30,.42)";
  }

  const [corner, card, small] = CORNERS[button.shape];
  const fontSize = theme.fonts.size === "sm" ? 15 : theme.fonts.size === "lg" ? 17.5 : 16;
  const scale = theme.fonts.scale;
  const word = widestWord(profile.name, heading.wide ?? 1);

  const faces = mini
    ? ""
    : [...new Set([heading, body])]
        .filter((font) => font.file)
        .map((font) => {
          const text = (font === heading ? options.words.heading : "") + (font === body ? options.words.text : "");
          // In the workspace the browser fetches an alphabet when the first letter of it is typed. The file only has what it needs.
          return fontFaces(font, options.scope === "preview" ? (font.letters ?? []) : lettersFor(font, text).parts, options.fontUrl);
        })
        .join("");

  const vars = [
    `--bg:${base}`,
    `--text:${colors.text}`,
    `--muted:${quiet ? rgba(colors.text, 0.74) : mutedText(theme, underTexts(doc).flatMap(bodyColours))}`,
    `--line:${rgba(colors.text, quiet ? 0.16 : 0.18)}`,
    `--card:${quiet ? rgba(colors.text, 0.07) : cardFill(theme)}`,
    `--accent:${colors.accent}`,
    `--on-accent:${readableOn(colors.accent)}`,
    `--btn:${fill}`,
    `--btn-text:${colors.buttonText}`,
    `--edge:${edge}`,
    `--edge-w:${edgeWidth}px`,
    `--shadow:${shadow}`,
    `--corner:${corner}`,
    `--card-corner:${card}`,
    `--small:${theme.classic && button.shape === "rounded" ? "12px" : small}`,
    `--gap:${theme.spacing.gap}px`,
    `--width:${theme.spacing.width}px`,
    `--pad:${bg.sheet ? Math.max(theme.spacing.padding, 26) : theme.spacing.padding}px`,
    `--av:${profile.avatarSize}px`,
    `--font-h:${fontStack(heading)}`,
    `--font-b:${fontStack(body)}`,
    `--bold-h:${heading.bold}`,
    `--bold-b:${Math.min(body.bold, 700)}`,
  ].join(";");

  let layer: string;
  if (bg.type === "gradient") {
    const stops = [bg.gradient.from, ...(bg.gradient.via ? [bg.gradient.via] : []), bg.gradient.to].join(",");
    layer = `.bg{background:${bg.gradient.kind === "radial" ? `radial-gradient(circle at 50% 0%,${stops})` : `linear-gradient(${bg.gradient.angle}deg,${stops})`}}`;
  } else if (bg.type === "pattern") layer = `.bg{background:${patternCss(bg.pattern.kind, bg.color, bg.pattern.ink, bg.pattern.size)}}`;
  else if (bg.type === "image" && options.picture) {
    const blur = bg.blur > 0 ? `filter:blur(${bg.blur}px);inset:-${bg.blur * 2}px;` : "";
    layer = `.bg{background:${base}}.bg::before{content:"";position:absolute;inset:0;${blur}background:url("${cssUrl(options.picture)}") center/cover no-repeat}.bg::after{content:"";position:absolute;inset:0;background:${rgba(bg.overlay, bg.overlayOpacity / 100)}}`;
  } else layer = `.bg{background:${bg.color}}`;
  if (bg.sheet && bg.type !== "color") layer += `.page::before{content:"";position:absolute;inset:12px 10px;z-index:-2;border-radius:26px;background:${bg.color}}`;

  const lift = { none: "", lift: `transform:translateY(-3px);box-shadow:${raised}`, grow: "transform:scale(1.025)", tilt: "transform:rotate(-1.2deg) scale(1.015)" }[theme.animation.hover];
  const entrance = mini ? "" : (ENTRANCES[theme.animation.entrance] ?? "");
  const moves = (name: string, css: string) => (mini ? "" : has(`an--${name}`, css));
  const root = mini ? ":host" : ":root";
  const page = mini ? ".pg" : "body";

  return [
    faces,
    `${root}{${vars};color-scheme:${dark ? "dark" : "light"}}`,
    `*,*::before,*::after{box-sizing:border-box}`,
    mini ? "" : `html{-webkit-text-size-adjust:100%;text-size-adjust:100%;background:var(--bg)}` +
        // Stickers may stick out at the sides without making the page wider. Said by the body alone it would count for the window only, and phones could still push the page sideways.
        `html,body{overflow-x:hidden;overflow-x:clip}`,
    `${page}{margin:0;${mini ? "position:relative;z-index:0;min-height:100%" : "min-height:100vh;min-height:100dvh"};${mini ? "overflow:hidden;" : ""}color:var(--text);font-family:var(--font-b);font-size:${fontSize}px${literal};line-height:1.5;-webkit-font-smoothing:antialiased;overflow-wrap:break-word}`,
    `.bg{position:${mini ? "absolute" : "fixed"};inset:0;z-index:-1;overflow:hidden}`,
    layer,
    `.page{position:relative;z-index:0;container-type:inline-size;width:100%;max-width:calc(var(--width) + var(--pad)*2);margin:0 auto;padding:calc(var(--pad) + 28px) var(--pad) calc(var(--pad) + 20px)}`,
    `.profile,.blk{position:relative}`,
    // Every line runs in the direction of its own words, whatever the language of the page is.
    `h1,h2,p,figcaption,.btn__label,.btn__sub,.fq__a,summary span,.vd__title{unicode-bidi:plaintext}`,
    `.profile{text-align:center;margin-bottom:calc(var(--gap) + 12px)}`,
    has(
      "av",
      `.av{display:block;width:var(--av);height:var(--av);margin:0 auto 14px}.av img{display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit;clip-path:inherit}` +
        avatarRule(profile.avatarShape),
    ),
    has("av--ring", profile.avatarShape === "flower" || profile.avatarShape === "burst" ? `.av--ring{padding:4px;background:var(--accent)}` : `.av--ring{padding:4px;border:2px solid var(--accent)}`),
    has("name", `.name{margin:0;font-family:var(--font-h);font-weight:var(--bold-h);font-size:${scale}em;font-size:min(${scale}em,calc(100cqw/${word.toFixed(2)}));line-height:1.12;text-wrap:balance}`),
    has("vf", `.vf{display:inline-block;vertical-align:-.1em;margin-inline-start:.22em;width:.8em;height:.8em;color:${lowest(colors.accent, backgroundSamples(theme)) >= 3 ? "var(--accent)" : "var(--text)"}}`),
    has("handle", `.handle{margin:6px 0 0;color:var(--muted);font-size:.95em}`),
    has("bio", `.bio{margin:10px auto 0;max-width:34em;white-space:pre-line;text-wrap:balance}`),
    `.blocks{display:flex;flex-direction:column;gap:var(--gap)}.blk{min-width:0}.blk[hidden]{display:none}`,
    `a{color:inherit}a:focus-visible,summary:focus-visible,iframe:focus-visible{outline:3px solid var(--text);outline-offset:3px}`,
    has(
      "btn",
      `.btn{position:relative;display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 14px;border-radius:var(--corner);background:var(--btn);color:var(--btn-text);border:var(--edge-w) solid var(--edge);box-shadow:var(--shadow);text-decoration:none;font-weight:var(--bold-b);line-height:1.3;transition:transform .18s ease,box-shadow .18s ease,filter .18s ease;-webkit-tap-highlight-color:transparent}` +
        `.btn__lead,.btn__trail{flex:none;width:40px;height:40px;display:grid;place-items:center}.btn__lead img{width:40px;height:40px;object-fit:cover;border-radius:var(--small)}` +
        `.btn__label{flex:1;min-width:0;text-align:center;text-wrap:balance;padding:4px 6px}.btn__sub{display:block;font-weight:400;font-size:.86em;margin-top:1px}` +
        (lift ? hover(`.btn:hover{${lift}}`) : "") +
        `.btn:active{transform:scale(.985);filter:brightness(.96)}@media (max-width:380px){.btn{min-height:52px;gap:3px;padding:8px 10px}.btn :is(.btn__lead,.btn__trail,.btn__lead img){width:32px;height:32px}}`,
    ),
    has("btn--hl", `.btn--hl{background:var(--accent);color:var(--on-accent);border-color:${button.style === "shadow" ? "var(--edge)" : button.style === "sticker" ? "#fff" : "var(--accent)"}}`),
    has("btn--off", `.btn--off{opacity:.6;border-style:dashed;cursor:not-allowed}`),
    has("hd", `.hd{margin:12px 0 -2px;font-family:var(--font-h);font-weight:var(--bold-h);font-size:${(1.12 + (scale - 1.6) * 0.18).toFixed(2)}em;line-height:1.25;text-align:center;text-wrap:balance}`),
    has("tx", `.tx{margin:0;white-space:pre-line}.tx--start{text-align:start}.tx--center{text-align:center}.tx--end{text-align:end}`),
    has("tx--card", `.tx--card{padding:16px 18px;border-radius:var(--card-corner);background:var(--card);border:1px solid var(--line)}`),
    has("im", `.im{margin:0}.im a{display:block;border-radius:var(--card-corner)}.im img{display:block;width:100%;height:auto;border-radius:var(--card-corner)}.im--square img{aspect-ratio:1;object-fit:cover}.im--wide img{aspect-ratio:16/9;object-fit:cover}.im--tall img{aspect-ratio:4/5;object-fit:cover}.im figcaption{margin-top:8px;text-align:center;color:var(--muted);font-size:.92em}`),
    has("gr", `.gr{display:grid;gap:calc(var(--gap)*.7);margin:0;padding:0;list-style:none}.gr--2{grid-template-columns:repeat(2,1fr)}.gr--3{grid-template-columns:repeat(3,1fr)}.gr a{display:block;border-radius:var(--card-corner)}.gr img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;border-radius:var(--card-corner)}`),
    has("dv", `.dv{border:0;margin:6px auto;width:100%;color:var(--muted)}.dv--line{height:2px;background:var(--line)}.dv--dots{display:flex;justify-content:center;gap:10px}.dv--dots i{width:6px;height:6px;border-radius:50%;background:currentColor}.dv--wave{display:block;height:12px;max-width:140px}.dv--space{height:calc(var(--gap)*1.5);margin:0}`),
    has(
      "so",
      `.so{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin:0;padding:0;list-style:none}.so a{display:grid;place-items:center;border-radius:50%;color:var(--text);text-decoration:none;transition:transform .18s ease,background-color .18s ease}` +
        `.so--sm a{width:40px;height:40px}.so--md a{width:46px;height:46px}.so--lg a{width:54px;height:54px}.so--sm svg{width:18px;height:18px}.so--md svg{width:21px;height:21px}.so--lg svg{width:25px;height:25px}` +
        `.so--filled a{background:var(--accent);color:var(--on-accent)}.so--outline a{border:1.5px solid var(--text)}` +
        hover(`.so a:hover{transform:translateY(-2px) scale(1.06)}.so--plain a:hover{background:var(--card)}`),
    ),
    `.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}`,
    has(
      "vd",
      `.vd{position:relative;aspect-ratio:16/9;border-radius:var(--card-corner);overflow:hidden;background:#000}` +
        `.vd__link{position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;text-decoration:none;color:#fff;background:${mix(colors.accent, "#000000", 0.66)}}` +
        `.vd__poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.vd__shade{position:absolute;inset:0;background:rgba(0,0,0,.5)}` +
        `.vd__play{position:relative;display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:#fff;color:#111;transition:transform .18s ease}.vd__play svg{width:26px;height:26px;margin-inline-start:3px;fill:currentColor}` +
        hover(`.vd__link:hover .vd__play{transform:scale(1.08)}`) +
        `.vd__title{position:relative;overflow-wrap:anywhere;font-weight:700}.vd__note{position:relative;font-size:.82em}.vd__frame{position:absolute;inset:0;width:100%;height:100%;border:0}`,
    ),
    has(
      "cd",
      `.cd{padding:18px 14px;border-radius:var(--card-corner);background:var(--card);border:1px solid var(--line);text-align:center}.cd__title{margin:0 0 10px;font-family:var(--font-h);font-weight:var(--bold-h);font-size:1.2em;line-height:1.25}` +
        `.cd__grid{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;direction:ltr}.cd__grid[hidden],.cd__done[hidden]{display:none}.cd__grid div{min-width:clamp(46px,18cqw,76px);padding:10px 6px;border-radius:var(--small);background:var(--card)}` +
        `.cd__grid b{display:block;font-family:var(--font-h);font-weight:var(--bold-h);font-size:1.8em;font-size:clamp(1.15em,7.4cqw,1.8em);line-height:1.1;white-space:nowrap;font-variant-numeric:tabular-nums}.cd__grid span{display:block;font-size:.84em;color:var(--text)}` +
        `.cd__date{margin:10px 0 0;font-size:.9em}.cd__done{margin:0;font-family:var(--font-h);font-weight:var(--bold-h);font-size:1.4em}`,
    ),
    has(
      "fq",
      `.fq{display:flex;flex-direction:column;gap:8px}.fq .hd{margin-bottom:4px}.fq__i{border-radius:var(--card-corner);background:var(--card);border:1px solid var(--line)}` +
        `.fq__i summary{display:flex;align-items:center;gap:10px;padding:14px 16px;cursor:pointer;font-weight:var(--bold-b);list-style:none;border-radius:var(--card-corner)}.fq__i summary::-webkit-details-marker{display:none}.fq__i summary span{flex:1;min-width:0}` +
        `.fq__i summary svg{flex:none;width:18px;height:18px;transition:transform .2s ease}.fq__i[open] summary svg{transform:rotate(180deg)}.fq__a{padding:0 16px 14px;white-space:pre-line}`,
    ),
    has("foot", `.foot{margin-top:calc(var(--gap) + 22px);text-align:center;color:var(--muted);font-size:.88em}`),
    has(
      "st",
      `.st{position:absolute;z-index:2;width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);transform:rotate(var(--r,0deg)) scaleX(var(--f,1));pointer-events:none;filter:drop-shadow(0 1px 1.5px rgba(40,10,30,.36))}.st--back{z-index:-1}.st--flat{filter:none}` +
        `.st svg,.st img{display:block;width:100%;height:100%;object-fit:contain}.st text{font-family:var(--font-h);font-weight:var(--bold-h)}`,
    ),
    theme.classic ? classicRules(has, colors.accent) : "",
    has("st--cut", `.st--cut img{filter:drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff)}`),
    moves("pulse", `@keyframes pulse{50%{transform:scale(1.035)}}.an--pulse{animation:pulse 2.2s ease-in-out infinite}`),
    moves("wiggle", `@keyframes wiggle{0%,86%,100%{transform:rotate(0)}89%{transform:rotate(-2.2deg)}92%{transform:rotate(2.2deg)}95%{transform:rotate(-1.4deg)}98%{transform:rotate(1deg)}}.an--wiggle{animation:wiggle 3.2s ease-in-out infinite}`),
    moves("glow", `@keyframes glow{0%{box-shadow:0 0 0 0 ${rgba(colors.accent, 0.6)}}70%,100%{box-shadow:0 0 0 14px ${rgba(colors.accent, 0)}}}.an--glow{animation:glow 2s ease-out infinite}`),
    moves("bounce", `@keyframes bounce{0%,80%,100%{transform:translateY(0)}88%{transform:translateY(-7px)}94%{transform:translateY(2px)}}.an--bounce{animation:bounce 2.6s ease-in-out infinite}`),
    // "backwards": once it is over, the parts are in their ordinary layers again, below and above the stickers.
    entrance ? `${entrance}.in{animation:in .5s cubic-bezier(.2,.7,.2,1) backwards;animation-delay:calc(min(var(--i,0),8)*55ms)}` : "",
    entrance ? has("st", `@keyframes stick{from{opacity:0;scale:1.6}}.st{animation:stick .26s cubic-bezier(.3,1.5,.6,1) backwards;animation-delay:calc(min(var(--i,0),8)*55ms + 420ms)}`) : "",
    `@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}`,
    mini ? "" : `@media print{.bg{display:none}body{color:#000}${has("btn", ".btn{box-shadow:none;border:1px solid #000;background:none;color:#000}")}}`,
    options.scope === "preview"
      ? has("empty", `.empty{margin:0;padding:16px;border:2px dashed var(--text);border-radius:14px;text-align:center;font:600 14px/1.4 system-ui,sans-serif}`) +
        `.is-static .in,.is-static .st{animation:none}.is-set .in,.is-set .st{animation-delay:0s}[data-id]{cursor:pointer}@media (pointer:coarse){.page{cursor:pointer}}.blk--sel{outline:2.5px solid var(--text);outline-offset:5px;border-radius:6px}` +
        `.blk--sched>.in{opacity:.5}.blk--sched::after{content:attr(data-note);position:absolute;z-index:3;top:-9px;inset-inline-end:8px;padding:2px 10px;border-radius:999px;background:var(--text);color:var(--bg);font:600 12px/1.5 system-ui,sans-serif}` +
        `@media (prefers-reduced-motion:no-preference){.is-live,.is-live .btn,.is-live .name,.is-live .av{transition:color .25s,background-color .25s,border-color .25s,border-radius .25s,box-shadow .2s,transform .18s,font-size .2s}}`
      : "",
  ].join("");
}
