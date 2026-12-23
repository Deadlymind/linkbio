import { expect, test } from "vitest";
import { type Box, freePlace } from "./place";

const view = { width: 390, top: 0, height: 400 };
/** The share of the sticker, 84 pixels wide, that lies on these boxes. */
const on = (boxes: Box[], { x, y }: { x: number; y: number }) =>
  boxes.reduce((sum, one) => sum + Math.max(0, Math.min(x + 42, one.left + one.width) - Math.max(x - 42, one.left)) * Math.max(0, Math.min(y + 42, one.top + one.height) - Math.max(y - 42, one.top)), 0) / 84 ** 2;

test("a sticker that comes by itself finds the gap between long lines", () => {
  // Lines from edge to edge, with one free place on the left side.
  const lines = [0, 30, 60, 90, 120, 150, 280, 310, 340, 370].map((top) => ({ left: 10, top, width: 370, height: 24 }));
  lines.push({ left: 110, top: 180, width: 270, height: 90 });
  for (const nth of [0, 1]) {
    const place = freePlace(view, lines, [], nth);
    expect(on(lines, place)).toBe(0);
    expect(place.x).toBeLessThan(110);
  }
});

test("stickers that come one after the other take turns at the sides and keep apart", () => {
  const name = [{ left: 100, top: 180, width: 190, height: 40 }];
  const there: { x: number; y: number }[] = [];
  for (let nth = 0; nth < 4; nth++) there.push(freePlace(view, name, there, nth));
  expect(there.map(({ x }) => (x > 195 ? "right" : "left"))).toEqual(["right", "left", "right", "left"]);
  for (const [at, one] of there.entries()) {
    expect(on(name, one)).toBe(0);
    for (const other of there.slice(at + 1)) expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThan(84);
  }
});

test("on a page full of words, or in a very low window, there is still a place in view", () => {
  const wall = [{ left: 0, top: 0, width: 390, height: 2000 }];
  for (const height of [60, 120, 400]) {
    const { x, y } = freePlace({ width: 390, top: 700, height }, wall, [{ x: 46, y: 746 }], 1);
    expect(x).toBeGreaterThanOrEqual(46);
    expect(x).toBeLessThanOrEqual(344);
    expect(y).toBeGreaterThanOrEqual(700);
    expect(y).toBeLessThanOrEqual(700 + height);
  }
});
