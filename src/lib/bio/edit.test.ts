import { describe, expect, it } from "vitest";
import { addSticker, changeSticker, copyBlock, dressAs, hasRoom, insertBlocks, makeSticker, moveBlock, newBlock, removeBlock, restack } from "./edit";
import { getExample } from "./examples";
import { MAX_STICKERS } from "./normalize";
import type { PageDoc } from "./types";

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
});
