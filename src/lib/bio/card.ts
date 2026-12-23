/**
 * The picture that stands next to the link when somebody shares the page: 1200 by 630, drawn from
 * the page's own background, letters, picture and stickers.
 */
import { readableOn } from "./color";
import { fontStack, getFont } from "./fonts";
import { loadImage } from "./images";
import { patternPicture } from "./patterns";
import { pageTitle } from "./render";
import { getArt, paints, stickerSvg } from "./stickers";
import type { AvatarShape, PageDoc, Sticker } from "./types";
import { prettyUrl } from "./url";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const asAddress = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Breaks a text into lines that fit, at spaces where there are any. The last line ends in "…" when there is more. */
export function wrap(text: string, width: number, lines: number, measure: (text: string) => number): string[] {
  const out: string[] = [];
  let line = "";
  const words = text.trim().split(/\s+/).flatMap((word) => {
    if (measure(word) <= width) return [word];
    // One word wider than the card, or a language that writes without spaces.
    const parts: string[] = [""];
    for (const letter of word) {
      if (measure(parts[parts.length - 1] + letter) > width) parts.push("");
      parts[parts.length - 1] += letter;
    }
    return parts.map((part, at) => (at ? `\u200b${part}` : part));
  });
  for (const word of words) {
    const next = !line ? word : word.startsWith("\u200b") ? line + word.slice(1) : `${line} ${word}`;
    if (!line || measure(next) <= width) {
      line = next.replace(/^\u200b/, "");
      continue;
    }
    out.push(line);
    line = word.replace(/^\u200b/, "");
    if (out.length === lines) {
      let last = out[lines - 1];
      while (last && measure(`${last}…`) > width) last = Array.from(last).slice(0, -1).join("");
      out[lines - 1] = `${last.trimEnd()}…`;
      return out;
    }
  }
  return line ? [...out, line] : out;
}

/** The outline of the profile picture on a canvas. */
function outline(ctx: CanvasRenderingContext2D, shape: AvatarShape, x: number, y: number, size: number) {
  const r = size / 2;
  ctx.beginPath();
  if (shape === "circle") ctx.arc(x + r, y + r, r, 0, Math.PI * 2);
  else if (shape === "flower" || shape === "burst") {
    const count = shape === "flower" ? 144 : 28;
    for (let at = 0; at < count; at++) {
      const angle = (at / count) * Math.PI * 2;
      const far = r * (shape === "flower" ? 0.905 + 0.095 * Math.cos(angle * 8) : at % 2 ? 0.86 : 1);
      ctx.lineTo(x + r + Math.sin(angle) * far, y + r - Math.cos(angle) * far);
    }
    ctx.closePath();
  } else ctx.roundRect(x, y, size, size, { rounded: size * 0.26, square: size * 0.03, blob: [
      { x: size * 0.42, y: size * 0.48 },
      { x: size * 0.58, y: size * 0.42 },
      { x: size * 0.55, y: size * 0.58 },
      { x: size * 0.45, y: size * 0.52 },
    ], arch: [r, r, size * 0.12, size * 0.12] }[shape]);
}

async function backgroundPicture(doc: PageDoc): Promise<string> {
  const b = doc.theme.background;
  const box = `width="${CARD_WIDTH}" height="${CARD_HEIGHT}"`;
  if (b.type === "pattern") return asAddress(patternPicture(b.pattern.kind, b.color, b.pattern.ink, b.pattern.size * 1.6, CARD_WIDTH, CARD_HEIGHT));
  if (b.type === "gradient") {
    const stops = [b.gradient.from, ...(b.gradient.via ? [b.gradient.via] : []), b.gradient.to];
    const marks = stops.map((stop, at) => `<stop offset="${at / (stops.length - 1)}" stop-color="${stop}"/>`).join("");
    const turn = (b.gradient.angle * Math.PI) / 180;
    // The corner to corner length CSS uses, so that the ends of the gradient are the ends of the card.
    const half = (Math.abs(CARD_WIDTH * Math.sin(turn)) + Math.abs(CARD_HEIGHT * Math.cos(turn))) / 2;
    const [cx, cy] = [CARD_WIDTH / 2, CARD_HEIGHT / 2];
    const line = `x1="${cx - Math.sin(turn) * half}" y1="${cy + Math.cos(turn) * half}" x2="${cx + Math.sin(turn) * half}" y2="${cy - Math.cos(turn) * half}"`;
    const paint =
      b.gradient.kind === "radial"
        ? `<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${cx}" cy="0" r="${Math.hypot(cx, CARD_HEIGHT)}">${marks}</radialGradient>`
        : `<linearGradient id="g" gradientUnits="userSpaceOnUse" ${line}>${marks}</linearGradient>`;
    return asAddress(`<svg xmlns="http://www.w3.org/2000/svg" ${box}><defs>${paint}</defs><rect ${box} fill="url(#g)"/></svg>`);
  }
  if (b.type === "image" && b.imageId && doc.assets[b.imageId]) return doc.assets[b.imageId].dataUrl;
  return asAddress(`<svg xmlns="http://www.w3.org/2000/svg" ${box}><rect ${box} fill="${b.color}"/></svg>`);
}

/** Where stickers can stand without covering the words: around the picture and in the corners. */
const PLACES: readonly (readonly [x: number, y: number, size: number, turn: number])[] = [
  [1090, 120, 170, 14],
  [735, 520, 170, -12],
  [1110, 500, 150, 10],
  [745, 105, 130, -10],
];

/** Draws the card. Colours, letters and picture are the page's own. */
export async function shareCard(doc: PageDoc): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  const { theme, profile, assets, settings } = doc;
  const { colors } = theme;
  const heading = getFont(theme.fonts.heading);
  const body = getFont(theme.fonts.body);
  const big = (size: number) => `${heading.bold} ${size}px ${fontStack(heading)}`;
  const small = (size: number, weight = 500) => `${Math.min(weight, body.bold)} ${size}px ${fontStack(body)}`;
  // A letter that is not in the font file falls back like it does on the page.
  await Promise.allSettled([document.fonts.load(big(80), pageTitle(doc)), document.fonts.load(small(34), profile.bio)]);

  const back = await loadImage(await backgroundPicture(doc));
  const cover = Math.max(CARD_WIDTH / back.naturalWidth, CARD_HEIGHT / back.naturalHeight);
  ctx.imageSmoothingQuality = "high";
  // Blurred like on the page. The picture goes over the edges, or the blur would make them pale.
  const blur = theme.background.type === "image" ? Math.round(theme.background.blur * 1.5) : 0;
  const [wide, high] = [back.naturalWidth * cover + blur * 4, back.naturalHeight * cover + blur * 4];
  if (blur) ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(back, (CARD_WIDTH - wide) / 2, (CARD_HEIGHT - high) / 2, wide, high);
  ctx.filter = "none";
  if (theme.background.type === "image") {
    ctx.globalAlpha = theme.background.overlayOpacity / 100;
    ctx.fillStyle = theme.background.overlay;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    ctx.globalAlpha = 1;
  }
  if (theme.background.sheet && theme.background.type !== "color") {
    ctx.fillStyle = theme.background.color;
    ctx.beginPath();
    ctx.roundRect(28, 28, CARD_WIDTH - 56, CARD_HEIGHT - 56, 40);
    ctx.fill();
  }

  const avatar = profile.avatarId ? assets[profile.avatarId] : null;
  const stickers = doc.stickers.filter((one, at, all) => all.findIndex((other) => other.art === one.art && other.assetId === one.assetId) === at);
  const pictured = Boolean(avatar) || stickers.length > 0;
  const rtl = settings.dir === "rtl";
  // The words stand where reading starts, the picture on the other side.
  const flip = (x: number, width: number) => (rtl ? CARD_WIDTH - x - width : x);
  const width = pictured ? 610 : CARD_WIDTH - 160;

  const drawSticker = async (one: Sticker, x: number, y: number, size: number, turn: number) => {
    const art = one.art ? getArt(one.art) : undefined;
    const asset = one.assetId ? assets[one.assetId] : null;
    if (!art && !asset) return;
    const picture = await loadImage(asset ? asset.dataUrl : asAddress(stickerSvg(art!, { colour: one.colour, second: one.second, wordless: true, bare: one.bare, attrs: 'width="400" height="400"' })));
    const fit = size / Math.max(picture.naturalWidth, picture.naturalHeight);
    ctx.save();
    ctx.translate(flip(x, 0), y);
    ctx.rotate((turn * Math.PI) / 180);
    if (one.flip) ctx.scale(-1, 1);
    if (art?.group !== "shapes") {
      ctx.shadowColor = "rgba(40,10,30,.36)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;
    }
    ctx.drawImage(picture, (-picture.naturalWidth * fit) / 2, (-picture.naturalHeight * fit) / 2, picture.naturalWidth * fit, picture.naturalHeight * fit);
    ctx.restore();
    if (!art?.word) return;
    // Words are written on the canvas itself: a picture made of SVG cannot use the page's font.
    const text = one.text.trim() || art.word.text;
    ctx.save();
    ctx.translate(flip(x, 0), y);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.fillStyle = paints(art, one.colour, one.second).on;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let letters = art.word.tall * (size / 100);
    ctx.font = big(letters);
    letters *= Math.min(1, (art.word.width * (size / 100)) / ctx.measureText(text).width);
    ctx.font = big(letters);
    ctx.fillText(text, ((art.word.x - 50) * size) / 100, ((art.word.y - 50) * size) / 100);
    ctx.restore();
  };

  const behind = stickers.find((one) => one.behind);
  if (behind) await drawSticker(behind, 920, 315, 470, 0);
  if (avatar) {
    const picture = await loadImage(avatar.dataUrl);
    const size = 340;
    const x = flip(750, size);
    const y = (CARD_HEIGHT - size) / 2;
    const fit = Math.max(size / picture.naturalWidth, size / picture.naturalHeight);
    ctx.save();
    outline(ctx, profile.avatarShape, x, y, size);
    ctx.clip();
    ctx.drawImage(picture, x + (size - picture.naturalWidth * fit) / 2, y + (size - picture.naturalHeight * fit) / 2, picture.naturalWidth * fit, picture.naturalHeight * fit);
    ctx.restore();
    if (profile.avatarRing) {
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 8;
      outline(ctx, profile.avatarShape, x - 14, y - 14, size + 28);
      ctx.stroke();
    }
  }
  const front = stickers.filter((one) => !one.behind).slice(0, avatar ? PLACES.length : 1);
  for (const [at, one] of front.entries()) {
    const [x, y, size, turn] = avatar ? PLACES[at] : [920, 315, 380, one.turn];
    await drawSticker(one, x, y, size, turn);
  }

  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = "start";
  ctx.textBaseline = "alphabetic";
  const edge = rtl ? CARD_WIDTH - 80 : 80;
  const measure = (text: string) => ctx.measureText(text).width;
  let size = Math.min(148, 46 * theme.fonts.scale);
  let title: string[] = [];
  // As large as it can be on two lines, and never in more than three.
  for (; size > 44; size -= 4) {
    ctx.font = big(size);
    title = wrap(pageTitle(doc), width, 9, measure);
    if (title.length <= 2 && title.every((line) => measure(line) <= width)) break;
  }
  if (title.length > 2) title = wrap(pageTitle(doc), width, 3, measure);
  ctx.font = small(34);
  const about = wrap(profile.bio.replace(/\s+/g, " ") || settings.description, width, 2, measure);
  const address = settings.url.trim() ? prettyUrl(settings.url) : profile.handle.trim();
  const gap = 26;
  const tall = title.length * size * 1.08 + (about.length ? gap + about.length * 46 : 0) + (address ? gap + 72 : 0);
  let y = (CARD_HEIGHT - tall) / 2;
  ctx.fillStyle = colors.text;
  ctx.font = big(size);
  for (const line of title) {
    ctx.fillText(line, edge, y + size * 0.86);
    y += size * 1.08;
  }
  if (about.length) {
    y += gap;
    ctx.font = small(34);
    for (const line of about) {
      ctx.fillText(line, edge, y + 34);
      y += 46;
    }
  }
  if (address) {
    y += gap;
    ctx.font = small(30, 700);
    const [text] = wrap(address, width - 64, 1, measure);
    const pill = measure(text) + 64;
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.roundRect(rtl ? edge - pill : edge, y, pill, 68, theme.button.shape === "square" ? 4 : 34);
    ctx.fill();
    ctx.fillStyle = readableOn(colors.accent);
    ctx.direction = "ltr";
    ctx.textAlign = "center";
    ctx.fillText(text, (rtl ? edge - pill : edge) + pill / 2, y + 45);
  }
  return canvas;
}
