import { t } from "@/i18n";
import { contrast, mix, readableOn, rgba } from "./color";
import { fontStack, getFont } from "./fonts";
import type { FontDef } from "./fonts";
import { getPlatform, iconSvg } from "./icons";
import { pageText } from "./page-copy";
import { buildScript } from "./runtime";
import type { Asset, Block, ContactKind, LinkBlock, PageDoc, Theme, VCardBlock } from "./types";
import { checkUrl, contactHref, parseVideo, safeUrl } from "./url";
import { vcardFileName } from "./vcard";

/**
 * Turns a document into a web page. This one function feeds the builder's preview, the landing
 * page demos and the export, so what you see while editing is what gets downloaded.
 *
 * Rules that keep the output safe:
 *  - every piece of user text goes through `esc` before it reaches HTML;
 *  - every link goes through `safeUrl` (http, https, mailto, tel, sms only);
 *  - CSS only ever receives values that `normalizeDoc` has validated (hex colours, clamped
 *    numbers, known font IDs), plus image addresses produced by the caller.
 */

export function esc(value: string): string {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Makes a string safe inside a double-quoted CSS `url("…")`. */
function cssUrl(value: string): string {
  return value.replace(/[\\"\n\r\f<>]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);
}

export interface RenderOptions {
  mode: "preview" | "export";
  /** Address to use for an image: a data URL, a blob URL or a relative file path. */
  assetUrl: (asset: Asset) => string;
  /** Address to use for a bundled font file. */
  fontUrl: (font: FontDef) => string;
  /** Where the "save contact" button points. */
  vcardHref: (block: VCardBlock) => string;
  /** Absolute address of the social preview image, when there is one that crawlers can fetch. */
  socialImageUrl?: string | null;
  /** Overrides the favicon address (ZIP export). */
  faviconHref?: string | null;
  /** Leave the inline script out (static demos shown inside a sandboxed frame). */
  noScript?: boolean;
  /** Content-Security-Policy `script-src` value for the export. */
  scriptSrc?: string;
  now?: number;
}

export interface Rendered {
  lang: string;
  dir: "ltr" | "rtl";
  title: string;
  description: string;
  css: string;
  /** Inner HTML of `<body>`, without the script. */
  body: string;
  /** Inline script, or "" when the page needs none. */
  script: string;
  /** The complete document. */
  html: string;
  usesFrames: boolean;
}

const CONTACT_ICON: Record<ContactKind, string> = {
  email: "mail",
  phone: "phone",
  sms: "message-square",
  whatsapp: "message-circle",
  telegram: "send",
  link: "messages",
};

export function pageTitle(doc: PageDoc): string {
  return doc.settings.title.trim() || doc.profile.name.trim() || doc.name.trim() || pageText(doc.settings.lang, "Links");
}

export function pageDescription(doc: PageDoc): string {
  return (doc.settings.description.trim() || doc.profile.bio.trim()).replace(/\s+/g, " ");
}

/** The solid colour that best represents the page background (for theme-color and contrast). */
export function baseBackground(theme: Theme): string {
  const b = theme.background;
  if (b.type === "gradient") return b.gradient.via ?? mix(b.gradient.from, b.gradient.to, 0.5);
  if (b.type === "image") return mix("#808080", b.overlay, b.overlayOpacity / 100);
  return b.color;
}

/** Colours the page background can take behind content. Used for worst-case contrast checks. */
export function backgroundSamples(theme: Theme): string[] {
  const b = theme.background;
  if (b.type === "gradient") return [b.gradient.from, ...(b.gradient.via ? [b.gradient.via] : []), b.gradient.to];
  if (b.type === "image") {
    const a = b.overlayOpacity / 100;
    return [mix("#000000", b.overlay, a), mix("#ffffff", b.overlay, a)];
  }
  return [b.color];
}

/** The colour actually behind a button label, for each background sample. */
export function buttonSurfaces(theme: Theme): string[] {
  const { style } = theme.button;
  if (style === "fill" || style === "shadow") return [theme.colors.buttonBg];
  if (style === "soft") return backgroundSamples(theme).map((bg) => mix(bg, theme.colors.buttonBg, SOFT_ALPHA));
  return backgroundSamples(theme);
}

const SOFT_ALPHA = 0.18;

function inRange(n: number, from: string, until: string): boolean {
  const a = from ? Date.parse(from) : -Infinity;
  const b = until ? Date.parse(until) : Infinity;
  return n >= a && n < b;
}

function unitLabel(lang: string, unit: "day" | "hour" | "minute" | "second", fallback: string): string {
  try {
    // A caption sits below a changing number. Avoid the dual forms in Arabic
    // and Hebrew, which would keep saying "two days" as the timer changes.
    const parts = new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "short" }).formatToParts(3);
    const label = parts.find((p) => p.type === "unit")?.value;
    return label && label.length <= 8 ? label : fallback;
  } catch {
    return fallback;
  }
}

function formatDate(lang: string, iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(lang, { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(d) + " UTC";
  } catch {
    return d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
  }
}

function buildCss(doc: PageDoc, opts: RenderOptions): string {
  const t = doc.theme;
  const heading = getFont(t.fonts.heading);
  const body = getFont(t.fonts.body);
  const bg = t.background;
  const base = baseBackground(t);
  const text = t.colors.text;
  const accent = t.colors.accent;
  const onAccent = readableOn(accent);
  const radius = t.button.shape === "pill" ? 999 : t.button.shape === "rounded" ? 14 : 2;
  const cardRadius = Math.min(radius, 18);
  const fontSize = t.fonts.size === "sm" ? 15 : t.fonts.size === "lg" ? 17.5 : 16;
  const dark = contrast(base, "#ffffff") > contrast(base, "#000000");

  let btnBg = t.colors.buttonBg;
  let btnBorder = "transparent";
  let btnBorderWidth = 0;
  let btnShadow = "none";
  let btnHoverShadow = `0 10px 24px -12px ${rgba(dark ? "#000000" : text, 0.55)}`;
  if (t.button.style === "outline") {
    btnBg = "transparent";
    btnBorder = t.colors.buttonBg;
    btnBorderWidth = 2;
  } else if (t.button.style === "soft") {
    btnBg = rgba(t.colors.buttonBg, SOFT_ALPHA);
    btnBorder = rgba(t.colors.buttonBg, 0.34);
    btnBorderWidth = 1;
  } else if (t.button.style === "shadow") {
    btnBorder = t.colors.shadow;
    btnBorderWidth = 2;
    btnShadow = `5px 5px 0 ${t.colors.shadow}`;
    btnHoverShadow = `7px 7px 0 ${t.colors.shadow}`;
  }

  const fontFaces = [heading, body]
    .filter((f, i, all) => f.file && all.findIndex((x) => x.id === f.id) === i)
    .map(
      (f) =>
        `@font-face{font-family:"${f.family}";src:url("${cssUrl(opts.fontUrl(f))}") format("woff2");font-weight:${f.weights};font-style:normal;font-display:swap}`,
    )
    .join("");

  let bgLayer: string;
  if (bg.type === "gradient") {
    const stops = [bg.gradient.from, ...(bg.gradient.via ? [bg.gradient.via] : []), bg.gradient.to].join(",");
    bgLayer =
      bg.gradient.kind === "radial"
        ? `.bg{background:radial-gradient(circle at 50% 0%,${stops})}`
        : `.bg{background:linear-gradient(${bg.gradient.angle}deg,${stops})}`;
  } else if (bg.type === "image" && bg.imageId && doc.assets[bg.imageId]) {
    const blur = bg.blur > 0 ? `filter:blur(${bg.blur}px);inset:-${bg.blur * 2}px;` : "";
    bgLayer =
      `.bg{background:${base}}` +
      `.bg::before{content:"";position:absolute;inset:0;${blur}background:url("${cssUrl(opts.assetUrl(doc.assets[bg.imageId]))}") center/cover no-repeat}` +
      `.bg::after{content:"";position:absolute;inset:0;background:${rgba(bg.overlay, bg.overlayOpacity / 100)}}`;
  } else {
    bgLayer = `.bg{background:${bg.color}}`;
  }

  const hover =
    t.animation.hover === "lift"
      ? `transform:translateY(-3px);box-shadow:${btnHoverShadow}`
      : t.animation.hover === "grow"
        ? "transform:scale(1.025)"
        : t.animation.hover === "tilt"
          ? "transform:rotate(-1.2deg) scale(1.015)"
          : "";

  const entrance =
    t.animation.entrance === "fade"
      ? "@keyframes in{from{opacity:0}to{opacity:1}}"
      : t.animation.entrance === "rise"
        ? "@keyframes in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}"
        : t.animation.entrance === "pop"
          ? "@keyframes in{0%{opacity:0;transform:scale(.92)}70%{opacity:1;transform:scale(1.02)}100%{opacity:1;transform:none}}"
          : "";

  const vars = [
    `--bg:${base}`,
    `--text:${text}`,
    `--muted:${rgba(text, 0.74)}`,
    `--line:${rgba(text, 0.16)}`,
    `--card:${rgba(text, 0.07)}`,
    `--accent:${accent}`,
    `--on-accent:${onAccent}`,
    `--btn-bg:${btnBg}`,
    `--btn-text:${t.colors.buttonText}`,
    `--btn-border:${btnBorder}`,
    `--btn-bw:${btnBorderWidth}px`,
    `--btn-shadow:${btnShadow}`,
    `--radius:${radius}px`,
    `--card-radius:${cardRadius}px`,
    `--gap:${t.spacing.gap}px`,
    `--width:${t.spacing.width}px`,
    `--pad:${t.spacing.padding}px`,
    `--av:${doc.profile.avatarSize}px`,
    `--font-h:${fontStack(heading)}`,
    `--font-b:${fontStack(body)}`,
    `--bold-h:${heading.bold}`,
    `--bold-b:${Math.min(body.bold, 700)}`,
  ].join(";");

  return (
    fontFaces +
    `:root{${vars};color-scheme:${dark ? "dark" : "light"}}` +
    `*,*::before,*::after{box-sizing:border-box}` +
    `html{-webkit-text-size-adjust:100%;text-size-adjust:100%;background:var(--bg)}` +
    `body{margin:0;min-height:100vh;min-height:100dvh;color:var(--text);font-family:var(--font-b);font-size:${fontSize}px;line-height:1.5;-webkit-font-smoothing:antialiased;overflow-wrap:break-word}` +
    `.bg{position:fixed;inset:0;z-index:-1;overflow:hidden}` +
    bgLayer +
    `.page{width:100%;max-width:calc(var(--width) + var(--pad) * 2);margin:0 auto;padding:calc(var(--pad) + 28px) var(--pad) calc(var(--pad) + 20px)}` +
    `.profile{text-align:center;margin-bottom:calc(var(--gap) + 12px)}` +
    `.av{display:block;width:var(--av);height:var(--av);margin:0 auto 14px}` +
    `.av img{display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit}` +
    `.av--circle{border-radius:50%}.av--rounded{border-radius:26%}.av--square{border-radius:4px}.av--blob{border-radius:42% 58% 55% 45%/48% 42% 58% 52%}` +
    `.av--ring{padding:4px;border:2px solid var(--accent)}` +
    `.name{margin:0;font-family:var(--font-h);font-weight:var(--bold-h);font-size:1.6em;line-height:1.2;letter-spacing:-.01em}` +
    `.vf{display:inline-block;vertical-align:-.12em;margin-inline-start:.25em;width:.85em;height:.85em;color:var(--accent)}` +
    `.handle{margin:4px 0 0;color:var(--muted);font-size:.95em}` +
    `.bio{margin:10px auto 0;max-width:34em;white-space:pre-line}` +
    `.blocks{display:flex;flex-direction:column;gap:var(--gap)}` +
    `.blk{min-width:0}.blk[hidden]{display:none}` +
    `a{color:inherit}` +
    `a:focus-visible,summary:focus-visible,iframe:focus-visible{outline:3px solid var(--text);outline-offset:3px}` +
    `.btn{position:relative;display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 14px;border-radius:var(--radius);background:var(--btn-bg);color:var(--btn-text);border:var(--btn-bw) solid var(--btn-border);box-shadow:var(--btn-shadow);text-decoration:none;font-weight:var(--bold-b);line-height:1.3;transition:transform .18s ease,box-shadow .18s ease,filter .18s ease;-webkit-tap-highlight-color:transparent}` +
    `.btn__lead,.btn__trail{flex:none;width:40px;height:40px;display:grid;place-items:center}` +
    `.btn__lead img{width:40px;height:40px;object-fit:cover;border-radius:min(var(--radius),12px)}` +
    `.btn__label{flex:1;min-width:0;text-align:center;padding:4px 6px}` +
    `.btn__sub{display:block;font-weight:400;font-size:.84em;opacity:.86;margin-top:1px}` +
    `.btn--hl{background:var(--accent);color:var(--on-accent);border-color:${t.button.style === "shadow" ? t.colors.shadow : "var(--accent)"}}` +
    `.btn--off{opacity:.6;border-style:dashed;cursor:not-allowed}` +
    (hover ? `@media (hover:hover){.btn:hover{${hover}}}` : "") +
    `.btn:active{transform:scale(.985);filter:brightness(.96)}` +
    `.hd{margin:10px 0 -2px;font-family:var(--font-h);font-weight:var(--bold-h);font-size:1.12em;line-height:1.3;text-align:center}` +
    `.tx{margin:0;white-space:pre-line}.tx--start{text-align:start}.tx--center{text-align:center}.tx--end{text-align:end}` +
    `.tx--card{padding:16px 18px;border-radius:var(--card-radius);background:var(--card);border:1px solid var(--line)}` +
    `.im{margin:0}.im a{display:block;border-radius:var(--card-radius)}` +
    `.im img{display:block;width:100%;height:auto;border-radius:var(--card-radius)}` +
    `.im--square img{aspect-ratio:1;object-fit:cover}.im--wide img{aspect-ratio:16/9;object-fit:cover}.im--tall img{aspect-ratio:4/5;object-fit:cover}` +
    `.im figcaption{margin-top:8px;text-align:center;color:var(--muted);font-size:.9em}` +
    `.gr{display:grid;gap:calc(var(--gap) * .7);margin:0;padding:0;list-style:none}.gr--2{grid-template-columns:repeat(2,1fr)}.gr--3{grid-template-columns:repeat(3,1fr)}` +
    `.gr a{display:block;border-radius:var(--card-radius)}` +
    `.gr img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;border-radius:var(--card-radius)}` +
    `.dv{border:0;margin:6px auto;width:100%;color:var(--muted)}.dv--line{height:1px;background:var(--line)}` +
    `.dv--dots{display:flex;justify-content:center;gap:10px}.dv--dots i{width:5px;height:5px;border-radius:50%;background:currentColor}` +
    `.dv--wave{display:block;height:12px;max-width:140px}.dv--space{height:calc(var(--gap) * 1.5);margin:0}` +
    `.so{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin:0;padding:0;list-style:none}` +
    `.so a{display:grid;place-items:center;border-radius:50%;color:var(--text);text-decoration:none;transition:transform .18s ease,background-color .18s ease}` +
    `.so--sm a{width:40px;height:40px}.so--md a{width:46px;height:46px}.so--lg a{width:54px;height:54px}` +
    `.so--sm svg{width:18px;height:18px}.so--md svg{width:21px;height:21px}.so--lg svg{width:25px;height:25px}` +
    `.so--filled a{background:var(--accent);color:var(--on-accent)}.so--outline a{border:1.5px solid var(--text)}` +
    `@media (hover:hover){.so a:hover{transform:translateY(-2px) scale(1.06)}.so--plain a:hover{background:var(--card)}}` +
    `.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}` +
    `.vd{position:relative;aspect-ratio:16/9;border-radius:var(--card-radius);overflow:hidden;background:#000}` +
    `.vd__link{position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;text-decoration:none;color:#fff;background:linear-gradient(135deg,${mix(accent, "#000000", 0.35)},${mix(accent, "#000000", 0.8)})}` +
    `.vd__poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}` +
    `.vd__shade{position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.72),rgba(0,0,0,.18))}` +
    `.vd__play{position:relative;display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:#fff;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.4);transition:transform .18s ease}` +
    `.vd__play svg{width:26px;height:26px;margin-inline-start:3px;fill:currentColor}` +
    `@media (hover:hover){.vd__link:hover .vd__play{transform:scale(1.08)}}` +
    `.vd__title{position:relative;overflow-wrap:anywhere;font-weight:700;text-shadow:0 1px 8px rgba(0,0,0,.6)}` +
    `.vd__note{position:relative;font-size:.78em;opacity:.9;text-shadow:0 1px 8px rgba(0,0,0,.6)}` +
    `.vd__frame{position:absolute;inset:0;width:100%;height:100%;border:0}` +
    `.cd{padding:18px 14px;border-radius:var(--card-radius);background:var(--card);border:1px solid var(--line);text-align:center}` +
    `.cd__title{margin:0 0 10px;font-family:var(--font-h);font-weight:var(--bold-h);font-size:1.1em}` +
    `.cd__grid{display:flex;justify-content:center;gap:8px;direction:ltr}.cd__grid[hidden],.cd__done[hidden]{display:none}` +
    `.cd__grid div{min-width:0;flex:0 1 72px;overflow-wrap:anywhere;padding:10px 6px;border-radius:min(var(--card-radius),12px);background:var(--card)}` +
    `.cd__grid b{display:block;font-family:var(--font-h);font-size:1.7em;line-height:1.1;font-variant-numeric:tabular-nums}` +
    `.cd__grid span{display:block;font-size:.74em;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}` +
    `.cd__date{margin:10px 0 0;color:var(--muted);font-size:.88em}` +
    `.cd__done{margin:0;font-family:var(--font-h);font-weight:var(--bold-h);font-size:1.3em}` +
    `.fq{display:flex;flex-direction:column;gap:8px}.fq .hd{margin-bottom:4px}` +
    `.fq__i{border-radius:var(--card-radius);background:var(--card);border:1px solid var(--line)}` +
    `.fq__i summary{display:flex;align-items:center;gap:10px;padding:14px 16px;cursor:pointer;font-weight:var(--bold-b);list-style:none;border-radius:var(--card-radius)}` +
    `.fq__i summary::-webkit-details-marker{display:none}.fq__i summary span{flex:1;min-width:0}` +
    `.fq__i summary svg{flex:none;width:18px;height:18px;transition:transform .2s ease}.fq__i[open] summary svg{transform:rotate(180deg)}` +
    `.fq__a{padding:0 16px 14px;white-space:pre-line;color:var(--muted)}` +
    `.foot{margin-top:calc(var(--gap) + 22px);text-align:center;color:var(--muted);font-size:.84em}` +
    `@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}` +
    `@keyframes wiggle{0%,86%,100%{transform:rotate(0)}89%{transform:rotate(-2.2deg)}92%{transform:rotate(2.2deg)}95%{transform:rotate(-1.4deg)}98%{transform:rotate(1deg)}}` +
    `@keyframes glow{0%{box-shadow:0 0 0 0 ${rgba(accent, 0.6)}}70%,100%{box-shadow:0 0 0 14px ${rgba(accent, 0)}}}` +
    `@keyframes bounce{0%,80%,100%{transform:translateY(0)}88%{transform:translateY(-7px)}94%{transform:translateY(2px)}}` +
    `.an--pulse{animation:pulse 2.2s ease-in-out infinite}.an--wiggle{animation:wiggle 3.2s ease-in-out infinite}.an--glow{animation:glow 2s ease-out infinite}.an--bounce{animation:bounce 2.6s ease-in-out infinite}` +
    (entrance ? `${entrance}.in{animation:in .55s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--i,0) * 55ms)}` : "") +
    `@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}` +
    `@media (max-width:380px){.cd__grid div{min-width:52px}.btn{min-height:52px}}` +
    `@media print{.bg{display:none}body{color:#000}.btn{box-shadow:none;border:1px solid #000;background:none;color:#000}}` +
    (opts.mode === "preview"
      ? `.is-static .in{animation:none}.blk--sched{position:relative;opacity:.5}.blk--sched::after{content:attr(data-note);position:absolute;top:-8px;inset-inline-end:8px;padding:2px 8px;border-radius:999px;background:var(--text);color:var(--bg);font:600 11px/1.5 system-ui,sans-serif}` +
        `[data-id]{cursor:pointer}.blk--sel{outline:2px dashed var(--accent);outline-offset:4px;border-radius:6px}`
      : "")
  );
}

interface Ctx {
  doc: PageDoc;
  opts: RenderOptions;
  now: number;
  needs: { tick: boolean; video: boolean };
}

function img(ctx: Ctx, id: string | null, alt: string, cls = ""): string {
  const a = id ? ctx.doc.assets[id] : null;
  if (!a) return "";
  const size = a.width && a.height ? ` width="${a.width}" height="${a.height}"` : "";
  return `<img${cls ? ` class="${cls}"` : ""} src="${esc(ctx.opts.assetUrl(a))}" alt="${esc(alt)}"${size} loading="lazy" decoding="async">`;
}

function linkAttrs(href: string, newTab: boolean): string {
  const external = /^https?:/i.test(href);
  return `href="${esc(href)}"${newTab && external ? ' target="_blank"' : ""}${external ? ' rel="noopener noreferrer"' : ""}`;
}

function button(opts: { href: string; label: string; sub?: string; lead?: string; cls?: string; extra?: string; newTab?: boolean }): string {
  const lead = opts.lead ? `<span class="btn__lead">${opts.lead}</span>` : "";
  const trail = opts.lead ? `<span class="btn__trail" aria-hidden="true"></span>` : "";
  const label = `<span class="btn__label">${esc(opts.label)}${opts.sub ? `<span class="btn__sub">${esc(opts.sub)}</span>` : ""}</span>`;
  const cls = `btn${opts.cls ? ` ${opts.cls}` : ""}`;
  if (!opts.href) {
    // A link that failed validation is shown as plain, inert text so nothing unsafe is exported.
    return `<span class="${cls} btn--off" aria-disabled="true">${lead}${label}${trail}</span>`;
  }
  return `<a class="${cls}" ${linkAttrs(opts.href, opts.newTab ?? false)}${opts.extra ?? ""}>${lead}${label}${trail}</a>`;
}

function linkBlock(ctx: Ctx, b: LinkBlock): string {
  const href = safeUrl(b.url);
  const lead =
    b.leading === "icon" ? iconSvg(b.icon, { size: 22 }) : b.leading === "thumb" ? img(ctx, b.thumbId, "") : "";
  const cls = [b.highlight ? "btn--hl" : "", b.animation !== "none" ? `an--${b.animation}` : ""].filter(Boolean).join(" ");
  return button({ href, label: b.title || href, sub: b.subtitle, lead, cls, newTab: b.newTab });
}

function renderBlock(ctx: Ctx, b: Block): string {
  switch (b.type) {
    case "link":
      return linkBlock(ctx, b);
    case "header":
      return b.text.trim() ? `<h2 class="hd">${esc(b.text)}</h2>` : "";
    case "text":
      return b.text.trim() ? `<p class="tx tx--${b.align}${b.card ? " tx--card" : ""}">${esc(b.text.trim())}</p>` : "";
    case "image": {
      const picture = img(ctx, b.assetId, b.alt);
      if (!picture) return "";
      const href = b.url.trim() ? safeUrl(b.url) : "";
      const inner = href ? `<a ${linkAttrs(href, true)}>${picture}</a>` : picture;
      return `<figure class="im im--${b.ratio}">${inner}${b.caption.trim() ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
    }
    case "grid": {
      const cells = b.items
        .map((it) => {
          const picture = img(ctx, it.assetId, it.alt);
          if (!picture) return "";
          const href = it.url.trim() ? safeUrl(it.url) : "";
          return `<li>${href ? `<a ${linkAttrs(href, true)}>${picture}</a>` : picture}</li>`;
        })
        .join("");
      return cells ? `<ul class="gr gr--${b.columns}">${cells}</ul>` : "";
    }
    case "divider":
      if (b.style === "line") return `<hr class="dv dv--line">`;
      if (b.style === "dots") return `<div class="dv dv--dots" role="separator"><i></i><i></i><i></i></div>`;
      if (b.style === "wave")
        return `<svg class="dv dv--wave" role="separator" viewBox="0 0 140 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" preserveAspectRatio="none"><path d="M2 6c8-6 14-6 22 0s14 6 22 0 14-6 22 0 14 6 22 0 14-6 22 0 14 6 22 0"/></svg>`;
      return `<div class="dv dv--space" aria-hidden="true"></div>`;
    case "social": {
      const items = b.items
        .map((it) => {
          const href = safeUrl(it.url);
          if (!href) return "";
          const p = getPlatform(it.platform);
          const label = pageText(ctx.doc.settings.lang, p.label);
          return `<li><a ${linkAttrs(href, true)} title="${esc(label)}">${iconSvg(p.icon)}<span class="sr">${esc(label)}</span></a></li>`;
        })
        .join("");
      return items ? `<ul class="so so--${b.style} so--${b.size}">${items}</ul>` : "";
    }
    case "video": {
      const v = parseVideo(b.url);
      if (!v) return "";
      ctx.needs.video = true;
      const title = b.title.trim() || pageText(ctx.doc.settings.lang, "Watch the video");
      const poster = img(ctx, b.posterId, "", "vd__poster");
      return (
        `<div class="vd"><a class="vd__link" ${linkAttrs(v.watchUrl, true)} data-embed="${esc(v.embedUrl)}" data-title="${esc(title)}">` +
        `${poster}${poster ? '<span class="vd__shade"></span>' : ""}` +
        `<span class="vd__play"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg></span>` +
        `<span class="vd__title">${esc(title)}</span>` +
        `<span class="vd__note">${esc(pageText(ctx.doc.settings.lang, "Plays from {provider}. Nothing loads until you press play.", { provider: v.providerName }))}</span></a></div>`
      );
    }
    case "contact": {
      const href = contactHref(b);
      return button({ href, label: b.label || pageText(ctx.doc.settings.lang, "Contact"), lead: iconSvg(CONTACT_ICON[b.kind], { size: 22 }), newTab: b.kind === "link" });
    }
    case "vcard": {
      if (![b.firstName, b.lastName, b.org].some((s) => s.trim())) return "";
      const href = ctx.opts.vcardHref(b);
      return `<a class="btn" href="${esc(href)}" download="${esc(vcardFileName(b))}"><span class="btn__lead">${iconSvg("user-plus", { size: 22 })}</span><span class="btn__label">${esc(b.label || pageText(ctx.doc.settings.lang, "Save contact"))}</span><span class="btn__trail" aria-hidden="true"></span></a>`;
    }
    case "countdown": {
      const ms = Date.parse(b.target);
      if (!Number.isFinite(ms)) return "";
      ctx.needs.tick = true;
      const lang = ctx.doc.settings.lang;
      const units: [string, string][] = [
        ["d", unitLabel(lang, "day", "days")],
        ["h", unitLabel(lang, "hour", "hr")],
        ["m", unitLabel(lang, "minute", "min")],
        ["s", unitLabel(lang, "second", "sec")],
      ];
      return (
        `<div class="cd" data-cd="${ms}">` +
        (b.title.trim() ? `<p class="cd__title">${esc(b.title)}</p>` : "") +
        `<div class="cd__grid" role="timer" hidden>${units.map(([u, l]) => `<div><b data-u="${u}">00</b><span>${esc(l)}</span></div>`).join("")}</div>` +
        `<p class="cd__done" hidden>${esc(b.doneText || pageText(ctx.doc.settings.lang, "It's time!"))}</p>` +
        `<p class="cd__date"><time datetime="${esc(new Date(ms).toISOString())}">${esc(formatDate(lang, b.target))}</time></p></div>`
      );
    }
    case "faq": {
      const items = b.items
        .filter((it) => it.q.trim())
        .map((it) => `<details class="fq__i"><summary><span>${esc(it.q)}</span>${iconSvg("chevron-down", { size: 18 })}</summary><div class="fq__a">${esc(it.a.trim())}</div></details>`)
        .join("");
      if (!items) return "";
      return `<section class="fq">${b.title.trim() ? `<h2 class="hd">${esc(b.title)}</h2>` : ""}${items}</section>`;
    }
  }
}

function defaultFavicon(doc: PageDoc): string {
  // The first whole character: cutting an emoji or a fancy letter in half leaves a broken character that
  // encodeURIComponent refuses, which used to crash the builder on every visit.
  const first = Array.from((doc.profile.name.trim() || pageTitle(doc)).replace(/^@/, ""))[0] ?? "";
  const letter = first.toUpperCase() || "•";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${doc.theme.colors.accent}"/><text x="32" y="44" text-anchor="middle" font-family="system-ui,sans-serif" font-size="36" font-weight="700" fill="${readableOn(doc.theme.colors.accent)}">${esc(letter)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function renderPage(doc: PageDoc, opts: RenderOptions): Rendered {
  const now = opts.now ?? Date.now();
  const ctx: Ctx = { doc, opts, now, needs: { tick: false, video: false } };
  const p = doc.profile;
  const preview = opts.mode === "preview";

  const avatar = p.avatarId && doc.assets[p.avatarId]
    ? `<span class="av av--${p.avatarShape}${p.avatarRing ? " av--ring" : ""}">${img(ctx, p.avatarId, p.name ? pageText(doc.settings.lang, "Portrait of {name}", { name: p.name }) : pageText(doc.settings.lang, "Profile picture")).replace(' loading="lazy"', "")}</span>`
    : "";
  const verified = p.verified
    ? iconSvg("badge-check", { className: "vf", size: 20, stroke: 2.4 }).replace('aria-hidden="true" focusable="false"', () => `role="img" aria-label="${esc(pageText(doc.settings.lang, "Verified"))}" focusable="false"`)
    : "";
  const profile =
    avatar || p.name.trim() || p.handle.trim() || p.bio.trim()
      ? `<header class="profile in"${preview ? ' data-id="profile"' : ""} style="--i:0">${avatar}` +
        (p.name.trim() ? `<h1 class="name">${esc(p.name)}${verified}</h1>` : "") +
        (p.handle.trim() ? `<p class="handle">${esc(p.handle)}</p>` : "") +
        (p.bio.trim() ? `<p class="bio">${esc(p.bio.trim())}</p>` : "") +
        `</header>`
      : "";

  let index = 1;
  const blocks = doc.blocks
    .filter((b) => b.visible)
    .map((b) => {
      const inner = renderBlock(ctx, b);
      if (!inner) return "";
      let attrs = "";
      let cls = "blk in";
      if (b.type === "link" && (b.schedule.from || b.schedule.until)) {
        if (preview) {
          if (!inRange(now, b.schedule.from, b.schedule.until)) {
            cls += " blk--sched";
            attrs += ` data-note="${b.schedule.from && now < Date.parse(b.schedule.from) ? esc(t("Scheduled")) : esc(t("Ended"))}"`;
          }
        } else {
          ctx.needs.tick = true;
          if (b.schedule.from) attrs += ` data-from="${Date.parse(b.schedule.from)}"`;
          if (b.schedule.until) attrs += ` data-until="${Date.parse(b.schedule.until)}"`;
          attrs += " hidden";
        }
      }
      if (preview) attrs += ` data-id="${esc(b.id)}"`;
      return `<div class="${cls}" style="--i:${index++}"${attrs}>${inner}</div>`;
    })
    .join("");

  const footer = doc.settings.footer.trim() ? `<footer class="foot">${esc(doc.settings.footer)}</footer>` : "";
  const body = `<div class="bg" aria-hidden="true"></div><main class="page">${profile}<div class="blocks">${blocks}</div>${footer}</main>`;

  const css = buildCss(doc, opts);
  const script = preview || opts.noScript ? "" : buildScript(ctx.needs);
  const title = pageTitle(doc);
  const description = pageDescription(doc);
  const lang = doc.settings.lang;
  const dir = doc.settings.dir;
  const canonical = safeUrl(doc.settings.url, { webOnly: true });
  const favicon = doc.settings.faviconId && doc.assets[doc.settings.faviconId] ? (opts.faviconHref ?? opts.assetUrl(doc.assets[doc.settings.faviconId])) : defaultFavicon(doc);
  const social = opts.socialImageUrl ? safeUrl(opts.socialImageUrl, { webOnly: true }) : "";
  const socialAsset = doc.settings.socialImageId ? doc.assets[doc.settings.socialImageId] : null;

  const csp = [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    `script-src ${script ? (opts.scriptSrc ?? "'unsafe-inline'") : "'none'"}`,
    ...(ctx.needs.video ? ["frame-src https://www.youtube-nocookie.com https://player.vimeo.com"] : []),
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");

  const head = [
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">`,
    `<title>${esc(title)}</title>`,
    description ? `<meta name="description" content="${esc(description)}">` : "",
    doc.settings.noindex ? `<meta name="robots" content="noindex">` : "",
    canonical ? `<link rel="canonical" href="${esc(canonical)}">` : "",
    `<meta name="theme-color" content="${baseBackground(doc.theme)}">`,
    `<link rel="icon" href="${esc(favicon)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(title)}">`,
    description ? `<meta property="og:description" content="${esc(description)}">` : "",
    canonical ? `<meta property="og:url" content="${esc(canonical)}">` : "",
    social ? `<meta property="og:image" content="${esc(social)}">` : "",
    social && socialAsset?.width ? `<meta property="og:image:width" content="${socialAsset.width}"><meta property="og:image:height" content="${socialAsset.height}">` : "",
    `<meta name="twitter:card" content="${social ? "summary_large_image" : "summary"}">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    description ? `<meta name="twitter:description" content="${esc(description)}">` : "",
    social ? `<meta name="twitter:image" content="${esc(social)}">` : "",
    `<style>${css}</style>`,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<!doctype html>\n<html lang="${esc(lang)}" dir="${dir}">\n<head>\n${head}\n</head>\n<body>\n${body}\n${script ? `<script>${script}</script>\n` : ""}</body>\n</html>\n`;

  return { lang, dir, title, description, css, body, script, html, usesFrames: ctx.needs.video };
}

/** Lists the problems `checkUrl` finds in a document's links, for the editor and the export dialog. */
export function linkProblems(doc: PageDoc): { blockId: string; message: string }[] {
  const out: { blockId: string; message: string }[] = [];
  const test = (blockId: string, value: string, what: string, webOnly = false, required = true) => {
    if (!value.trim()) {
      if (required) out.push({ blockId, message: t("{item} has no link.", { item: what }) });
      return;
    }
    const r = checkUrl(value, { webOnly });
    if (!r.ok) out.push({ blockId, message: `${what}: ${r.message}` });
  };
  for (const b of doc.blocks) {
    if (!b.visible) continue;
    if (b.type === "link") test(b.id, b.url, `${t("Link")} "${b.title || t("Untitled")}"`);
    else if (b.type === "image") test(b.id, b.url, t("Image link"), false, false);
    else if (b.type === "grid") b.items.forEach((it) => test(b.id, it.url, t("Grid image link"), false, false));
    else if (b.type === "social") b.items.forEach((it) => test(b.id, it.url, t("{platform} icon", { platform: it.platform === "medium" ? "Medium" : t(getPlatform(it.platform).label) })));
    else if (b.type === "video") {
      if (!parseVideo(b.url)) out.push({ blockId: b.id, message: t(b.url.trim() ? "Video: only YouTube and Vimeo links can be embedded." : "Video has no link.") });
    } else if (b.type === "contact") {
      if (!contactHref(b)) out.push({ blockId: b.id, message: `${t("Contact button")} "${b.label || t("Contact")}": ${t(b.kind === "email" ? "The email address is not valid." : b.kind === "link" ? "This link is not valid. Check for typos." : "Enter a valid number or user name.")}` });
    }
  }
  return out;
}
