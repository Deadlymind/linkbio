import { strFromU8, unzipSync } from "fflate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { wrap } from "./card";
import { EXAMPLES, getExample } from "./examples";
import { exportSingle, exportZip, reasonOf } from "./export";
import v1 from "./fixtures/page-v1.json";
import { FONTS } from "./fonts";
import { ImageError } from "./images";
import { composition, requests, shares } from "./measure";
import { normalizeDoc } from "./normalize";
import type { PageDoc } from "./types";
import { buildVCard, vcardFileName } from "./vcard";

/** Stands in for the font files of the app. */
beforeEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal("fetch", async (address: string) => new Response(address.endsWith(".txt") ? "Licence" : new Uint8Array(900).fill(7)));
});

const page = () => getExample("illustrator")!.build();

describe("an export that does not work", () => {
  it("names the font that did not load, and works as soon as it does", async () => {
    // One that no example wears: the others may have been read already.
    const font = FONTS.find((one) => one.file && !EXAMPLES.some(({ build }) => Object.values(build().theme.fonts).includes(one.id)))!;
    const plain = page();
    const doc = { ...plain, theme: { ...plain.theme, fonts: { ...plain.theme.fonts, heading: font.id, body: font.id } } };
    const working = fetch;
    const failures = [
      () => Promise.reject(new TypeError("Failed to fetch")),
      () => Promise.resolve(new Response("Not found", { status: 404 })),
    ];
    for (const failure of failures) {
      vi.stubGlobal("fetch", failure);
      for (const make of [exportSingle, exportZip]) await expect(make(doc).then(() => "it worked", reasonOf)).resolves.toBe(`The font ${font.label} did not load. Check the connection and try again.`);
    }
    vi.stubGlobal("fetch", working);
    expect((await exportSingle(doc)).html).toMatch(/^<!doctype html>/);
  });

  it("does not blame the connection for a picture, the memory or anything else", () => {
    expect(reasonOf(new ImageError("broken"))).toBe("A picture on the page could not be read. Replace it or take it off the page.");
    expect(reasonOf(new RangeError("Invalid string length"))).toBe("This browser has not enough memory for it. Smaller pictures help.");
    expect(reasonOf(new Error("Not allowed"))).toBe("The browser says: Not allowed");
    expect(reasonOf("stopped")).toBe("The browser says: stopped");
  });
});

describe("the single file", () => {
  it("holds everything itself", async () => {
    for (const { id, build } of EXAMPLES) {
      const { html, bytes } = await exportSingle(build());
      expect(requests(html), id).toEqual([]);
      expect(bytes).toBe(new TextEncoder().encode(html).length);
      expect(html).toMatch(/^<!doctype html>/);
    }
  });

  it("allows its own script by its fingerprint, and has none when it needs none", async () => {
    const { html } = await exportSingle(page());
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(script));
    expect(html).toContain(`script-src &#39;sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}&#39;`);
    const quiet = await exportSingle(getExample("freelancer")!.build());
    expect(quiet.html).not.toContain("<script");
    expect(quiet.html).toContain("script-src &#39;none&#39;");
  });

  it("weighs what its parts weigh", async () => {
    const { html, bytes } = await exportSingle(page());
    const { total, ...parts } = composition(html);
    expect(total).toBe(bytes);
    expect(Object.values(parts).reduce((sum, one) => sum + one, 0)).toBe(total);
    expect(parts.fonts).toBeGreaterThan(2 * 1200);
    expect(parts.stickers).toBeGreaterThan(1000);
    expect(composition((await exportSingle({ ...page(), stickers: [] })).html).stickers).toBe(0);
  });

  it("gives shares that add up to a hundred, and calls nothing that is there nothing", async () => {
    for (const { build } of EXAMPLES) {
      const list = shares(composition((await exportSingle(build())).html));
      expect(list.reduce((sum, one) => sum + one.percent, 0)).toBe(100);
      expect(list.every((one) => one.percent >= 1 && one.bytes > 0)).toBe(true);
    }
    expect(shares({ fonts: 99_990, pictures: 4, stickers: 3, text: 3, script: 0, total: 100_000 }).map((one) => one.percent)).toEqual([97, 1, 1, 1]);
    expect(shares({ fonts: 1, pictures: 1, stickers: 1, text: 0, script: 0, total: 3 }).map((one) => one.percent)).toEqual([34, 33, 33]);
  });

  it("does not hold what is hidden", async () => {
    const doc = page();
    doc.blocks = doc.blocks.map((b, at) => (at === 2 ? { ...b, visible: false } : b));
    expect((await exportSingle(doc)).html).not.toContain("Prints and postcards");
  });
});

describe("the ZIP", () => {
  const open = async (doc: PageDoc) => unzipSync((await exportZip(doc)).zip);

  it("lays pictures, fonts with their licences and the contact card next to the page", async () => {
    const files = await open(normalizeDoc(v1));
    const names = Object.keys(files);
    expect(names).toContain("index.html");
    expect(names).toContain("fonts/dm-serif-display.woff2");
    expect(names).toContain("fonts/dm-serif-display-LICENSE.txt");
    expect(names).toContain("dara-whitfield.vcf");
    expect(names.filter((name) => name.startsWith("assets/"))).toHaveLength(6);
    const html = strFromU8(files["index.html"]);
    // Every file the page names is there, and none of them lies on another server.
    for (const address of requests(html)) expect(names, address).toContain(address);
    expect(html).not.toContain("data:font");
  });

  it("brings the pictures of stickers along", async () => {
    const doc = normalizeDoc({ profile: { name: "A" }, blocks: [], assets: { a: { dataUrl: "data:image/png;base64,iVBORw0KGgo=", name: "my cat.png", width: 1, height: 1 } }, stickers: [{ assetId: "a", on: "profile" }] });
    expect(Object.keys(await open(doc))).toContain("assets/01-my-cat.png");
  });
});

describe("contact cards", () => {
  const card = (over: object) => {
    const doc = normalizeDoc({ profile: {}, blocks: [{ type: "vcard", ...over }] });
    return doc.blocks[0] as Extract<PageDoc["blocks"][number], { type: "vcard" }>;
  };
  it("escapes what separates fields and folds long lines", () => {
    const text = buildVCard(card({ firstName: "Dara; Lou", lastName: "Whit,field", note: "ä".repeat(90), website: "javascript:alert(1)" }));
    expect(text).toContain("N:Whit\\,field;Dara\\; Lou;;;\r\n");
    expect(text).not.toContain("URL");
    for (const line of text.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
  it("writes numbers and addresses the way they are dialled and written to", () => {
    const text = buildVCard(card({ firstName: "Dara", phone: "+49 (0)30 123456, 0049 170 1234567", email: " mailto:dara@example.com ", note: "one\rtwo\r\nthree" }));
    expect(text.split("\r\n").filter((line) => /^(TEL|EMAIL|NOTE)/.test(line))).toEqual(["TEL;TYPE=CELL:+4930123456", "TEL;TYPE=CELL:+491701234567", "EMAIL;TYPE=INTERNET:dara@example.com", "NOTE:one\\ntwo\\nthree"]);
    // What cannot be used is left out. An empty line would show up as an empty number.
    expect(buildVCard(card({ firstName: "Dara", phone: "on request", email: "ask me" }))).not.toMatch(/TEL|EMAIL/);
  });
  it("finds a file name for every name", () => {
    expect(vcardFileName(card({ firstName: "Zoë", lastName: "O'Hara" }))).toBe("zoe-ohara.vcf");
    expect(vcardFileName(card({ lastName: "Größe" }))).toBe("grosse.vcf");
    expect(vcardFileName(card({ firstName: "Łukasz", lastName: "Øre" }))).toBe("lukasz-ore.vcf");
    expect(vcardFileName(card({ firstName: "明" }))).toBe("contact.vcf");
  });
});

describe("the words on the share card", () => {
  const measure = (text: string) => Array.from(text).length * 10;
  it("breaks at spaces, and inside a word that is wider than the card", () => {
    expect(wrap("The Grumpy Lemon", 110, 3, measure)).toEqual(["The Grumpy", "Lemon"]);
    expect(wrap("Donaudampfschiff", 60, 3, measure)).toEqual(["Donaud", "ampfsc", "hiff"]);
    expect(wrap("", 60, 3, measure)).toEqual([]);
  });
  it("says that there is more", () => {
    const lines = wrap("one two three four five six", 60, 2, measure);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/…$/);
    for (const line of lines) expect(measure(line)).toBeLessThanOrEqual(60);
  });
});
