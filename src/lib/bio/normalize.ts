import { DEFAULT_CAMPAIGN } from "./campaign";
import { cleanHex, isHex } from "./color";
import { createBlock, DEFAULT_PROFILE, DEFAULT_SETTINGS, uid } from "./defaults";
import { isFontId } from "./fonts";
import { isIcon, isPlatform } from "./icons";
import { PATTERNS } from "./patterns";
import { isArt, WORD_MAX } from "./stickers";
import { cloneTheme, DEFAULT_THEME } from "./themes";
import { AVATAR_SHAPES, BUTTON_SHAPES, BUTTON_STYLES, DOC_VERSION } from "./types";
import type { Asset, Background, Block, Campaign, PageDoc, PageSettings, Profile, Sticker, Theme } from "./types";

/**
 * Rebuilds a document from untrusted data (a JSON import, or whatever is in browser storage).
 *
 * Nothing is copied through as-is: every field is read by name, checked against the type and
 * the allowed values, and replaced by a default when it does not fit. Colours must be hex,
 * numbers are clamped, images must be base64 data URLs of a known image type. This is what
 * makes it safe to write theme values into CSS later.
 */

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const obj = (v: unknown): Raw => (isObj(v) ? v : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function str(v: unknown, fallback = "", max = 2000): string {
  if (typeof v !== "string") return fallback;
  // Drop control characters other than tab and line breaks.
  // Half of a surrogate pair (also one cut in two by the length limit) is dropped: encoding it throws.
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").slice(0, max).replace(/\p{Cs}/gu, "");
}
function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}
const bool = (v: unknown, fallback = false): boolean => (typeof v === "boolean" ? v : fallback);
function oneOf<T extends string | number>(v: unknown, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly unknown[]).includes(v) ? (v as T) : fallback;
}
function id(v: unknown, prefix: string): string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : uid(prefix);
}
function iso(v: unknown): string {
  if (typeof v !== "string" || !v) return "";
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : "";
}

const MIMES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"] as const;
const DATA_URL = /^data:(image\/(?:png|jpeg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/]+={0,2})$/;
/** A 1920 px transparent PNG kept as PNG can reach well past 6 MB of base64; anything over the limit is dropped on load. */
const MAX_ASSET = 20_000_000;

const SHAPES = new Set(["svg", "g", "defs", "linearGradient", "radialGradient", "stop", "rect", "path", "circle", "ellipse", "line", "polyline", "polygon"]);
/**
 * Pictures of visitors are always redrawn as PNG or JPEG. SVG comes from the examples alone, and those hold shapes and nothing else.
 * In the folder of an export such a file could be opened by itself, so one that could run or fetch something is dropped.
 */
function isDrawing(base64: string): boolean {
  try {
    const text = atob(base64);
    return text.startsWith("<svg ") && !/\son\w+\s*=|href\s*=/i.test(text) && [...text.matchAll(/<\/?([^\s/>]*)/g)].every(([, tag]) => SHAPES.has(tag));
  } catch {
    return false;
  }
}

function asset(v: unknown, key: string): Asset | null {
  const a = obj(v);
  if (typeof a.dataUrl !== "string" || a.dataUrl.length > MAX_ASSET) return null;
  const m = DATA_URL.exec(a.dataUrl);
  if (!m) return null;
  // Base64 of an impossible length cannot be decoded, and the preview would throw on it.
  if (m[2].includes("=") ? m[2].length % 4 !== 0 : m[2].length % 4 === 1) return null;
  if (m[1] === "image/svg+xml" && !isDrawing(m[2])) return null;
  return {
    id: key,
    mime: oneOf(m[1], MIMES, "image/png"),
    dataUrl: a.dataUrl,
    width: Math.round(num(a.width, 0, 0, 20000)),
    height: Math.round(num(a.height, 0, 0, 20000)),
    name: str(a.name, "image", 120),
  };
}

function profile(v: unknown, has: (id: unknown) => string | null): Profile {
  const p = obj(v);
  return {
    avatarId: has(p.avatarId),
    avatarShape: oneOf(p.avatarShape, AVATAR_SHAPES, DEFAULT_PROFILE.avatarShape),
    avatarSize: Math.round(num(p.avatarSize, DEFAULT_PROFILE.avatarSize, 56, 160)),
    avatarRing: bool(p.avatarRing, true),
    name: str(p.name, "", 80),
    handle: str(p.handle, "", 60),
    bio: str(p.bio, "", 400),
    verified: bool(p.verified, false),
  };
}

function background(v: unknown, has: (id: unknown) => string | null): Background {
  const b = obj(v);
  const g = obj(b.gradient);
  const p = obj(b.pattern);
  const d = DEFAULT_THEME.background;
  const imageId = has(b.imageId);
  let type = oneOf(b.type, ["color", "gradient", "pattern", "image"] as const, "color");
  if (type === "image" && !imageId) type = "color";
  return {
    type,
    color: cleanHex(b.color, d.color),
    pattern: {
      kind: oneOf(p.kind, PATTERNS, d.pattern.kind),
      ink: cleanHex(p.ink, d.pattern.ink),
      size: Math.round(num(p.size, d.pattern.size, 12, 160)),
    },
    gradient: {
      kind: oneOf(g.kind, ["linear", "radial"] as const, "linear"),
      angle: Math.round(num(g.angle, d.gradient.angle, 0, 360)),
      from: cleanHex(g.from, d.gradient.from),
      via: g.via == null ? null : cleanHex(g.via, d.gradient.from),
      to: cleanHex(g.to, d.gradient.to),
    },
    imageId,
    overlay: cleanHex(b.overlay, d.overlay),
    overlayOpacity: Math.round(num(b.overlayOpacity, d.overlayOpacity, 0, 100)),
    blur: Math.round(num(b.blur, 0, 0, 24)),
    sheet: bool(b.sheet),
  };
}

function theme(v: unknown, has: (id: unknown) => string | null, classic: boolean): Theme {
  if (!isObj(v)) return cloneTheme(DEFAULT_THEME);
  const t = obj(v);
  const c = obj(t.colors);
  const b = obj(t.button);
  const f = obj(t.fonts);
  const s = obj(t.spacing);
  const a = obj(t.animation);
  const d = DEFAULT_THEME;
  return {
    preset: str(t.preset, "custom", 40).replace(/[^a-z0-9-]/gi, ""),
    background: background(t.background, has),
    colors: {
      text: cleanHex(c.text, d.colors.text),
      accent: cleanHex(c.accent, d.colors.accent),
      buttonBg: cleanHex(c.buttonBg, d.colors.buttonBg),
      buttonText: cleanHex(c.buttonText, d.colors.buttonText),
      shadow: cleanHex(c.shadow, d.colors.shadow),
    },
    button: {
      style: oneOf(b.style, BUTTON_STYLES, d.button.style),
      shape: oneOf(b.shape, BUTTON_SHAPES, d.button.shape),
    },
    fonts: {
      heading: isFontId(f.heading) ? f.heading : d.fonts.heading,
      body: isFontId(f.body) ? f.body : d.fonts.body,
      size: oneOf(f.size, ["sm", "md", "lg"] as const, "md"),
      // Version 1 always set the name in 1.6 sizes of the running text.
      scale: Math.round(num(f.scale, 1.6, 1.2, 5) * 100) / 100,
    },
    spacing: {
      gap: Math.round(num(s.gap, d.spacing.gap, 6, 32)),
      width: Math.round(num(s.width, d.spacing.width, 360, 760)),
      padding: Math.round(num(s.padding, d.spacing.padding, 12, 48)),
    },
    animation: {
      entrance: oneOf(a.entrance, ["none", "fade", "rise", "pop"] as const, d.animation.entrance),
      hover: oneOf(a.hover, ["none", "lift", "grow", "tilt"] as const, d.animation.hover),
    },
    ...(classic || t.classic === true ? { classic: true } : {}),
  };
}

function campaign(v: unknown): Campaign {
  const c = obj(v);
  const d = DEFAULT_CAMPAIGN;
  return { on: bool(c.on), source: str(c.source, d.source, 60), medium: str(c.medium, d.medium, 60), name: str(c.name, "", 60), each: bool(c.each, d.each) };
}

/** `parts` are the places a sticker can be on. One without a drawing, a picture or a place is dropped. */
function sticker(v: unknown, parts: ReadonlySet<string>, has: (id: unknown) => string | null): Sticker | null {
  const s = obj(v);
  const art = isArt(s.art) ? s.art : null;
  const assetId = art ? null : has(s.assetId);
  const on = typeof s.on === "string" && parts.has(s.on) ? s.on : "";
  if ((!art && !assetId) || !on) return null;
  return {
    id: id(s.id, "st"),
    art,
    assetId,
    on,
    h: oneOf(s.h, [0, 0.5, 1] as const, 0.5),
    v: oneOf(s.v, [0, 0.5, 1] as const, 0),
    x: Math.round(num(s.x, 0, -1500, 1500)),
    y: Math.round(num(s.y, 0, -4000, 4000)),
    size: Math.round(num(s.size, 72, 16, 480)),
    turn: Math.round(num(s.turn, 0, -180, 180)),
    flip: bool(s.flip),
    behind: bool(s.behind),
    colour: isHex(s.colour) ? cleanHex(s.colour, "") : "",
    second: isHex(s.second) ? cleanHex(s.second, "") : "",
    text: str(s.text, "", WORD_MAX).replace(/\s+/g, " "),
    bare: bool(s.bare),
  };
}

function settings(v: unknown, has: (id: unknown) => string | null): PageSettings {
  const s = obj(v);
  const lang = str(s.lang, "en", 20);
  return {
    title: str(s.title, "", 120),
    description: str(s.description, "", 320),
    url: str(s.url, "", URL_MAX),
    faviconId: has(s.faviconId),
    socialImageId: has(s.socialImageId),
    lang: /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang) ? lang : DEFAULT_SETTINGS.lang,
    dir: oneOf(s.dir, ["ltr", "rtl"] as const, "ltr"),
    noindex: bool(s.noindex, false),
    footer: str(s.footer, "", 160),
    campaign: campaign(s.campaign),
  };
}

const URL_MAX = 2000;

function block(v: unknown, has: (id: unknown) => string | null): Block | null {
  const b = obj(v);
  const base = { id: id(b.id, "b"), visible: bool(b.visible, true) };
  switch (b.type) {
    case "link": {
      const sch = obj(b.schedule);
      return {
        ...base,
        type: "link",
        title: str(b.title, "", 120),
        subtitle: str(b.subtitle, "", 160),
        url: str(b.url, "", URL_MAX),
        leading: oneOf(b.leading, ["none", "icon", "thumb"] as const, "none"),
        icon: isIcon(b.icon) ? b.icon : "link",
        thumbId: has(b.thumbId),
        highlight: bool(b.highlight),
        animation: oneOf(b.animation, ["none", "pulse", "wiggle", "glow", "bounce"] as const, "none"),
        newTab: bool(b.newTab),
        schedule: { from: iso(sch.from), until: iso(sch.until) },
      };
    }
    case "header":
      return { ...base, type: "header", text: str(b.text, "", 120) };
    case "text":
      return { ...base, type: "text", text: str(b.text, "", 4000), align: oneOf(b.align, ["start", "center", "end"] as const, "center"), card: bool(b.card) };
    case "image":
      return {
        ...base,
        type: "image",
        assetId: has(b.assetId),
        alt: str(b.alt, "", 200),
        caption: str(b.caption, "", 200),
        url: str(b.url, "", URL_MAX),
        ratio: oneOf(b.ratio, ["auto", "square", "wide", "tall"] as const, "auto"),
      };
    case "grid":
      return {
        ...base,
        type: "grid",
        columns: oneOf(b.columns, [2, 3] as const, 2),
        items: arr(b.items)
          .slice(0, 24)
          .map((it) => {
            const i = obj(it);
            return { id: id(i.id, "g"), assetId: has(i.assetId), alt: str(i.alt, "", 200), url: str(i.url, "", URL_MAX) };
          }),
      };
    case "divider":
      return { ...base, type: "divider", style: oneOf(b.style, ["line", "dots", "wave", "space"] as const, "line") };
    case "social":
      return {
        ...base,
        type: "social",
        style: oneOf(b.style, ["plain", "filled", "outline"] as const, "plain"),
        size: oneOf(b.size, ["sm", "md", "lg"] as const, "md"),
        items: arr(b.items)
          .slice(0, 24)
          .map((it) => {
            const i = obj(it);
            return { id: id(i.id, "s"), platform: isPlatform(i.platform) ? i.platform : "website", url: str(i.url, "", URL_MAX) };
          }),
      };
    case "video":
      return { ...base, type: "video", url: str(b.url, "", URL_MAX), title: str(b.title, "", 120), posterId: has(b.posterId) };
    case "contact":
      return {
        ...base,
        type: "contact",
        kind: oneOf(b.kind, ["email", "phone", "sms", "whatsapp", "telegram", "link"] as const, "email"),
        value: str(b.value, "", URL_MAX),
        label: str(b.label, "", 120),
        message: str(b.message, "", 300),
      };
    case "vcard":
      return {
        ...base,
        type: "vcard",
        label: str(b.label, "", 120),
        firstName: str(b.firstName, "", 80),
        lastName: str(b.lastName, "", 80),
        org: str(b.org, "", 120),
        role: str(b.role, "", 120),
        phone: str(b.phone, "", 40),
        email: str(b.email, "", 160),
        website: str(b.website, "", URL_MAX),
        address: str(b.address, "", 240),
        note: str(b.note, "", 300),
      };
    case "countdown":
      return {
        ...base,
        type: "countdown",
        title: str(b.title, "", 120),
        target: iso(b.target) || (createBlock("countdown") as { target: string }).target,
        doneText: str(b.doneText, "", 120),
      };
    case "faq":
      return {
        ...base,
        type: "faq",
        title: str(b.title, "", 120),
        items: arr(b.items)
          .slice(0, 40)
          .map((it) => {
            const i = obj(it);
            return { id: id(i.id, "q"), q: str(i.q, "", 200), a: str(i.a, "", 2000) };
          }),
      };
    default:
      return null;
  }
}

/** Collects every asset ID a document refers to. */
export function usedAssetIds(doc: Pick<PageDoc, "profile" | "blocks" | "stickers" | "theme" | "settings">): Set<string> {
  const ids = new Set<string>();
  const add = (v: string | null) => v && ids.add(v);
  add(doc.profile.avatarId);
  add(doc.theme.background.imageId);
  add(doc.settings.faviconId);
  add(doc.settings.socialImageId);
  for (const b of doc.blocks) {
    if (b.type === "link") add(b.thumbId);
    else if (b.type === "image") add(b.assetId);
    else if (b.type === "grid") b.items.forEach((i) => add(i.assetId));
    else if (b.type === "video") add(b.posterId);
  }
  for (const one of doc.stickers) add(one.assetId);
  return ids;
}

/** More than anybody needs, and few enough that every phone can draw them. */
export const MAX_STICKERS = 60;
/** Nobody scrolls this far. It keeps a broken file from bringing the browser down. */
export const MAX_BLOCKS = 500;
const MAX_ASSETS = 3000;

export class DocError extends Error {}

export function normalizeDoc(input: unknown, opts: { newId?: boolean } = {}): PageDoc {
  if (!isObj(input)) throw new DocError("This file is not a LinkBio page.");
  if (!isObj(input.profile) && !Array.isArray(input.blocks)) throw new DocError("This file is not a LinkBio page.");
  if (typeof input.version === "number" && input.version > DOC_VERSION) {
    throw new DocError("This page was made with a newer version of LinkBio.");
  }

  const assets: Record<string, Asset> = {};
  for (const [key, value] of Object.entries(obj(input.assets)).slice(0, MAX_ASSETS)) {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(key)) continue;
    const a = asset(value, key);
    if (a) assets[key] = a;
  }
  const has = (v: unknown): string | null => (typeof v === "string" && Object.prototype.hasOwnProperty.call(assets, v) ? v : null);

  const blocks: Block[] = [];
  const seen = new Set<string>();
  for (const raw of arr(input.blocks).slice(0, MAX_BLOCKS)) {
    const b = block(raw, has);
    if (!b) continue;
    if (seen.has(b.id)) b.id = uid("b");
    seen.add(b.id);
    blocks.push(b);
  }

  const parts = new Set(["profile", ...seen]);
  const stickers: Sticker[] = [];
  const taken = new Set<string>();
  for (const raw of arr(input.stickers).slice(0, MAX_STICKERS)) {
    const one = sticker(raw, parts, has);
    if (!one) continue;
    if (taken.has(one.id)) one.id = uid("st");
    taken.add(one.id);
    stickers.push(one);
  }

  const now = Date.now();
  const doc: PageDoc = {
    version: DOC_VERSION,
    id: opts.newId ? uid("p") : id(input.id, "p"),
    name: str(input.name, "Untitled page", 80) || "Untitled page",
    createdAt: num(input.createdAt, now, 0, 8.64e15),
    updatedAt: num(input.updatedAt, now, 0, 8.64e15),
    profile: profile(input.profile, has),
    blocks,
    stickers,
    theme: theme(input.theme, has, input.version === 1),
    settings: settings(input.settings, has),
    assets,
  };
  // Drop images nothing points to any more.
  const used = usedAssetIds(doc);
  for (const key of Object.keys(doc.assets)) if (!used.has(key)) delete doc.assets[key];
  return doc;
}
