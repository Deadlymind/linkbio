import { locale, rtl, t } from "@/i18n";
import { WORD_MAX } from "./stickers";
import type { Block, PageDoc, Sticker } from "./types";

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
      : Array.from(source.split("\n").map(line => t(line)).join("\n")).slice(0, max).join("");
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

export function starterDoc(doc: PageDoc, example = false): PageDoc {
  return refresh({
    ...mark(doc, ["name"]),
    profile: refresh(mark(doc.profile, example ? ["bio", "handle"] : ["name", "bio", "handle"])),
    settings: refresh(mark(doc.settings, ["title", "description", "lang", "dir"])),
    blocks: doc.blocks.map(starterBlock),
    stickers: doc.stickers.map(starterSticker),
  });
}

export function refreshStarter(doc: PageDoc): PageDoc {
  const root = refresh(doc);
  const profile = refresh(root.profile);
  const settings = refresh(root.settings);
  const blocks = root.blocks.map(b => mapBlock(b, false));
  const stickers = root.stickers.map(one => word(one, false));
  return profile !== root.profile || settings !== root.settings || blocks.some((b, i) => b !== root.blocks[i]) || stickers.some((one, i) => one !== root.stickers[i])
    ? { ...root, profile, settings, blocks, stickers } : root;
}
