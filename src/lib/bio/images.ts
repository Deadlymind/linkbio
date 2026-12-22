import { uid } from "./defaults";
import type { Asset } from "./types";

/**
 * Image intake. Every picture is decoded and redrawn on a canvas in the browser, which shrinks
 * it to a sensible size and drops metadata such as location. Nothing is uploaded anywhere.
 */

export type ImageRole = "avatar" | "thumb" | "content" | "background" | "favicon" | "social" | "poster" | "sticker";

const LIMITS: Record<ImageRole, { max: number; quality: number }> = {
  avatar: { max: 512, quality: 0.88 },
  thumb: { max: 160, quality: 0.86 },
  content: { max: 1280, quality: 0.84 },
  poster: { max: 1280, quality: 0.84 },
  background: { max: 1920, quality: 0.8 },
  favicon: { max: 128, quality: 1 },
  social: { max: 1200, quality: 0.86 },
  sticker: { max: 480, quality: 0.88 },
};

export const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif";
const MAX_FILE = 25 * 1024 * 1024;

export class ImageError extends Error {}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ImageError("This file could not be read as an image."));
    img.src = src;
  });
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new ImageError("The file could not be read."));
    reader.readAsDataURL(file);
  });
}

function hasAlpha(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const data = ctx.getImageData(0, 0, w, h).data;
  // Every pixel: a thin see-through line would turn black in a JPEG.
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

export interface Crop {
  /** Source rectangle in the image's own pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Draws (part of) an image to a canvas and encodes it as an asset. */
export function encodeImage(
  img: HTMLImageElement,
  role: ImageRole,
  name: string,
  crop?: Crop,
  outSize?: { w: number; h: number },
): Asset {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const src = crop ?? { x: 0, y: 0, w: iw, h: ih };
  const limit = LIMITS[role];
  let w: number;
  let h: number;
  if (outSize) {
    w = outSize.w;
    h = outSize.h;
  } else {
    const scale = Math.min(1, limit.max / Math.max(src.w, src.h));
    w = Math.max(1, Math.round(src.w * scale));
    h = Math.max(1, Math.round(src.h * scale));
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new ImageError("Your browser could not process this image.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, src.x, src.y, src.w, src.h, 0, 0, w, h);

  // Social preview pictures are always JPEG: link crawlers handle it everywhere.
  const png = role === "favicon" || (role !== "social" && hasAlpha(ctx, w, h));
  if (!png && role === "social") {
    const flat = document.createElement("canvas");
    flat.width = w;
    flat.height = h;
    const fctx = flat.getContext("2d");
    if (!fctx) throw new ImageError("Your browser could not process this image.");
    fctx.fillStyle = "#ffffff";
    fctx.fillRect(0, 0, w, h);
    fctx.drawImage(canvas, 0, 0);
    return toAsset(flat.toDataURL("image/jpeg", limit.quality), "image/jpeg", w, h, name);
  }
  const mime = png ? "image/png" : "image/jpeg";
  return toAsset(canvas.toDataURL(mime, limit.quality), mime, w, h, name);
}

function toAsset(dataUrl: string, mime: "image/png" | "image/jpeg", width: number, height: number, name: string): Asset {
  if (!dataUrl.startsWith(`data:${mime};base64,`)) throw new ImageError("Your browser could not save this image.");
  return { id: uid("a"), mime, dataUrl, width, height, name: name.slice(0, 120) || "image" };
}

/** Reads a user's file and returns a ready-to-store asset. */
export async function fileToAsset(file: File, role: ImageRole): Promise<Asset> {
  if (!file.type.startsWith("image/")) throw new ImageError("Choose an image file (PNG, JPEG, WebP, GIF or SVG).");
  if (file.size > MAX_FILE) throw new ImageError("This image is larger than 25 MB. Choose a smaller one.");
  const url = await readAsDataUrl(file);
  const img = await loadImage(url);
  if (!img.naturalWidth || !img.naturalHeight) throw new ImageError("This image has no size. Try saving it as PNG first.");
  if (role === "social") {
    // Crop to the 1200 x 630 shape that link previews expect.
    const target = 1200 / 630;
    const ratio = img.naturalWidth / img.naturalHeight;
    const crop: Crop =
      ratio > target
        ? { w: img.naturalHeight * target, h: img.naturalHeight, x: (img.naturalWidth - img.naturalHeight * target) / 2, y: 0 }
        : { w: img.naturalWidth, h: img.naturalWidth / target, x: 0, y: (img.naturalHeight - img.naturalWidth / target) / 2 };
    return encodeImage(img, role, file.name, crop, { w: 1200, h: 630 });
  }
  if (role === "favicon" || role === "thumb") {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const crop: Crop = { x: (img.naturalWidth - side) / 2, y: (img.naturalHeight - side) / 2, w: side, h: side };
    const out = Math.min(LIMITS[role].max, Math.max(32, Math.round(side)));
    return encodeImage(img, role, file.name, crop, { w: out, h: out });
  }
  return encodeImage(img, role, file.name);
}

export function assetBytes(asset: Asset): number {
  const b64 = asset.dataUrl.length - asset.dataUrl.indexOf(",") - 1;
  return Math.floor((b64 * 3) / 4);
}

/** Wraps SVG artwork (the starter examples draw their own) as an asset. */
export function svgAsset(id: string, svg: string, width: number, height: number, name: string): Asset {
  const bytes = new TextEncoder().encode(svg);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return { id, mime: "image/svg+xml", dataUrl: `data:image/svg+xml;base64,${btoa(bin)}`, width, height, name };
}
