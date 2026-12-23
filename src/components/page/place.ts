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

/** How much of a square around a point is covered by these boxes, from 0 to 1, and above where they lie on each other. */
const covered = (boxes: Box[], x: number, y: number, half: number): number =>
  boxes.reduce((sum, box) => sum + Math.max(0, Math.min(x + half, box.left + box.width) - Math.max(x - half, box.left)) * Math.max(0, Math.min(y + half, box.top + box.height) - Math.max(y - half, box.top)), 0) / (4 * half * half);

/**
 * A place in view for a sticker that comes without a pointer. Words and pictures (`signs`) stay free wherever that is
 * possible. Then it keeps away from the stickers that are there, and close to one of the sides, which take turns.
 */
export function freePlace(view: { width: number; top: number; height: number }, signs: Box[], there: { x: number; y: number }[], nth: number): { x: number; y: number } {
  const half = 46;
  const [low, high] = [view.top + Math.min(half, view.height / 2), view.top + view.height - Math.min(half, view.height / 2)];
  let best = { x: view.width / 2, y: view.top + view.height / 2, cost: Infinity };
  for (let y = low; y <= high; y += 10) {
    for (let side = half; side <= view.width / 2; side += 10) {
      for (const [turn, x] of [side, view.width - side].entries()) {
        const near = Math.max(0, 1 - Math.min(...there.map((one) => Math.hypot(one.x - x, one.y - y))) / 104);
        const cost = covered(signs, x, y, half) * 30 + near * 3 + (side * 2) / view.width + (turn === nth % 2 ? 0.1 : 0) + Math.abs((y - view.top) / view.height - 0.42) / 2;
        if (cost < best.cost) best = { x, y, cost };
      }
    }
  }
  return { x: best.x, y: best.y };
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
