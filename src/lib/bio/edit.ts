/** Changes to a page. Each one takes a page and gives back another; the first stays as it was. */
import { contrast, mix } from "./color";
import { createBlock, uid } from "./defaults";
import type { FoundHeading, FoundLink } from "./links";
import { linkBlocks } from "./links";
import { baseBackground, bodyColours, READABLE, underTexts } from "./look";
import { MAX_BLOCKS, MAX_STICKERS } from "./normalize";
import type { Look } from "./remix";
import { starterBlock, starterSticker } from "./starter";
import { getArt, paints } from "./stickers";
import { getPreset, sameLook, wear } from "./themes";
import type { Asset, Block, BlockType, PageDoc, Sticker, Theme } from "./types";

export type Spot = Pick<Sticker, "on" | "h" | "v" | "x" | "y">;

/** Stickers from the sheet lie a little askew, each in its own way. */
const TURNS = [-9, 7, -4, 12, -13, 3, 9, -6];

/** A sticker from the set. Shapes go behind the texts, where they make a ground for them. */
export function makeSticker(art: string, spot: Spot, count = 0): Sticker {
  const drawing = getArt(art);
  const shape = drawing?.group === "shapes";
  return starterSticker({
    id: uid("st"),
    art,
    assetId: null,
    ...spot,
    size: shape ? 150 : drawing?.word ? 96 : 84,
    turn: shape ? 0 : TURNS[count % TURNS.length],
    flip: false,
    behind: shape,
    colour: "",
    second: "",
    text: drawing?.word?.text ?? "",
    bare: false,
  });
}

/** The visitor's own picture as a sticker. */
export const pictureSticker = (asset: Asset, spot: Spot): Sticker => ({ id: uid("st"), art: null, assetId: asset.id, ...spot, size: 110, turn: -4, flip: false, behind: false, colour: "", second: "", text: "", bare: false });

export const hasRoom = (doc: PageDoc): boolean => doc.stickers.length < MAX_STICKERS;

export const addSticker = (doc: PageDoc, one: Sticker): PageDoc => (hasRoom(doc) ? { ...doc, stickers: [...doc.stickers, one] } : doc);

export const changeSticker = (doc: PageDoc, id: string, change: Partial<Omit<Sticker, "id">>): PageDoc => ({ ...doc, stickers: doc.stickers.map((one) => (one.id === id ? { ...one, ...change } : one)) });

export const removeSticker = (doc: PageDoc, id: string): PageDoc => ({ ...doc, stickers: doc.stickers.filter((one) => one.id !== id) });

/** Puts a sticker on top of the others, or below them. */
export function restack(doc: PageDoc, id: string, top: boolean): PageDoc {
  const one = doc.stickers.find((sticker) => sticker.id === id);
  if (!one) return doc;
  const rest = doc.stickers.filter((sticker) => sticker.id !== id);
  return { ...doc, stickers: top ? [...rest, one] : [one, ...rest] };
}

export const changeBlock = (doc: PageDoc, id: string, change: (block: Block) => Block): PageDoc => ({ ...doc, blocks: doc.blocks.map((block) => (block.id === id ? change(block) : block)) });

/** How many more blocks the page can take. */
export const blockRoom = (doc: PageDoc): number => Math.max(0, MAX_BLOCKS - doc.blocks.length);

/** Puts blocks in front of another one, or at the end. No more than can be read again when the page is opened. */
export function insertBlocks(doc: PageDoc, blocks: readonly Block[], before: string | null = null): PageDoc {
  const at = before === null ? -1 : doc.blocks.findIndex((block) => block.id === before);
  const index = at < 0 ? doc.blocks.length : at;
  return { ...doc, blocks: [...doc.blocks.slice(0, index), ...blocks.slice(0, blockRoom(doc)), ...doc.blocks.slice(index)] };
}

/** Takes a block away, and with it the stickers that were stuck to it. */
export const removeBlock = (doc: PageDoc, id: string): PageDoc => ({ ...doc, blocks: doc.blocks.filter((block) => block.id !== id), stickers: doc.stickers.filter((one) => one.on !== id) });

export function moveBlock(doc: PageDoc, id: string, to: number): PageDoc {
  const from = doc.blocks.findIndex((block) => block.id === id);
  if (from < 0) return doc;
  const blocks = [...doc.blocks];
  const [block] = blocks.splice(from, 1);
  blocks.splice(Math.max(0, Math.min(blocks.length, to)), 0, block);
  return { ...doc, blocks };
}

/** A copy of a block right below it. Parts inside it get names of their own. */
export function copyBlock(doc: PageDoc, id: string): { doc: PageDoc; copy: Block } | null {
  const at = doc.blocks.findIndex((block) => block.id === id);
  if (at < 0 || !blockRoom(doc)) return null;
  const copy = structuredClone(doc.blocks[at]);
  copy.id = uid("b");
  if (copy.type === "grid" || copy.type === "faq" || copy.type === "social") for (const item of copy.items) item.id = uid("i");
  return { doc: { ...doc, blocks: [...doc.blocks.slice(0, at + 1), copy, ...doc.blocks.slice(at + 1)] }, copy };
}

export const newBlock = (type: BlockType): Block => starterBlock(createBlock(type));

/** One grid holds this many pictures. */
export const GRID_MAX = 24;

/** Blocks for pictures: one stands by itself, several share a grid, and very many take more than one. */
export function pictureBlocks(assets: readonly Asset[]): Block[] {
  if (assets.length === 1) return [{ ...createBlock("image"), assetId: assets[0].id } as Block];
  const blocks: Block[] = [];
  for (let from = 0; from < assets.length; from += GRID_MAX) {
    const items = assets.slice(from, from + GRID_MAX).map((one) => ({ id: uid("i"), assetId: one.id, alt: "", url: "" }));
    blocks.push({ ...createBlock("grid"), items } as Block);
  }
  return blocks;
}

/** Links that were read from a list, as buttons on the page. */
export const addLinks = (doc: PageDoc, entries: readonly (FoundLink | FoundHeading)[], options: { row: boolean; icons: boolean }, before: string | null = null): PageDoc => insertBlocks(doc, linkBlocks(entries, options), before);

/**
 * Shapes lie behind texts. When these get another colour, a shape on which they can no longer be read
 * gets one of the new look. All others keep theirs.
 */
function tint(doc: PageDoc, before: Theme): PageDoc {
  const { background, colors } = doc.theme;
  if (colors.text === before.colors.text) return doc;
  const reads = (colour: string) => contrast(colors.text, colour) >= READABLE;
  const under = new Set(underTexts(doc).filter((one) => getArt(one.art ?? "")?.group === "shapes" && !bodyColours(one).every(reads)));
  if (!under.size) return doc;
  const ground = baseBackground(doc.theme);
  const away = contrast(colors.text, "#ffffff") > contrast(colors.text, "#000000") ? "#ffffff" : "#000000";
  const own = [colors.accent, ...(background.type === "pattern" ? [background.pattern.ink] : []), ...[0.7, 0.5, 0.35, 0.22].map((part) => mix(ground, colors.accent, part)), mix(ground, away, 0.4), away];
  const colour = own.find((one) => reads(one) && contrast(one, ground) > 1.04) ?? away;
  return { ...doc, stickers: doc.stickers.map((one) => (under.has(one) ? { ...one, colour, second: reads(paints(getArt(one.art!)!, "", one.second)["2"]) ? one.second : mix(colour, away, 0.6) } : one)) };
}

export const dress = (doc: PageDoc, theme: Theme): PageDoc => tint({ ...doc, theme: wear(doc.theme, theme) }, doc.theme);
export function dressAs(doc: PageDoc, preset: string): PageDoc {
  const found = getPreset(preset);
  return found ? dress(doc, found.theme) : doc;
}

/** The look a page has now, as Remix deals with it. */
export const lookOf = (doc: PageDoc): Look => ({ theme: doc.theme, avatarShape: doc.profile.avatarShape });

/** Puts a look on a page. One with a photo, from a page that had another one, does without it here. */
export function wearLook(doc: PageDoc, look: Look): PageDoc {
  const next = dress(doc, look.theme);
  const { background } = next.theme;
  const theme = background.type === "image" && !(background.imageId && doc.assets[background.imageId]) ? { ...next.theme, background: { ...background, type: "color" as const } } : next.theme;
  return { ...next, theme, profile: { ...doc.profile, avatarShape: look.avatarShape } };
}

export const sameAs = (a: Look, b: Look): boolean => a.avatarShape === b.avatarShape && sameLook(a.theme, b.theme);

/** Puts another address in place of one, wherever the block holds it. */
export const replaceUrl = (doc: PageDoc, blockId: string, from: string, to: string): PageDoc =>
  changeBlock(doc, blockId, (block) => {
    const swap = <T extends { url: string }>(one: T): T => (one.url === from ? { ...one, url: to } : one);
    if (block.type === "link" || block.type === "image" || block.type === "video") return swap(block);
    if (block.type === "grid") return { ...block, items: block.items.map(swap) };
    if (block.type === "social") return { ...block, items: block.items.map(swap) };
    if (block.type === "vcard" && block.website === from) return { ...block, website: to };
    return block;
  });

export const addAsset = (doc: PageDoc, asset: Asset): PageDoc => ({ ...doc, assets: { ...doc.assets, [asset.id]: asset } });
