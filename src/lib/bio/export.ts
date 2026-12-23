import { locale, t } from "@/i18n";
import { strToU8, zipSync } from "fflate";
import { type Alphabet, type FontDef, fontPath } from "./fonts";
import { ImageError } from "./images";
import { pageTitle, renderPage } from "./render";
import type { Rendered } from "./render";
import type { Asset, PageDoc, VCardBlock } from "./types";
import { safeUrl } from "./url";
import { buildVCard, vcardDataUrl, vcardFileName } from "./vcard";

const EXT: Record<Asset["mime"], string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

function dataUrlBytes(dataUrl: string): Uint8Array {
  let bin: string;
  try {
    bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  } catch {
    throw new ImageError("This file could not be read as an image.");
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const fontCache = new Map<string, Promise<Uint8Array>>();
class FontReadError extends Error {}

/** Why an export or the share card did not work, for the one who waits for it. */
export function reasonOf(error: unknown): string {
  if (error instanceof FontReadError) return error.message;
  if (error instanceof ImageError) return t("A picture on the page could not be read. Replace it or take it off the page.");
  if (error instanceof RangeError) return t("This browser has not enough memory for it. Smaller pictures help.");
  return t("The browser says: {reason}", { reason: error instanceof Error && error.message ? error.message : String(error) });
}

/** Reads one of the app's own bundled font files (same origin, cached by the browser). */
function loadFont(font: FontDef, part?: Alphabet): Promise<Uint8Array> {
  const path = fontPath(font, part);
  let p = fontCache.get(path);
  if (!p) {
    p = fetch(path).then(async (r) => {
      if (!r.ok) throw new Error();
      return new Uint8Array(await r.arrayBuffer());
    }).catch(() => {
      throw new FontReadError(t("The font {font} did not load. Check the connection and try again.", { font: font.label }));
    });
    p.catch(() => fontCache.delete(path));
    fontCache.set(path, p);
  }
  return p;
}

/** The font files, pictures and contact cards that a page asks for. A dry run of the export knows it exactly. */
function askedFor(doc: PageDoc) {
  const assets = new Set<string>();
  const cards = new Set<string>();
  const fonts = new Map<string, { font: FontDef; part?: Alphabet }>();
  renderPage(doc, {
    mode: "export",
    noScript: true,
    assetUrl: (asset) => (assets.add(asset.id), ""),
    vcardHref: (block) => (cards.add(block.id), ""),
    fontUrl: (font, part) => (fonts.set(fontPath(font, part), { font, part }), ""),
  });
  return { assets, cards, fonts: [...fonts.entries()] };
}

/** `script-src` value that allows exactly the page's own inline script and nothing else. */
async function scriptHash(script: string): Promise<string> {
  if (!script || typeof crypto === "undefined" || !crypto.subtle) return "'unsafe-inline'";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(script));
  return `'sha256-${bytesToBase64(new Uint8Array(digest))}'`;
}

export interface SingleExport {
  html: string;
  bytes: number;
  rendered: Rendered;
}

/** One self-contained `index.html`: styles, images and fonts are all inside the file. */
export async function exportSingle(doc: PageDoc): Promise<SingleExport> {
  const fonts = new Map<string, string>();
  await Promise.all(
    askedFor(doc).fonts.map(async ([path, { font, part }]) => {
      fonts.set(path, `data:font/woff2;base64,${bytesToBase64(await loadFont(font, part))}`);
    }),
  );
  const options = {
    mode: "export" as const,
    assetUrl: (a: Asset) => a.dataUrl,
    fontUrl: (font: FontDef, part?: Alphabet) => fonts.get(fontPath(font, part)) ?? "",
    vcardHref: (b: VCardBlock) => vcardDataUrl(b),
    socialImageUrl: null,
  };
  // Render once to learn the script, then again with its hash in the Content-Security-Policy.
  const first = renderPage(doc, options);
  const rendered = renderPage(doc, { ...options, scriptSrc: await scriptHash(first.script) });
  return { html: rendered.html, bytes: new TextEncoder().encode(rendered.html).length, rendered };
}

export interface ZipExport {
  zip: Uint8Array;
  files: { path: string; bytes: number }[];
  rendered: Rendered;
}

/** For the paths inside the ZIP. They become addresses, so only the plainest letters are used. */
function slugify(value: string, fallback: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 48);
  return slug || fallback;
}

/** All fonts of a page lie in one folder of the ZIP. */
const inFolder = (path: string): string => path.replace(/^\/\w+/, "fonts");

/** A folder to upload: `index.html` with images, fonts and the vCard beside it, plus a README. */
export async function exportZip(doc: PageDoc): Promise<ZipExport> {
  const files: Record<string, Uint8Array> = {};
  const paths = new Map<string, string>();
  // Ship exactly what the page asks for. A background photo kept behind a theme, a thumbnail behind
  // an icon or a hidden block's picture stays out of the ZIP.
  const { assets: used, cards: shownCards, fonts } = askedFor(doc);
  if (doc.settings.socialImageId) used.add(doc.settings.socialImageId);
  let n = 0;
  for (const id of used) {
    const a = doc.assets[id];
    if (!a) continue;
    let path: string;
    if (id === doc.settings.socialImageId) path = `social.${EXT[a.mime]}`;
    else if (id === doc.settings.faviconId) path = `favicon.${EXT[a.mime]}`;
    else path = `assets/${String(++n).padStart(2, "0")}-${slugify(a.name.replace(/\.[^.]+$/, ""), "image")}.${EXT[a.mime]}`;
    paths.set(id, path);
    files[path] = dataUrlBytes(a.dataUrl);
  }
  for (const [path, { font, part }] of fonts) {
    files[inFolder(path)] = await loadFont(font, part);
    if (part) continue;
    // Ship each font's licence text next to it, as the Open Font License asks.
    try {
      const res = await fetch(`/fonts/licenses/${font.id}.txt`);
      if (res.ok) files[`fonts/${font.id}-LICENSE.txt`] = strToU8(await res.text());
    } catch {
      // The page still works without the licence copy.
    }
  }

  const vcards = new Map<string, string>();
  for (const b of doc.blocks) {
    if (b.type !== "vcard" || !shownCards.has(b.id)) continue;
    let name = vcardFileName(b);
    if (files[name]) name = name.replace(/\.vcf$/, `-${vcards.size + 1}.vcf`);
    vcards.set(b.id, name);
    files[name] = strToU8(buildVCard(b));
  }

  const base = safeUrl(doc.settings.url, { webOnly: true });
  const socialPath = doc.settings.socialImageId ? paths.get(doc.settings.socialImageId) : undefined;
  let socialImageUrl: string | null = null;
  if (base && socialPath) {
    try {
      socialImageUrl = new URL(socialPath, base.endsWith("/") || /\.[a-z0-9]+$/i.test(new URL(base).pathname) ? base : `${base}/`).href;
    } catch {
      socialImageUrl = null;
    }
  }

  const options = {
    mode: "export" as const,
    assetUrl: (a: Asset) => paths.get(a.id) ?? a.dataUrl,
    fontUrl: (font: FontDef, part?: Alphabet) => inFolder(fontPath(font, part)),
    vcardHref: (b: VCardBlock) => vcards.get(b.id) ?? vcardDataUrl(b),
    socialImageUrl,
    faviconHref: doc.settings.faviconId ? (paths.get(doc.settings.faviconId) ?? null) : null,
  };
  const first = renderPage(doc, options);
  const rendered = renderPage(doc, { ...options, scriptSrc: await scriptHash(first.script) });
  files["index.html"] = strToU8(rendered.html);
  files["README.txt"] = strToU8(hostingReadme(doc, Object.keys(files), Boolean(socialImageUrl), rendered));

  const zip = zipSync(files, { level: 6 });
  return {
    zip,
    files: Object.entries(files)
      .map(([path, data]) => ({ path, bytes: data.length }))
      .sort((a, b) => (a.path === "index.html" ? -1 : b.path === "index.html" ? 1 : a.path.localeCompare(b.path))),
    rendered,
  };
}

function hostingReadme(doc: PageDoc, paths: string[], hasSocial: boolean, rendered: Rendered): string {
  const title = pageTitle(doc);
  const url = safeUrl(doc.settings.url, { webOnly: true });
  const hasSocialFile = paths.some((p) => p.startsWith("social."));
  if (locale() !== "en") {
    const lines = [
      title, "=".repeat(Math.min(title.length, 60)), "",
      t("Upload the entire LinkBio folder to any static host without changing its structure. No build or server code is needed. Use index.html as the default page."), "",
      t("Website files"),
      "index.html   " + t("The page you export"),
      "assets/      " + t("Images"),
      "fonts/       " + t("Fonts and licences"),
      "*.vcf        " + t("Save contact"),
      "favicon.*    " + t("Browser tab icon"),
      "social.*     " + t("Social preview image"), "",
      t("Where do I host the page?"),
      "- GitHub Pages — " + t("Upload the files to a repository, then publish the root of the main branch in Settings > Pages."),
      "- Netlify — " + t("Drop this folder here") + " https://app.netlify.com/drop",
      "- Cloudflare Pages — " + t("Create a project, choose Direct upload and add this folder."),
      "- FTP — " + t("Copy all files to the web root using FTP or your file manager."), "",
      t("Good to know"),
      "- " + t("No trackers, cookies or outside requests"),
    ];
    if (rendered.usesFrames) lines.push("- " + t("A video loads only after someone presses play."));
    lines.push(
      "- " + (rendered.script ? t("Does the page need JavaScript?") + "\n  " + t("Not for links, images, text, social icons, the save-contact button or the FAQ, which uses the browser's own open-and-close element. A tiny inline script is added only when you use a countdown, a scheduled link or a video. Without JavaScript the countdown shows its date, the video becomes a normal link, and scheduled links stay hidden.") : t("No JavaScript at all")),
      "- " + t("A strict Content-Security-Policy is built in"),
      "  " + t("If you add scripts or embeds, update the Content-Security-Policy in index.html."),
    );
    if (hasSocialFile && !hasSocial) lines.push("- " + t("The social preview image needs the page address to work. Set it under “Page”."));
    lines.push(
      "- " + (url || t("No page address set yet. Add it for a canonical link, share previews and the QR code.")),
      t("Page") + " > " + t("Page address") + " — " + t("Set or update the address in LinkBio and export again for the correct canonical link and share preview."),
      t("Pages") + " > " + t("Download a backup") + " — " + t("Edit the page in LinkBio and export again. Keep a JSON backup to reopen it on another device."), "",
    );
    return lines.join("\n");
  }
  return `${title}
${"=".repeat(Math.min(title.length, 60))}

This folder is a complete web page made with LinkBio. It has no build step and needs no
server-side code: upload everything in it, keeping the folders as they are, and the page
is live.

What is inside
--------------
index.html   The page. All styles are inside it.
assets/      Your pictures (if the page has any).
fonts/       The fonts the page uses (if it uses bundled fonts), with open font licences.
*.vcf        The contact card behind a "save contact" button (if the page has one).
favicon.*    The browser tab icon (if you set one).
social.*     The picture shown when the link is shared (if you set one).

Hosting it
----------
Any static host works. A few free options:

- GitHub Pages: create a repository, upload these files, then turn on Pages in
  Settings > Pages (deploy from the main branch, root folder).
- Netlify: drag this folder onto https://app.netlify.com/drop
- Cloudflare Pages: create a project, choose "Direct upload" and drop this folder in.
- Your own hosting: copy the files into the web root with FTP or the file manager.

The page should sit at the root of its address (or in a folder of its own), with
index.html as the default document.

Good to know
------------
- The page loads nothing from other websites: no fonts, scripts, trackers or cookies.
${rendered.usesFrames ? "- A video loads from its video site only after a visitor presses play.\n" : ""}${rendered.script ? "- A small inline script runs the countdown, scheduled links and click-to-play video.\n  Without JavaScript the page still works: the countdown shows its date, a video is a\n  normal link, and scheduled links stay hidden.\n" : "- The page contains no JavaScript at all.\n"}- A Content-Security-Policy tag in index.html blocks everything the page does not need.
  If you add your own script or embed later, adjust or remove that tag.
${hasSocialFile && !hasSocial ? "- The social preview picture is in this folder, but it is not referenced yet, because\n  link previews need a full address. Set it in LinkBio (Page > Page address) and\n  export again.\n" : ""}${url ? `- The page was exported for ${url}. If it ends up somewhere else, set the new address\n  in LinkBio and export again so the canonical link and share preview are right.\n` : "- No page address was set, so the page has no canonical link. Set one in LinkBio\n  (Page > Page address) and export again once you know where it will live.\n"}- To change the page, edit it in LinkBio and export again. Keep a backup of it
  (Pages > Download a backup) so you can reopen it on another device.
`;
}
