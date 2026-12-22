/** Where things lie on a page that is laid out in a frame, in the page's own pixels. */
import type { Pin, Sticker } from "@/lib/bio/types";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
export type Spot = Pick<Sticker, "on" | "h" | "v" | "x" | "y">;

export function boxOf(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  const view = element.ownerDocument.defaultView;
  return { left: left + (view?.scrollX ?? 0), top: top + (view?.scrollY ?? 0), width, height };
}

const name = (id: string) => (typeof CSS === "undefined" ? id : CSS.escape(id));
export const partOf = (inside: Document, id: string): Element | null => inside.querySelector(`[data-id="${name(id)}"]`);
export const stickerOf = (inside: Document, id: string): Element | null => inside.querySelector(`[data-st="${name(id)}"]`);

/** The profile and the blocks that can be seen, from top to bottom. */
export const partsOf = (inside: Document): { id: string; box: Box }[] =>
  [...inside.querySelectorAll("[data-id]")].map((element) => ({ id: element.getAttribute("data-id") ?? "", box: boxOf(element) })).filter(({ box }) => box.height > 0);

const third = (at: number, length: number): Pin => (at < length / 3 ? 0 : at > (length * 2) / 3 ? 1 : 0.5);

/** Fixes a point to the nearest part of the page, so that it moves along when the page changes. */
export function spotAt(inside: Document, x: number, y: number): Spot | null {
  const parts = partsOf(inside);
  if (!parts.length) return null;
  const far = ({ box }: { box: Box }) => Math.max(box.top - y, 0, y - box.top - box.height);
  const { id, box } = parts.reduce((best, one) => (far(one) < far(best) ? one : best));
  const h = third(x - box.left, box.width);
  const v = third(y - box.top, box.height);
  return { on: id, h, v, x: Math.round(x - box.left - h * box.width), y: Math.round(y - box.top - v * box.height) };
}

/** The offset of a point from the place a sticker is pinned to. */
export function offsetFrom(inside: Document, pinned: Pick<Spot, "on" | "h" | "v">, x: number, y: number): { x: number; y: number } | null {
  const part = partOf(inside, pinned.on);
  if (!part) return null;
  const box = boxOf(part);
  return { x: Math.round(x - box.left - pinned.h * box.width), y: Math.round(y - box.top - pinned.v * box.height) };
}

/** The gap between two blocks next to a height on the page: the block below it, and where the line goes. */
export function gapAt(inside: Document, y: number): { before: string | null; line: Box } {
  const blocks = partsOf(inside).filter(({ id }) => id !== "profile");
  const next = blocks.find(({ box }) => y < box.top + box.height / 2);
  const list = inside.querySelector(".blocks");
  const room = list ? boxOf(list) : { left: 0, top: 0, width: 0, height: 0 };
  const last = blocks.at(-1);
  const index = next ? blocks.indexOf(next) : blocks.length;
  const above = blocks[index - 1]?.box;
  const top = next && above ? (above.top + above.height + next.box.top) / 2 : next ? next.box.top - 8 : last ? last.box.top + last.box.height + 8 : room.top + 6;
  return { before: next?.id ?? null, line: { left: room.left, top, width: room.width, height: 0 } };
}
