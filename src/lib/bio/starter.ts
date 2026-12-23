import { locale, rtl, t } from "@/i18n";
import { getArt, WORD_MAX } from "./stickers";
import type { Block, PageDoc, Pin, Sticker } from "./types";

// Only the factories below opt fields into translation. Object spread preserves
// the symbol through immutable edits and undo. JSON and IndexedDB omit it, so
// imported and reopened documents always remain the author's own content.
const starter = Symbol("starter text");
type Originals = Record<string, { source: string; shown: string }>;
type Tracked = { [starter]?: Originals };

function mark<T extends object>(value: T, fields: string[]): T {
  const originals: Originals = {};
  for (const field of fields) {
    const source = (value as Record<string, unknown>)[field];
    if (typeof source === "string" && source) originals[field] = { source, shown: source };
  }
  return Object.keys(originals).length ? { ...value, [starter]: originals } : value;
}

/** The dictionaries hold a text of several lines as one. Where they do not know it, every line is looked up. */
function spoken(source: string): string {
  const whole = t(source);
  return whole === source ? source.split("\n").map((line) => t(line)).join("\n") : whole;
}

function refresh<T extends object>(value: T, max = Infinity): T {
  const originals = (value as Tracked)[starter];
  if (!originals) return value;
  const updates: Record<string, string> = {};
  const next = { ...originals };
  const fields = value as Record<string, unknown>;
  let changed = false;
  for (const [field, { source, shown }] of Object.entries(originals)) {
    // A manual output language choice owns both lang and direction.
    if (fields[field] !== shown || (field === "dir" && originals.lang && fields.lang !== originals.lang.shown)) {
      delete next[field];
      changed = true;
      continue;
    }
    const translated = field === "lang" ? locale() : field === "dir" ? (rtl() ? "rtl" : "ltr")
      : Array.from(spoken(source)).slice(0, max).join("");
    if (translated !== shown) {
      changed = true;
      updates[field] = translated;
      next[field] = { source, shown: translated };
    }
  }
  return changed ? { ...value, ...updates, [starter]: next } : value;
}

function mapBlock(block: Block, init: boolean): Block {
  const render = <T extends object>(value: T, fields: string[]) => refresh(init ? mark(value, fields) : value);
  const result = render(block, ["title", "subtitle", "label", "text", "alt", "caption", "doneText", "message", "role", "note"]);
  if (result.type === "grid" || result.type === "faq") {
    const items = result.items.map(item => render(item, ["alt", "q", "a"]));
    if (items.some((item, i) => item !== result.items[i])) return { ...result, items } as Block;
  }
  return result;
}

export function starterBlock(block: Block): Block {
  return mapBlock(block, true);
}

/** The word on a sticker. A translation that is too long for it is cut. */
const word = (one: Sticker, init: boolean): Sticker => refresh(init ? mark(one, ["text"]) : one, WORD_MAX);
export const starterSticker = (one: Sticker): Sticker => word(one, true);

/** Where a sticker of an example was drawn, for a page that reads from left to right, and where it stands now. */
const spot = Symbol("starter spot");
type Spot = Pick<Sticker, "h" | "x" | "turn" | "flip">;
type Placed = { [spot]?: { drawn: Spot; shown: Spot } };
const spotOf = ({ h, x, turn, flip }: Sticker): Spot => ({ h, x, turn, flip });
const isSame = (a: Spot, b: Spot) => a.h === b.h && a.x === b.x && a.turn === b.turn && a.flip === b.flip;

/** Stickers of an example stand the other way round on a page that reads from right to left. Words stay readable. */
function place(one: Sticker, right: boolean): Sticker {
  const at = (one as Placed)[spot];
  if (!at) return one;
  // Moved by the visitor: from then on it stays where it is.
  if (!isSame(spotOf(one), at.shown)) return { ...one, [spot]: undefined } as Sticker;
  const { h, x, turn, flip } = at.drawn;
  const shown = right ? { h: (1 - h) as Pin, x: -x, turn: -turn, flip: getArt(one.art ?? "")?.word ? flip : !flip } : at.drawn;
  return isSame(shown, at.shown) ? one : ({ ...one, ...shown, [spot]: { drawn: at.drawn, shown } } as Sticker);
}

export function starterDoc(doc: PageDoc, example = false): PageDoc {
  const settings = refresh(mark(doc.settings, ["title", "description", "lang", "dir"]));
  return refresh({
    ...mark(doc, ["name"]),
    profile: refresh(mark(doc.profile, example ? ["bio", "handle"] : ["name", "bio", "handle"])),
    settings,
    blocks: doc.blocks.map(starterBlock),
    stickers: doc.stickers.map((one) => place({ ...starterSticker(one), [spot]: { drawn: spotOf(one), shown: spotOf(one) } } as Sticker, settings.dir === "rtl")),
  });
}

export function refreshStarter(doc: PageDoc): PageDoc {
  const root = refresh(doc);
  const profile = refresh(root.profile);
  const settings = refresh(root.settings);
  const blocks = root.blocks.map(b => mapBlock(b, false));
  const stickers = root.stickers.map(one => place(word(one, false), settings.dir === "rtl"));
  return profile !== root.profile || settings !== root.settings || blocks.some((b, i) => b !== root.blocks[i]) || stickers.some((one, i) => one !== root.stickers[i])
    ? { ...root, profile, settings, blocks, stickers } : root;
}
