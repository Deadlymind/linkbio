import { t } from "@/i18n";
import { tagged } from "./campaign";
import { readableOn } from "./color";
import { pageCss } from "./css";
import { type Alphabet, type FontDef, getFont } from "./fonts";
import { getPlatform, iconSvg } from "./icons";
import { baseBackground } from "./look";
import { pageText } from "./page-copy";
import { buildScript } from "./runtime";
import { getArt, stickerSvg } from "./stickers";
import type { Asset, Block, ContactKind, LinkBlock, PageDoc, Sticker, VCardBlock } from "./types";
import { contactHref, parseVideo, prettyUrl, safeUrl } from "./url";
import { vcardFileName } from "./vcard";

/**
 * Turns a document into a web page. This one function feeds the workspace, the phones on the home
 * page and the export, so what you see while editing is what gets downloaded.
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

export interface RenderOptions {
  /** "mini" is a still copy without entrance, for the small phones of the app itself. */
  mode: "preview" | "export" | "mini";
  /** Address to use for an image: a data URL, a blob URL or a relative file path. */
  assetUrl: (asset: Asset) => string;
  /** Address to use for a bundled font file. */
  fontUrl: (font: FontDef, part?: Alphabet) => string;
  /** Where the "save contact" button points. */
  vcardHref: (block: VCardBlock) => string;
  /** Absolute address of the social preview image, when there is one that crawlers can fetch. */
  socialImageUrl?: string | null;
  /** Overrides the favicon address (ZIP export). */
  faviconHref?: string | null;
  /** Leave the inline script out, also in the export. */
  noScript?: boolean;
  /** Content-Security-Policy `script-src` value for the export. */
  scriptSrc?: string;
  now?: number;
}

/** What somebody reads on a page, by the font it is set in. Taken from the finished markup, so nothing is forgotten and nothing hidden is counted. */
export function wordsOf(body: string): { heading: string; text: string } {
  let heading = "";
  const text = body.replace(/<(h1|h2|p) class="(?:name|hd|cd__title|cd__done)[^>]*>[\s\S]*?<\/\1>|<text[^>]*>[\s\S]*?<\/text>/g, (found) => {
    heading += found;
    return "";
  });
  const read = (markup: string) => markup.replace(/<[^>]*>/g, " ");
  return { heading: read(heading), text: read(text) };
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
  // A button without a word and without an address says nothing to anybody.
  if (!href && !b.title.trim()) return "";
  const lead =
    b.leading === "icon" ? iconSvg(b.icon, { size: 22 }) : b.leading === "thumb" ? img(ctx, b.thumbId, "") : "";
  const cls = [b.highlight ? "btn--hl" : "", b.animation !== "none" ? `an--${b.animation}` : ""].filter(Boolean).join(" ");
  return button({ href: tagged(href, ctx.doc.settings.campaign, b.title), label: b.title.trim() || prettyUrl(href), sub: b.subtitle, lead, cls, newTab: b.newTab });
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
      const href = tagged(safeUrl(b.url), ctx.doc.settings.campaign, b.alt || b.caption);
      const inner = href ? `<a ${linkAttrs(href, true)}>${picture}</a>` : picture;
      return `<figure class="im im--${b.ratio}">${inner}${b.caption.trim() ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
    }
    case "grid": {
      const cells = b.items
        .map((it) => {
          const picture = img(ctx, it.assetId, it.alt);
          if (!picture) return "";
          const href = tagged(safeUrl(it.url), ctx.doc.settings.campaign, it.alt);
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

/** What the workspace shows in the place of a block that would leave nothing on the page. */
function emptyNote(b: Block): string {
  switch (b.type) {
    case "link":
      return t("This button needs a title and an address.");
    case "header":
    case "text":
      return t("This text is empty.");
    case "image":
      return t("Choose a picture for this block.");
    case "grid":
      return t("Add pictures to this grid.");
    case "social":
      return t("Add addresses to these icons.");
    case "video":
      return t("Paste a YouTube or Vimeo address.");
    case "vcard":
      return t("This contact card needs a name or a company.");
    case "countdown":
      return t("Choose a date for this countdown.");
    case "faq":
      return t("Add a question.");
    default:
      return "";
  }
}

/** Room for a sticker beside its part on the narrowest phones: half of what is left there of the screen. */
const BESIDE = 14;

/**
 * How far from the left side of its part the middle of a sticker is. Beside a column in the middle of
 * a wide window there is much room, on a phone hardly any: it then stays at the edge of the screen.
 */
export function across({ h, x }: Pick<Sticker, "h" | "x">, screen: string): string {
  const left = `calc(${h * 100}% + ${x}px)`;
  // On a phone a part is about 300 pixels wide.
  const at = h * 300 + x;
  if (at < -BESIDE) return `max(${left},calc(50% - ${screen}/2 + 12px))`;
  if (at > 300 + BESIDE) return `min(${left},calc(50% + ${screen}/2 - 12px))`;
  return left;
}

/** The stickers that belong to one part of the page. They stand inside it and move along with it. */
function stickersOn(ctx: Ctx, on: string): string {
  const { doc, opts } = ctx;
  return doc.stickers
    .filter((one) => one.on === on)
    .map((one) => {
      const art = one.art ? getArt(one.art) : undefined;
      const inner = art ? stickerSvg(art, { colour: one.colour, second: one.second, text: one.text, bare: one.bare, wide: getFont(doc.theme.fonts.heading).wide }) : img(ctx, one.assetId, "").replace(' loading="lazy"', "");
      if (!inner) return "";
      const cls = ["st", one.behind && "st--back", art?.group === "shapes" && "st--flat", !art && !one.bare && "st--cut"].filter(Boolean).join(" ");
      const place = [`left:${across(one, opts.mode === "mini" ? "390px" : "100vw")}`, `top:calc(${one.v * 100}% + ${one.y}px)`, `--s:${one.size}px`, one.turn ? `--r:${one.turn}deg` : "", one.flip ? "--f:-1" : ""].filter(Boolean).join(";");
      // A word on a sticker is information, everything else is decoration.
      const word = art?.word ? one.text.trim() || art.word.text : "";
      const meaning = word ? `role="img" aria-label="${esc(word)}"` : 'aria-hidden="true"';
      return `<span class="${cls}" style="${place}" ${meaning}${opts.mode === "preview" ? ` data-st="${esc(one.id)}"` : ""}>${inner}</span>`;
    })
    .join("");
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
  // A page without a name still has one main heading, for screen readers and search engines.
  const words =
    avatar +
    (p.name.trim() ? `<h1 class="name">${esc(p.name.trim())}${verified}</h1>` : `<h1 class="sr">${esc(pageTitle(doc))}</h1>`) +
    (p.handle.trim() ? `<p class="handle">${esc(p.handle)}</p>` : "") +
    (p.bio.trim() ? `<p class="bio">${esc(p.bio.trim())}</p>` : "");
  const onProfile = stickersOn(ctx, "profile");
  const profile =
    avatar || p.name.trim() || p.handle.trim() || p.bio.trim() || onProfile
      ? `<header class="profile"${preview ? ' data-id="profile"' : ""} style="--i:0"><div class="in">${words}</div>${onProfile}</header>`
      : words;

  let index = 1;
  const blocks = doc.blocks
    .filter((b) => b.visible)
    .map((b) => {
      const note = preview ? emptyNote(b) : "";
      const inner = renderBlock(ctx, b) || (note && `<p class="empty">${esc(note)}</p>`);
      if (!inner) return "";
      let attrs = "";
      let cls = "blk";
      if (b.type === "link" && (b.schedule.from || b.schedule.until)) {
        if (preview) {
          if (!inRange(now, b.schedule.from, b.schedule.until)) {
            cls += " blk--sched";
            attrs += ` data-note="${b.schedule.from && now < Date.parse(b.schedule.from) ? esc(t("Scheduled")) : esc(t("Ended"))}"`;
          }
        } else if (opts.mode === "mini") {
          if (!inRange(now, b.schedule.from, b.schedule.until)) return "";
        } else {
          // It would never be seen again, so nobody should find it in the file.
          if (b.schedule.until && Date.parse(b.schedule.until) <= now) return "";
          ctx.needs.tick = true;
          if (b.schedule.from) attrs += ` data-from="${Date.parse(b.schedule.from)}"`;
          if (b.schedule.until) attrs += ` data-until="${Date.parse(b.schedule.until)}"`;
          attrs += " hidden";
        }
      }
      if (preview) attrs += ` data-id="${esc(b.id)}"`;
      return `<div class="${cls}" style="--i:${index++}"${attrs}><div class="in">${inner}</div>${stickersOn(ctx, b.id)}</div>`;
    })
    .join("");

  const footer = doc.settings.footer.trim() ? `<footer class="foot">${esc(doc.settings.footer)}</footer>` : "";
  const body = `<div class="bg" aria-hidden="true"></div><main class="page">${profile}<div class="blocks">${blocks}</div>${footer}</main>`;

  // The rules follow from the classes in the markup. What people type cannot get in here: esc() turns their quotes into entities.
  const used = new Set<string>();
  for (const [, list] of body.matchAll(/ class="([^"]*)"/g)) for (const one of list.split(" ")) used.add(one);
  const picture = doc.theme.background.type === "image" && doc.theme.background.imageId ? doc.assets[doc.theme.background.imageId] : null;
  const css = pageCss(doc, used, { scope: opts.mode === "export" ? "page" : opts.mode, fontUrl: opts.fontUrl, words: wordsOf(body), picture: picture ? opts.assetUrl(picture) : null });
  const script = opts.mode !== "export" || opts.noScript ? "" : buildScript(ctx.needs);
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

