import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { makeQr, type QrOptions } from "./qr";

/** Paints the few shapes a code is made of, and reads the picture with a program that knows nothing of ours. */
function readBack(svg: string, scale: number): string | undefined {
  const side = Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1]) * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  const paint = (left: number, top: number, right: number, bottom: number, inside: (x: number, y: number) => boolean = () => true) => {
    for (let y = Math.floor(top * scale); y < Math.ceil(bottom * scale); y++) {
      for (let x = Math.floor(left * scale); x < Math.ceil(right * scale); x++) {
        if (inside((x + 0.5) / scale, (y + 0.5) / scale)) pixels.fill(17, (y * side + x) * 4, (y * side + x) * 4 + 3);
      }
    }
  };
  for (const [, x, y, run] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) paint(Number(x), Number(y), Number(x) + Number(run), Number(y) + 1);
  for (const [, cx, cy, r] of svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)) {
    const [x0, y0, far] = [Number(cx), Number(cy), Number(r)];
    paint(x0 - far, y0 - far, x0 + far, y0 + far, (x, y) => Math.hypot(x - x0, y - y0) <= far);
  }
  return jsQR(pixels, side, side)?.data;
}

const LEVELS: QrOptions["level"][] = ["L", "M", "Q", "H"];
const ADDRESSES = ["https://a.co", "https://dot.example.com/links", "https://xn--bcher-kva.example/%C3%A4pfel?from=zine&page=2", `https://example.com/${"long-".repeat(40)}`];

describe("QR codes", () => {
  it.each(["square", "round"] as const)("a second program reads %s codes, short and long, with every correction", (dots) => {
    for (const address of ADDRESSES) {
      for (const level of LEVELS) {
        const code = makeQr(address, { fg: "#111111", bg: "#ffffff", level, dots });
        for (const scale of [6, 12]) expect([address, level, scale, readBack(code?.svg ?? "", scale)]).toEqual([address, level, scale, address]);
      }
    }
  });

  it("takes a lower correction when a long address needs the room", () => {
    // 2010 letters: more than the 1273 that fit with the highest correction, fewer than the 2953 of the lowest.
    const long = `https://a.co/${"x".repeat(1997)}`;
    const code = makeQr(long, { fg: "#111111", bg: "#ffffff", level: "H", dots: "square" });
    expect(code).not.toBeNull();
    expect(code?.level).toBe("M");
    expect(readBack(code?.svg ?? "", 4)).toBe(long);
  });

  it("keeps letters outside of ASCII, and says when a text is too long", () => {
    const look: QrOptions = { fg: "#111111", bg: "#ffffff", level: "M", dots: "square" };
    expect(readBack(makeQr("Łucja Żółw 🍋", look)?.svg ?? "", 8)).toBe("Łucja Żółw 🍋");
    expect(makeQr("a".repeat(3000), look)).toBeNull();
  });
});
