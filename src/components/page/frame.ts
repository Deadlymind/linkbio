/** A page of LinkBio inside a frame of the app: painted in place, so that nothing blinks and nothing scrolls away. */
import type { FontDef } from "@/lib/bio/fonts";
import { type Rendered, renderPage } from "@/lib/bio/render";
import { runTick } from "@/lib/bio/runtime";
import type { Asset, PageDoc } from "@/lib/bio/types";
import { vcardDataUrl } from "@/lib/bio/vcard";

/** What the frame may load: styles in the page, the app's own fonts, and pictures from the document. No scripts. */
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'";

export const fontAddress = (font: FontDef): string => `/fonts/${font.file}`;
export type AssetAddress = (asset: Asset) => string;

export const renderPreview = (doc: PageDoc, address: AssetAddress = (asset) => asset.dataUrl): Rendered => renderPage(doc, { mode: "preview", assetUrl: address, fontUrl: fontAddress, vcardHref: vcardDataUrl });
export const renderMini = (doc: PageDoc, address: AssetAddress = (asset) => asset.dataUrl): Rendered => renderPage(doc, { mode: "mini", assetUrl: address, fontUrl: fontAddress, vcardHref: () => "", now: 0 });

/** The document a frame starts with. The page is in it already, so it shows before any script has run. */
export const frameHtml = (page: Rendered): string =>
  `<!doctype html><html lang="${page.lang}" dir="${page.dir}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><meta name="viewport" content="width=device-width"><title>Preview</title><style>${page.css}</style></head><body class="is-live">${page.body}</body></html>`;

const keyOf = (node: Node): string => (node instanceof Element || "getAttribute" in node ? ((node as Element).getAttribute("data-id") ?? (node as Element).getAttribute("data-st") ?? "") : "");

/** Puts a child in its place. Browsers that can move it without taking it out keep its animation where it was. */
function place(parent: Element, child: Node, before: Node | null) {
  const mover = parent as Element & { moveBefore?: (node: Node, before: Node | null) => void };
  if (child.parentNode === parent && mover.moveBefore) mover.moveBefore(child, before);
  else parent.insertBefore(child, before);
}

function attributes(from: Element, to: Element) {
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  // A question that somebody opened stays open.
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name) && name !== "open") from.removeAttribute(name);
}

/** Makes the children of `target` those of `next`, and touches only what differs. */
function morph(target: Element, next: ParentNode) {
  const keyed = new Map<string, Element>();
  for (const child of target.children) if (keyOf(child)) keyed.set(keyOf(child), child);
  let at: ChildNode | null = target.firstChild;
  for (const wanted of [...next.childNodes]) {
    const key = keyOf(wanted);
    let match: ChildNode | null = key ? (keyed.get(key) ?? null) : at;
    if (match && (match.nodeName !== wanted.nodeName || (!key && keyOf(match)))) match = null;
    if (!match) {
      place(target, target.ownerDocument.importNode(wanted, true), at);
      continue;
    }
    if (match === at) at = at.nextSibling;
    else place(target, match, at);
    if (match.nodeType === 1) {
      attributes(match as Element, wanted as Element);
      morph(match as Element, wanted as Element);
    } else if (match.nodeValue !== wanted.nodeValue) match.nodeValue = wanted.nodeValue;
  }
  while (at) {
    const gone: ChildNode = at;
    at = at.nextSibling;
    gone.remove();
  }
}

/** Moves the countdowns on, and shows or hides what has a date. */
export const paintTime = (inside: Document): void => runTick(inside);

/** Shows a page in a frame that is already open. */
export function paint(inside: Document, page: Rendered): void {
  const style = inside.head.querySelector("style");
  if (!style || !inside.body) return;
  if (style.textContent !== page.css) style.textContent = page.css;
  inside.documentElement.lang = page.lang;
  inside.documentElement.dir = page.dir;
  const parts = () => inside.querySelectorAll("[data-id],[data-st]").length;
  const before = parts();
  // Parsed in a document of its own: nothing in it is loaded or run there.
  morph(inside.body, new DOMParser().parseFromString(page.body, "text/html").body);
  // When the page opens its parts arrive one after the other. What somebody adds is there at once.
  if (parts() > before) inside.body.classList.add("is-set");
  paintTime(inside);
}
