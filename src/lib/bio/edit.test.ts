import { afterEach, describe, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import { addSticker, blockRoom, changeSticker, copyBlock, dressAs, hasRoom, insertBlocks, lookOf, makeSticker, moveBlock, newBlock, pictureBlocks, removeBlock, replaceUrl, restack, sameAs, wearLook } from "./edit";
import { contrast } from "./color";
import { getExample } from "./examples";
import { pageLinks } from "./links";
import { MAX_BLOCKS, MAX_STICKERS, normalizeDoc } from "./normalize";
import { remix } from "./remix";
import { refreshStarter } from "./starter";
import { getArt, paints } from "./stickers";
import { getPreset, THEMES } from "./themes";
import type { Asset, PageDoc } from "./types";

const page = (): PageDoc => getExample("illustrator")!.build();
const spot = { on: "profile", h: 0, v: 0, x: 0, y: 0 } as const;
const ids = (doc: PageDoc) => doc.blocks.map((block) => block.id);

describe("changes to a page", () => {
  it("leaves the first page as it was", () => {
    const doc = page();
    const before = JSON.stringify(doc);
    removeBlock(doc, doc.blocks[0].id);
    moveBlock(doc, doc.blocks[0].id, 3);
    addSticker(doc, makeSticker("heart", spot));
    changeSticker(doc, doc.stickers[0].id, { x: 999 });
    copyBlock(doc, doc.blocks[5].id);
    expect(JSON.stringify(doc)).toBe(before);
  });

  it("puts a block in front of another, or at the end", () => {
    const doc = page();
    const block = newBlock("faq");
    expect(ids(insertBlocks(doc, [block], doc.blocks[1].id)).indexOf(block.id)).toBe(1);
    expect(ids(insertBlocks(doc, [block])).at(-1)).toBe(block.id);
    // A block that has gone in the meantime.
    expect(ids(insertBlocks(doc, [block], "gone")).at(-1)).toBe(block.id);
  });

  it("moves a block and stops at both ends", () => {
    const doc = page();
    const [a, b, c] = ids(doc);
    expect(ids(moveBlock(doc, a, 2)).slice(0, 3)).toEqual([b, c, a]);
    expect(ids(moveBlock(doc, b, -5))[0]).toBe(b);
    expect(ids(moveBlock(doc, a, 99)).at(-1)).toBe(a);
  });

  it("takes the stickers of a block away with it", () => {
    const doc = page();
    const block = doc.stickers.find((one) => one.on !== "profile")!.on;
    const next = removeBlock(doc, block);
    expect(next.stickers.some((one) => one.on === block)).toBe(false);
    expect(next.stickers.length).toBe(doc.stickers.filter((one) => one.on !== block).length);
  });

  it("copies a block with new names for everything in it", () => {
    const doc = page();
    const social = doc.blocks.find((block) => block.type === "social")!;
    const { doc: next, copy } = copyBlock(doc, social.id)!;
    expect(ids(next).indexOf(copy.id)).toBe(ids(next).indexOf(social.id) + 1);
    expect(copy.id).not.toBe(social.id);
    if (copy.type !== "social" || social.type !== "social") throw new Error("not a row of icons");
    expect(copy.items.map((item) => item.url)).toEqual(social.items.map((item) => item.url));
    expect(copy.items.some((item) => social.items.some((other) => other.id === item.id))).toBe(false);
  });

  it("has room for a limited number of stickers", () => {
    let doc = page();
    for (let i = 0; i < 100; i++) doc = addSticker(doc, makeSticker("star", spot, i));
    expect(doc.stickers.length).toBe(MAX_STICKERS);
    expect(hasRoom(doc)).toBe(false);
  });

  it("never holds more blocks than can be read again, and says how much room is left", () => {
    const doc = page();
    const many = Array.from({ length: MAX_BLOCKS + 20 }, () => newBlock("link"));
    const full = insertBlocks(doc, many, doc.blocks[0].id);
    expect(full.blocks.length).toBe(MAX_BLOCKS);
    expect(full.blocks.at(-1)?.id).toBe(doc.blocks.at(-1)?.id);
    expect(blockRoom(full)).toBe(0);
    expect(copyBlock(full, full.blocks[0].id)).toBeNull();
    // Two hundred used to be the end, and whatever came after it was gone after the next reload.
    expect(normalizeDoc(JSON.parse(JSON.stringify(full))).blocks.length).toBe(MAX_BLOCKS);
  });

  it("puts one picture alone, several into a grid and very many into more than one", () => {
    const pictures = Array.from({ length: 30 }, (_, at): Asset => ({ id: `p${at}`, name: "x.png", mime: "image/png", dataUrl: "data:image/png;base64,AA==", width: 1, height: 1 }));
    expect(pictureBlocks(pictures.slice(0, 1))).toMatchObject([{ type: "image", assetId: "p0" }]);
    const grids = pictureBlocks(pictures);
    expect(grids.map((one) => one.type === "grid" && one.items.length)).toEqual([24, 6]);
    expect(grids.flatMap((one) => (one.type === "grid" ? one.items.map((item) => item.assetId) : []))).toEqual(pictures.map((one) => one.id));
  });

  it("puts a sticker on top of the others, and below them", () => {
    const doc = page();
    const { id } = doc.stickers[1];
    expect(restack(doc, id, true).stickers.at(-1)?.id).toBe(id);
    expect(restack(doc, id, false).stickers[0].id).toBe(id);
    expect(restack(doc, id, true).stickers.length).toBe(doc.stickers.length);
  });

  it("lays shapes behind the texts and everything else in front", () => {
    expect(makeSticker("blob", spot).behind).toBe(true);
    expect(makeSticker("lemon", spot).behind).toBe(false);
    expect(makeSticker("burst", spot).text).not.toBe("");
  });

  it("changes the clothes and nothing else", () => {
    const doc = page();
    const next = dressAs(doc, "midnight");
    expect(next.theme.preset).toBe("midnight");
    expect(next.blocks).toBe(doc.blocks);
    expect(next.stickers).toBe(doc.stickers);
    expect(dressAs(doc, "no such theme")).toBe(doc);
  });

  it("takes an earlier look back, picture shape included", () => {
    const doc = page();
    const before = lookOf(doc);
    const other = wearLook(doc, { theme: getPreset("arcade")!.theme, avatarShape: "square" });
    expect(sameAs(lookOf(other), before)).toBe(false);
    expect(sameAs(lookOf(wearLook(other, before)), before)).toBe(true);
    // The photo of another page is not on this one.
    const photo = { ...before.theme, background: { ...before.theme.background, type: "image" as const, imageId: "elsewhere" } };
    expect(wearLook(doc, { theme: photo, avatarShape: "circle" }).theme.background.type).toBe("color");
  });

  it("keeps texts readable on the shapes behind them, in every outfit and after every remix", () => {
    const lime = { ...makeSticker("blob", spot), colour: "#cdef45", size: 240 };
    const board = { ...makeSticker("checks", spot), colour: "#ffd52e", second: "#ffffff", size: 220 };
    const doc = addSticker(addSticker(page(), lime), board);
    const worst = (now: PageDoc) => Math.min(...now.stickers.slice(-2).flatMap((one) => Object.values(paints(getArt(one.art!)!, one.colour, one.second)).slice(0, one.art === "checks" ? 2 : 1).map((colour) => contrast(now.theme.colors.text, colour))));
    for (const { id } of THEMES) expect(worst(dressAs(doc, id)), id).toBeGreaterThanOrEqual(4.5);
    for (let seed = 0; seed < 300; seed++) expect(worst(wearLook(doc, remix(seed, lookOf(doc)))), String(seed)).toBeGreaterThanOrEqual(4.5);
    // What can be read on keeps the colour somebody chose, and so does everything while the colours are locked.
    expect(dressAs(doc, "picnic").stickers.at(-2)).toEqual(lime);
    expect(wearLook(doc, remix(3, lookOf(doc), { colours: true })).stickers).toEqual(doc.stickers);
    // Small ones, those in front and pictures are no ground for a text.
    const cat = { ...makeSticker("cat", spot), behind: true };
    expect(dressAs(addSticker(page(), cat), "midnight").stickers.at(-1)).toEqual(cat);
  });

  it("repairs an address wherever a block holds it", () => {
    const doc = page();
    const link = { ...doc.blocks[0], id: "a", type: "link", url: "htps://example.com/a" } as PageDoc["blocks"][number];
    const icons = { ...newBlock("social"), id: "b", items: [{ id: "1", platform: "instagram", url: "www.instagram,com/x" }, { id: "2", platform: "website", url: "https://example.com" }] } as PageDoc["blocks"][number];
    const card = { ...newBlock("vcard"), id: "c", firstName: "Dot", website: "htp://example.com" } as PageDoc["blocks"][number];
    let next: PageDoc = { ...doc, blocks: [link, icons, card] };
    expect(pageLinks(next).filter((one) => one.problem)).toHaveLength(3);
    for (const one of pageLinks(next)) if (one.better) next = replaceUrl(next, one.blockId, one.url, one.better);
    expect(pageLinks(next).filter((one) => one.problem)).toEqual([]);
    expect(pageLinks(next).map((one) => one.url)).toEqual(["https://example.com/a", "www.instagram.com/x", "https://example.com", "http://example.com"]);
  });
});

describe("texts of an example in the language of the page", () => {
  afterEach(() => setDictionary("en", {}));

  it("are found as a whole, although they stand on several lines", () => {
    // The dictionaries know no line breaks in English, only in the translation.
    setDictionary("de", {
      "I draw fruit with feelings. New sheet every first Friday.": "Ich zeichne Obst mit Gefühlen.\nNeuer Bogen an jedem ersten Freitag.",
      "Zine fair, table 12": "Zine-Messe, Tisch 12",
    });
    const german = page();
    expect(german.profile.bio).toBe("Ich zeichne Obst mit Gefühlen.\nNeuer Bogen an jedem ersten Freitag.");
    expect(german.blocks.some((block) => "title" in block && block.title === "Zine-Messe, Tisch 12")).toBe(true);
    setDictionary("en", {});
    expect(refreshStarter(german).profile.bio).toBe("I draw fruit with feelings.\nNew sheet every first Friday.");
  });
});
