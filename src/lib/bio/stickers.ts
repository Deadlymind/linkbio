/**
 * The sticker set. Every drawing was made for LinkBio and is written into the page as inline SVG,
 * so a page with stickers still asks no other server for anything.
 *
 * A drawing is a list of parts on a field of 100 by 100. Its white edge, as if it was cut out of a
 * sheet, comes from the same parts drawn once more in white with a thick outline.
 */
import { cleanHex, contrast, mix, readableOn } from "./color";

/** "1" and "2" are the two colours of a sticker, the others are made from them or stay as they are. */
type Paint = "1" | "2" | "dark" | "light" | "on" | "ink" | "white" | `#${string}`;

type Part = {
  paint: Paint;
  d: string;
  /** Draw a line of this width instead of filling the path. */
  line?: number;
  /** Fill it, and round its corners by this much. */
  round?: number;
};

export type ArtGroup = "pictures" | "words" | "shapes";

export interface Art {
  id: string;
  name: string;
  group: ArtGroup;
  colours: readonly [string, string];
  /** The parts that make the outline. */
  body: readonly Part[];
  /** What is drawn inside, on top. */
  inside?: readonly Part[];
  /** Where the visitor's own word stands, and how wide it may be. */
  word?: { x: number; y: number; width: number; tall: number; text: string };
}

const f = (paint: Paint, d: string, round?: number): Part => ({ paint, d, round });
const l = (paint: Paint, d: string, line: number): Part => ({ paint, d, line });

/** An ellipse as a path. */
const e = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;
const points = (list: readonly (readonly [number, number])[]) => `M${list.map(([x, y]) => `${+x.toFixed(1)} ${+y.toFixed(1)}`).join("L")}z`;
/** A star with any number of points. */
const star = (count: number, outer: number, inner: number, x = 50, y = 50, turn = -90) =>
  points(
    Array.from({ length: count * 2 }, (_, index) => {
      const angle = ((turn + (index * 180) / count) * Math.PI) / 180;
      const far = index % 2 ? inner : outer;
      return [x + Math.cos(angle) * far, y + Math.sin(angle) * far] as const;
    }),
  );
/** Discs in a circle, for petals and clouds of dots. */
const around = (count: number, far: number, r: number, x = 50, y = 50, turn = 0) =>
  Array.from({ length: count }, (_, index) => {
    const angle = ((turn + (index * 360) / count) * Math.PI) / 180;
    return e(+(x + Math.cos(angle) * far).toFixed(1), +(y + Math.sin(angle) * far).toFixed(1), r);
  }).join("");

const eyes = (left: number, right: number, y: number, r = 2.6) => f("ink", e(left, y, r, r * 1.25) + e(right, y, r, r * 1.25));
const smile = (x: number, y: number, wide = 6) => l("ink", `M${x - wide} ${y}q${wide} ${wide * 1.15} ${wide * 2} 0`, 2.8);
const cheeks = (left: number, right: number, y: number) => f("#ff7f9f", e(left, y, 3.8, 2.6) + e(right, y, 3.8, 2.6));

export const STICKERS: readonly Art[] = [
  {
    id: "cherries",
    name: "Cherries",
    group: "pictures",
    colours: ["#e4224f", "#3f9d5b"],
    body: [l("#2c7a45", "M33 54C35 36 43 24 57 15M67 56C68 40 65 26 57 15", 4.6), f("2", "M56 16c8-10 23-11 32-3-8 11-22 14-32 3z", 2), f("1", e(31, 68, 18) + e(68, 71, 18))],
    inside: [l("white", "M20 64c1-4 4-7 8-8", 3.6), eyes(62, 74, 69), smile(68, 74, 4.5), cheeks(57.5, 78.5, 75)],
  },
  {
    id: "lemon",
    name: "Grumpy lemon",
    group: "pictures",
    colours: ["#ffd52e", "#3f9d5b"],
    body: [f("2", "M61 23c2-9 12-14 22-11-1 10-12 16-22 11z", 2), f("1", "M10 62c-2-5 2-9 5-14 5-14 18-25 34-26 9-1 17 2 23 6 5 3 12 1 16 6 4 6 0 11-2 17-5 16-19 28-36 29-9 0-17-2-23-7-5-4-15-5-17-11z")],
    inside: [l("white", "M24 46c3-7 8-11 14-13", 4), l("ink", "M37 48l9 4M67 48l-9 4", 3.2), eyes(42, 62, 56), l("ink", "M46 67q6-5 12 0", 3)],
  },
  {
    id: "strawberry",
    name: "Strawberry",
    group: "pictures",
    colours: ["#f2364e", "#3f9d5b"],
    body: [f("1", "M50 91C31 85 15 60 18 43c2-13 15-17 26-12h12c11-5 24-1 26 12 3 17-13 42-32 48z"), f("2", "M50 40L33 33l9-5-6-12 12 5 5-12 5 13 12-3-6 11 9 5-15 5z", 3)],
    inside: [l("#ffd9a8", "M31 50v3M43 58v3M57 58v3M69 50v3M37 70v3M50 72v3M63 70v3M50 48v3M50 82v2", 3.2)],
  },
  {
    id: "pear",
    name: "Pear",
    group: "pictures",
    colours: ["#bfdc3f", "#3f9d5b"],
    body: [l("#7a4a2b", "M50 22c0-6 1-9 4-13", 4.6), f("2", "M54 15c6-8 17-9 25-4-5 9-17 12-25 4z", 2), f("1", "M50 19c10 0 12 8 14 17 3 13 18 17 18 33 0 14-14 23-32 23S18 83 18 69c0-16 15-20 18-33 2-9 4-17 14-17z")],
    inside: [l("white", "M29 62c1-5 4-8 7-11", 3.8), eyes(43, 59, 63), l("ink", "M47 72h8", 3), cheeks(37, 65, 70)],
  },
  {
    id: "egg",
    name: "Fried egg",
    group: "pictures",
    colours: ["#ffb21c", "#fff4de"],
    body: [f("2", "M30 19c13-10 25-1 38-3 17-2 25 13 19 27-4 9 5 18-1 30-7 13-21 9-33 14-14 5-31 3-37-13-3-9 2-16-2-27-4-13 4-19 16-28z")],
    inside: [f("1", e(51, 51, 19)), l("white", "M40 47c1-5 5-8 9-9", 4)],
  },
  {
    id: "mug",
    name: "Mug",
    group: "pictures",
    colours: ["#8fd3ff", "#e4224f"],
    body: [l("dark", "M66 46h6c14 0 14 25-1 25h-7", 7.5), f("1", "M18 36h52v32c0 11-9 20-20 20H38c-11 0-20-9-20-20z", 5), l("#b98a9f", "M35 26c-4-6 4-9 0-15M52 26c-4-6 4-9 0-15", 4.4)],
    inside: [f("#5b2a1c", e(44, 38, 21, 4)), f("2", "M44 76c-9-6-13-10-12-15 1-6 8-7 12-2 4-5 11-4 12 2 1 5-3 9-12 15z")],
  },
  {
    id: "lolly",
    name: "Ice lolly",
    group: "pictures",
    colours: ["#ff6fae", "#ffd52e"],
    body: [f("#eebf85", "M43 70h14v17a7 7 0 0 1-14 0z", 2), f("1", "M27 38c0-15 10-25 23-25s23 10 23 25v32c0 3-2 5-5 5H32c-3 0-5-2-5-5z")],
    inside: [f("2", "M27 46c8 6 15-4 23 2s15-6 23 0v14c-8 5-15-4-23 1s-15 5-23 0z"), l("white", "M36 33c1-5 4-8 8-9", 4)],
  },
  {
    id: "mushroom",
    name: "Mushroom",
    group: "pictures",
    colours: ["#e4224f", "#fff1dc"],
    body: [f("2", "M35 54h30c0 12 7 16 7 26 0 7-10 10-22 10s-22-3-22-10c0-10 7-14 7-26z"), f("1", "M9 53c0-22 18-38 41-38s41 16 41 38c0 6-9 9-41 9S9 59 9 53z")],
    inside: [f("white", e(33, 36, 7, 6) + e(57, 28, 5.5, 4.8) + e(71, 45, 6.5, 6) + e(49, 47, 4.5, 4)), eyes(44, 56, 72), smile(50, 78, 4), cheeks(38, 62, 78)],
  },
  {
    id: "daisy",
    name: "Daisy",
    group: "pictures",
    colours: ["#ff8fc0", "#ffd52e"],
    body: [f("1", around(8, 25, 13.5))],
    inside: [f("2", e(50, 50, 18)), eyes(44, 56, 48), smile(50, 54, 5)],
  },
  {
    id: "tulip",
    name: "Tulip",
    group: "pictures",
    colours: ["#ff6fae", "#3f9d5b"],
    body: [l("2", "M50 90V50", 5.5), f("2", "M50 88C36 86 26 74 24 58c14 3 24 13 26 30zM50 88c14-2 24-14 26-30-14 3-24 13-26 30z", 3), f("1", "M27 14c7 1 11 5 13 10 1-7 5-12 10-16 5 4 9 9 10 16 2-5 6-9 13-10 5 26-4 42-23 42S22 40 27 14z", 3)],
    inside: [l("dark", "M40 24c-1 10 2 19 10 26M60 24c1 10-2 19-10 26", 2.8)],
  },
  {
    id: "cactus",
    name: "Cactus",
    group: "pictures",
    colours: ["#ff8a3d", "#35a064"],
    body: [l("2", "M50 76V26", 21), l("2", "M50 62H31c-5 0-8-3-8-8v-8M50 53h18c5 0 8-3 8-8v-9", 10.5), f("#ff6fae", around(5, 5, 4.2, 50, 13, -90)), f("1", "M30 74h40l-5 17H35z", 4)],
    inside: [f("#ffd52e", e(50, 13, 2.6)), l("white", "M44 34v5M55 30v5M45 63v4", 2.8), eyes(44, 57, 48), smile(50.5, 53, 4)],
  },
  {
    id: "rainbow",
    name: "Rainbow",
    group: "pictures",
    colours: ["#f2364e", "#8fd3ff"],
    body: [l("1", "M15 70a35 35 0 0 1 70 0", 9.5), l("#ffd52e", "M24.5 70a25.5 25.5 0 0 1 51 0", 9.5), l("2", "M34 70a16 16 0 0 1 32 0", 9.5), f("#ffe3ef", e(16, 73, 10) + e(29, 76, 11) + e(71, 76, 11) + e(84, 73, 10))],
  },
  {
    id: "cloud",
    name: "Cloud",
    group: "pictures",
    colours: ["#8fd3ff", "#ffffff"],
    body: [f("1", "M28 79C16 79 8 70 8 60s8-18 17-19c2-14 14-23 27-23 12 0 21 7 25 17 9 1 16 9 16 21 0 13-9 23-22 23z")],
    inside: [l("white", "M32 40c2-6 7-10 13-11", 4.2), l("ink", "M38 56q4 4 8 0M58 56q4 4 8 0M48 64q4 4 8 0", 3), cheeks(33, 71, 63)],
  },
  {
    id: "sun",
    name: "Sun",
    group: "pictures",
    colours: ["#ffd52e", "#ff8a3d"],
    body: [l("2", "M50 9v10M50 81v10M9 50h10M81 50h10M21 21l7 7M72 72l7 7M21 79l7-7M72 28l7-7", 7.5), f("1", e(50, 50, 26))],
    inside: [eyes(42, 58, 47), smile(50, 54, 7), cheeks(35, 65, 55)],
  },
  {
    id: "moon",
    name: "Moon",
    group: "pictures",
    colours: ["#ffe27a", "#b9a4ff"],
    body: [f("1", "M62 12a39 39 0 1 0 27 53A33 33 0 0 1 62 12z", 3), f("2", star(5, 11, 5, 79, 27), 3)],
    inside: [l("ink", "M27 52q4 4 8 0M42 58q4 4 8 0M31 65q4 3 8 1", 3)],
  },
  {
    id: "star",
    name: "Star",
    group: "pictures",
    colours: ["#cdef45", "#3a0f2b"],
    body: [f("1", star(5, 37, 19, 50, 53), 11)],
    inside: [eyes(43, 57, 50), smile(50, 57, 5.5)],
  },
  {
    id: "sparkle",
    name: "Sparkle",
    group: "pictures",
    colours: ["#ffd52e", "#ff8fc0"],
    body: [f("1", "M44 12c5 29 15 39 44 44-29 5-39 15-44 32-5-17-15-27-32-32 17-5 27-15 32-44z", 4), f("2", "M79 10c2 9 5 12 13 14-8 2-11 5-13 13-2-8-5-11-13-13 8-2 11-5 13-14z", 3)],
  },
  {
    id: "bolt",
    name: "Lightning",
    group: "pictures",
    colours: ["#ffd52e", "#ff8a3d"],
    body: [f("1", "M60 11L22 55h23l-9 34 42-47H53z", 7)],
    inside: [l("white", "M52 24L36 45", 4)],
  },
  {
    id: "heart",
    name: "Heart",
    group: "pictures",
    colours: ["#c2105f", "#ffffff"],
    body: [f("1", "M50 88C24 71 9 55 10 37c1-17 21-26 35-12 2 2 4 4 5 7 1-3 3-5 5-7 14-14 34-5 35 12 1 18-14 34-40 51z")],
    inside: [l("white", "M21 38c1-7 6-11 12-11", 5)],
  },
  {
    id: "lips",
    name: "Lips",
    group: "pictures",
    colours: ["#e4224f", "#ffffff"],
    body: [f("1", "M8 47c12-4 21-20 32-20 4 0 7 2 10 5 3-3 6-5 10-5 11 0 20 16 32 20-9 19-24 29-42 29S17 66 8 47z", 3)],
    inside: [l("#7d0b2b", "M16 47c12 2 22-3 34-1 12-2 22 3 34 1", 3.6), l("white", "M29 40c3-4 6-6 10-6M42 65c5 2 11 2 16 0", 3.4)],
  },
  {
    id: "eyes",
    name: "Eyes",
    group: "pictures",
    colours: ["#3a0f2b", "#8fd3ff"],
    body: [f("1", e(31, 50, 21, 27) + e(69, 50, 21, 27))],
    inside: [f("white", e(31, 50, 16.5, 22.5) + e(69, 50, 16.5, 22.5)), f("1", e(37, 55, 9.5, 12) + e(75, 55, 9.5, 12)), f("white", e(40, 50, 3) + e(78, 50, 3))],
  },
  {
    id: "smiley",
    name: "Smiley",
    group: "pictures",
    colours: ["#ffd52e", "#3a0f2b"],
    body: [f("1", e(50, 50, 39))],
    inside: [f("2", e(38, 42, 4.6, 7.5) + e(62, 42, 4.6, 7.5)), l("2", "M27 57c5 13 13 18 23 18s18-5 23-18", 5)],
  },
  {
    id: "cat",
    name: "Cat",
    group: "pictures",
    colours: ["#ff9f3f", "#ffd7e6"],
    body: [f("1", "M16 33c-3-12-2-21 2-22 4 0 12 6 17 12 9-3 21-3 30 0 5-6 13-12 17-12 4 1 5 10 2 22 4 6 6 13 6 21 0 21-17 33-40 33S10 75 10 54c0-8 2-15 6-21z")],
    inside: [f("2", "M21 27l1-9 9 8zM79 27l-1-9-9 8z", 2), l("dark", "M50 24v8M41 25l2 7M59 25l-2 7", 3.4), eyes(35, 65, 50, 3.4), f("#e4224f", "M46 58h8l-4 5z", 2), l("ink", "M50 63q-4 6-9 2M50 63q4 6 9 2", 2.6), l("ink", "M8 56l13 2M10 67l12-3M92 56l-13 2M90 67l-12-3", 2.2)],
  },
  {
    id: "ghost",
    name: "Ghost",
    group: "pictures",
    colours: ["#d3c4ff", "#ff8fc0"],
    body: [f("1", "M20 87V47c0-19 13-33 30-33s30 14 30 33v40l-10-8-10 8-10-8-10 8-10-8z", 5)],
    inside: [f("ink", e(41, 44, 4, 6.5) + e(60, 44, 4, 6.5) + e(50.5, 59, 4, 5)), cheeks(33, 68, 54)],
  },
  {
    id: "cassette",
    name: "Cassette",
    group: "pictures",
    colours: ["#c2105f", "#ffd52e"],
    body: [f("1", "M10 25h80v52H10z", 7)],
    inside: [f("2", "M20 32h60v28H20z", 3), l("ink", "M27 38h46", 2.6), f("ink", "M33 43h34a7 7 0 0 1 0 14H33a7 7 0 0 1 0-14z"), f("white", e(34, 50, 4.4) + e(66, 50, 4.4)), f("dark", "M29 77l5-11h32l5 11z")],
  },
  {
    id: "camera",
    name: "Camera",
    group: "pictures",
    colours: ["#ff6fae", "#8fd3ff"],
    body: [f("dark", "M35 26l5-9h20l5 9z", 4), f("1", "M10 28h80v50H10z", 8)],
    inside: [f("white", e(50, 53, 20)), f("ink", e(50, 53, 15.5)), f("2", e(50, 53, 10)), f("white", e(46, 49, 3.2)), f("#ffd52e", "M72 34h10v6H72z", 2), l("white", "M14 36h12", 4)],
  },
  {
    id: "record",
    name: "Record",
    group: "pictures",
    colours: ["#cdef45", "#3a0f2b"],
    body: [f("2", e(50, 50, 40))],
    inside: [l("#7b4467", "M20 45a31 31 0 0 1 25-25M80 55a31 31 0 0 1-25 25M28 47a23 23 0 0 1 19-19M72 53a23 23 0 0 1-19 19", 2.4), f("1", e(50, 50, 14)), f("2", e(50, 50, 3.4))],
  },
  {
    id: "plane",
    name: "Paper plane",
    group: "pictures",
    colours: ["#8fd3ff", "#4aa6e0"],
    body: [f("1", "M9 47L91 13 69 86 47 62z", 5), f("2", "M47 62l-9 22-5-29z", 4)],
    inside: [f("2", "M33 55l58-42-44 49-9 22z", 2)],
  },
  {
    id: "arrow",
    name: "Arrow",
    group: "pictures",
    colours: ["#c2105f", "#ffffff"],
    body: [l("1", "M20 17c-6 36 16 58 56 54M58 52l21 18-23 17", 10)],
  },
  {
    id: "burst",
    name: "Burst",
    group: "words",
    colours: ["#ffd52e", "#3a0f2b"],
    body: [f("1", star(14, 42, 34), 4)],
    word: { x: 50, y: 50, width: 56, tall: 27, text: "New" },
  },
  {
    id: "bubble",
    name: "Speech bubble",
    group: "words",
    colours: ["#ffffff", "#3a0f2b"],
    body: [f("1", "M24 21h52c10 0 16 7 16 16v18c0 9-6 16-16 16H50L30 87l3-16h-9C14 71 8 64 8 55V37c0-9 6-16 16-16z", 2)],
    word: { x: 50, y: 46.5, width: 68, tall: 26, text: "Hello" },
  },
  {
    id: "banner",
    name: "Banner",
    group: "words",
    colours: ["#c2105f", "#8a0a43"],
    body: [f("2", "M7 42h22v32H7l8-16zM93 42H71v32h22l-8-16z", 2), f("1", "M17 32h66v33H17z", 3)],
    word: { x: 50, y: 48.5, width: 58, tall: 22, text: "Sale" },
  },
  {
    id: "ticket",
    name: "Ticket",
    group: "words",
    colours: ["#8fd3ff", "#3a0f2b"],
    body: [f("1", "M9 29h82v14a8 8 0 0 0 0 16v14H9V59a8 8 0 0 0 0-16z", 3)],
    inside: [l("dark", "M23 35v4M23 45v4M23 55v4M23 65v3M77 35v4M77 45v4M77 55v4M77 65v3", 2.6)],
    word: { x: 50, y: 51, width: 46, tall: 22, text: "Tour" },
  },
  {
    id: "label",
    name: "Label",
    group: "words",
    colours: ["#3a0f2b", "#ffffff"],
    body: [f("1", "M8 35h84v30H8z", 3)],
    word: { x: 50, y: 50.5, width: 74, tall: 21, text: "This one" },
  },
  { id: "disc", name: "Disc", group: "shapes", colours: ["#ff8fc0", "#ffffff"], body: [f("1", e(50, 50, 46))] },
  { id: "half", name: "Half disc", group: "shapes", colours: ["#ff8a3d", "#ffffff"], body: [f("1", "M4 73a46 46 0 0 1 92 0z")] },
  { id: "arch", name: "Arch", group: "shapes", colours: ["#b9a4ff", "#ffffff"], body: [f("1", "M20 96V42a30 30 0 0 1 60 0v54z")] },
  { id: "ring", name: "Ring", group: "shapes", colours: ["#c2105f", "#ffffff"], body: [l("1", e(50, 50, 36), 17)] },
  { id: "wave", name: "Wave", group: "shapes", colours: ["#35a064", "#ffffff"], body: [l("1", "M7 58c7-22 19-22 25-6s17 17 24-1 17-19 24-3c3 7 8 11 13 9", 11)] },
  { id: "zigzag", name: "Zigzag", group: "shapes", colours: ["#e4224f", "#ffffff"], body: [l("1", "M7 62l17-24 17 24 17-24 17 24 17-24", 10)] },
  { id: "blob", name: "Blob", group: "shapes", colours: ["#cdef45", "#ffffff"], body: [f("1", "M27 13c17-10 38-9 52 4 15 13 19 35 10 52-9 18-30 27-51 25C19 92 5 79 4 59 3 40 11 22 27 13z")] },
  { id: "clover", name: "Clover", group: "shapes", colours: ["#ffd52e", "#ffffff"], body: [f("1", around(4, 23, 23.5, 50, 50, 45) + e(50, 50, 20))] },
  { id: "plus", name: "Plus", group: "shapes", colours: ["#8fd3ff", "#ffffff"], body: [f("1", "M36 5h28v31h31v28H64v31H36V64H5V36h31z", 4)] },
  { id: "triangle", name: "Triangle", group: "shapes", colours: ["#ff6fae", "#ffffff"], body: [f("1", "M50 12l40 72H10z", 10)] },
  {
    id: "dots",
    name: "Dots",
    group: "shapes",
    colours: ["#3a0f2b", "#ffffff"],
    body: [f("1", [12, 37, 62, 87].flatMap((y) => [12, 37, 62, 87].map((x) => e(x, y, 6.5))).join(""))],
  },
  { id: "stripes", name: "Stripes", group: "shapes", colours: ["#ff8a3d", "#ffffff"], body: [l("1", "M8 36L36 8M8 64L64 8M8 92L92 8M36 92l56-56M64 92l28-28", 8)] },
  {
    id: "checks",
    name: "Checks",
    group: "shapes",
    colours: ["#3a0f2b", "#ffffff"],
    body: [f("2", "M4 4h92v92H4z"), f("1", [0, 1, 2, 3].flatMap((row) => [0, 1].map((at) => `M${4 + 23 * (at * 2 + (row % 2))} ${4 + 23 * row}h23v23h-23z`)).join(""))],
  },
  { id: "scribble", name: "Scribble", group: "shapes", colours: ["#c2105f", "#ffffff"], body: [l("1", "M6 58C20 26 33 22 34 34S20 72 32 72s22-44 34-42-14 40-2 42 18-20 30-30", 6.5)] },
];

const byId = new Map(STICKERS.map((art) => [art.id, art]));

export const getArt = (id: string): Art | undefined => byId.get(id);
export const isArt = (id: unknown): id is string => typeof id === "string" && byId.has(id);

/** Longer words would be too small to read. */
export const WORD_MAX = 16;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** How wide a word is in letters of one em. Letters of Chinese, Japanese and Korean fill the whole em. */
export function wordWidth(text: string): number {
  let width = 0;
  for (const sign of text) width += /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/u.test(sign) ? 1 : /[\s.,:;!|'’ilI1]/.test(sign) ? 0.32 : /[MW@%&mw]/.test(sign) ? 0.86 : 0.6;
  return Math.max(0.6, width);
}

/** The size at which the word fits its place on the sticker. `wide` says how much wider than usual the letters of the typeface are. */
export const wordSize = (art: Art, text: string, wide = 1): number => (art.word ? Math.floor(Math.min(art.word.tall, art.word.width / (wordWidth(text) * Math.max(1, wide))) * 10) / 10 : 0);

const INK = "#3a0f2b";

/** What a sticker paints with, from its one or two colours. */
export function paints(art: Art, colour = "", second = ""): Record<Exclude<Paint, `#${string}`>, string> {
  const one = cleanHex(colour, art.colours[0]);
  const two = cleanHex(second, art.colours[1]);
  return { "1": one, "2": two, dark: mix(one, INK, 0.28), light: mix(one, "#ffffff", 0.4), on: contrast(one, INK) >= 4.5 ? INK : readableOn(one), ink: INK, white: "#ffffff" };
}

export interface StickerLook {
  colour?: string;
  second?: string;
  /** The visitor's own word, on stickers that have room for one. */
  text?: string;
  /** Without the white edge. Shapes never have one. */
  bare?: boolean;
  /** Without its word: a canvas writes that itself, in the font of the page. */
  wordless?: boolean;
  /** Attributes for the svg element. */
  attrs?: string;
  /** Style of the word. Pages use their heading font. */
  font?: string;
  /** How wide the letters of that font are, see `wide` in fonts.ts. */
  wide?: number;
}

/** A sticker as SVG text. */
export function stickerSvg(art: Art, look: StickerLook = {}): string {
  const colours = paints(art, look.colour, look.second);
  const colour = (paint: Paint) => (paint.startsWith("#") ? paint : colours[paint as keyof typeof colours]);
  const draw = ({ paint, d, line, round }: Part) =>
    line ? `<path d="${d}" fill="none" stroke="${colour(paint)}" stroke-width="${line}"/>` : `<path d="${d}" fill="${colour(paint)}"${round ? ` stroke="${colour(paint)}" stroke-width="${round}"` : ""}/>`;
  const edged = art.group !== "shapes" && !look.bare;
  const rim = edged
    ? `<g fill="#fff" stroke="#fff">${art.body.map(({ d, line, round }) => (line ? `<path d="${d}" fill="none" stroke-width="${line + 8}"/>` : `<path d="${d}" stroke-width="${(round ?? 0) + 8}"/>`)).join("")}</g>`
    : "";
  const text = art.word ? Array.from(look.text?.trim() || art.word.text).slice(0, WORD_MAX).join("") : "";
  const word = art.word && !look.wordless
    ? `<text x="${art.word.x}" y="${art.word.y}" text-anchor="middle" dominant-baseline="central" fill="${colours.on}" font-size="${wordSize(art, text, look.wide)}"${look.font ? ` style="${look.font}"` : ""}>${escape(text)}</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${look.attrs ? ` ${look.attrs}` : ""}><g stroke-linecap="round" stroke-linejoin="round">${rim}${art.body.map(draw).join("")}${(art.inside ?? []).map(draw).join("")}</g>${word}</svg>`;
}
