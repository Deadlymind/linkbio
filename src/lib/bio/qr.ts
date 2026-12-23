import qrcode from "qrcode-generator";
import { picture } from "@/kit/picture";

export interface QrOptions {
  /** Dark module colour. */
  fg: string;
  bg: string;
  /** Error correction: higher survives more damage but makes a denser code. */
  level: "L" | "M" | "Q" | "H";
  dots: "square" | "round";
}

export interface QrResult {
  svg: string;
  modules: number;
  /** The correction it was drawn with: a lower one than asked for when the address needs the room. */
  level: QrOptions["level"];
}

const QUIET = 4;

/** Rows and columns in which the middles of the small marks lie. The first code, of 21 modules, has none. */
function marksAt(n: number): number[] {
  const version = (n - 17) / 4;
  if (version < 2) return [];
  const count = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((n - 13) / (count * 2 - 2)) * 2;
  return [6, ...Array.from({ length: count - 1 }, (_, i) => n - 7 - step * (count - 2 - i))];
}

/** Builds a QR code as a standalone SVG string. Returns null when the text is too long even with the lowest correction. */
export function makeQr(text: string, opts: QrOptions): QrResult | null {
  const levels = (["L", "M", "Q", "H"] as const).slice(0, "LMQH".indexOf(opts.level) + 1);
  for (const level of levels.reverse()) {
    const code = drawQr(text, { ...opts, level });
    if (code) return code;
  }
  return null;
}

function drawQr(text: string, opts: QrOptions): QrResult | null {
  try {
    const qr = qrcode(0, opts.level);
    // Feed UTF-8 bytes: the library keeps only the low byte of each character.
    const utf8 = Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join("");
    qr.addData(utf8, "Byte");
    qr.make();
    const n = qr.getModuleCount();
    const size = n + QUIET * 2;
    const marks = marksAt(n);
    /** The big and small marks a scanner lines itself up with. Drawn as loose dots they are not found, so they stay solid. */
    const mark = (r: number, c: number) =>
      (r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7) || (marks.some((at) => Math.abs(at - r) < 3) && marks.some((at) => Math.abs(at - c) < 3));
    const solid = (r: number, c: number) => c < n && qr.isDark(r, c) && (opts.dots === "square" || mark(r, c));
    let d = "";
    let dots = "";
    for (let r = 0; r < n; r++) {
      let run = 0;
      for (let c = 0; c <= n; c++) {
        if (solid(r, c)) {
          run++;
          continue;
        }
        if (run) d += `M${c - run + QUIET} ${r + QUIET}h${run}v1h-${run}z`;
        run = 0;
        if (c < n && qr.isDark(r, c)) dots += `<circle cx="${c + QUIET + 0.5}" cy="${r + QUIET + 0.5}" r="0.46"/>`;
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 8}" height="${size * 8}"><rect width="${size}" height="${size}" fill="${opts.bg}"/><g fill="${opts.fg}"><path shape-rendering="crispEdges" d="${d}"/>${dots}</g></svg>`;
    return { svg, modules: n, level: opts.level };
  } catch {
    return null;
  }
}

/** Rasterises the SVG to a PNG blob at the given pixel size. */
export function qrToPng(svg: string, pixels: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = pixels;
      canvas.height = pixels;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas is not available"));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, pixels, pixels);
      picture(canvas, "image/png").then(resolve, reject);
    };
    img.onerror = () => reject(new Error("Could not draw the QR code"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}
