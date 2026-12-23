import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import v1 from "./fixtures/page-v1.json";
import { DEFAULT_CAMPAIGN } from "./campaign";
import { reviewDoc } from "./checks";
import { lowest } from "./color";
import { createBlock, createDoc } from "./defaults";
import { dressAs, lookOf, wearLook } from "./edit";
import { EXAMPLES, getExample } from "./examples";
import { fontPath, FONTS, getFont, lettersFor } from "./fonts";
import { backgroundSamples } from "./look";
import { requests } from "./measure";
import { MAX_STICKERS, normalizeDoc, usedAssetIds } from "./normalize";
import { remix } from "./remix";
import { across, type RenderOptions, renderPage } from "./render";
import { refreshStarter } from "./starter";
import type { Block, PageDoc, Sticker } from "./types";

const options: RenderOptions = { mode: "export", assetUrl: (asset) => asset.dataUrl, fontUrl: () => "data:font/woff2;base64,AAAA", vcardHref: () => "data:text/vcard,x", now: Date.parse("2027-03-01") };
const render = (doc: PageDoc, more: Partial<RenderOptions> = {}) => renderPage(doc, { ...options, ...more });
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const EVIL = `"><img src=x onerror=alert(1)><script>alert(2)</script>'</style>`;

describe("a page from the first version", () => {
  const doc = normalizeDoc(clone(v1));

  it("keeps everything that was in it", () => {
    expect(doc.version).toBe(2);
    expect(doc.id).toBe("page-v1");
    expect(doc.blocks.map((b) => b.type)).toEqual(v1.blocks.map((b) => b.type));
    expect(doc.profile).toEqual(v1.profile as PageDoc["profile"]);
    expect(Object.keys(doc.assets).sort()).toEqual(Object.keys(v1.assets).sort());
    expect(doc.settings).toMatchObject(v1.settings as Partial<PageDoc["settings"]>);
    expect(doc.theme.colors).toEqual(v1.theme.colors);
    expect(doc.theme.background).toMatchObject(v1.theme.background as Partial<PageDoc["theme"]["background"]>);
  });

  it("looks the way it did: the new settings start where the old look was", () => {
    expect(doc.stickers).toEqual([]);
    expect(doc.theme.fonts).toEqual({ ...v1.theme.fonts, size: "md", scale: 1.6 });
    expect(doc.theme.background.sheet).toBe(false);
    expect(doc.settings.campaign).toEqual(DEFAULT_CAMPAIGN);
    const { css, html } = render(doc);
    expect(css).toContain("font-size:min(1.6em,");
    expect(css).toContain("linear-gradient(180deg,#f3dfc9,#e7c3a1)");
    expect(css).toContain("--corner:14px");
    expect(html).toContain("https://example.com/collections/autumn\"");
    expect(html).not.toContain("utm_");
  });

  it("keeps the small things of the old look until it gets another one", () => {
    const page = normalizeDoc({ ...clone(v1), blocks: [...clone(v1).blocks, { type: "video", url: "https://youtu.be/aqz-KE-bpKQ" }, { type: "divider", style: "line" }, { type: "divider", style: "dots" }] });
    expect(page.theme.classic).toBe(true);
    const { css } = render(page);
    // Taken from what the first version wrote into this page.
    for (const rule of ["--line:rgba(67,32,15,0.16)", "--card:rgba(67,32,15,0.07)", "letter-spacing:-.01em", "line-height:1.2", "margin:4px 0 0", "font-size:.74em;color:var(--muted);text-transform:uppercase;letter-spacing:.06em", "font-size:1.7em", "linear-gradient(135deg,#6d2c12,#220d06)", "text-shadow:0 1px 8px rgba(0,0,0,.6)", ".dv--line{height:1px", ".dv--dots i{width:5px;height:5px"]) expect(css, rule).toContain(rule);
    expect(normalizeDoc(clone(page)).theme.classic).toBe(true);
    for (const next of [dressAs(page, "midnight"), wearLook(page, remix(5, lookOf(page)))]) {
      expect(next.theme.classic).toBeUndefined();
      expect(render(next).css).not.toContain("linear-gradient(135deg");
    }
    // Going back to a look from before brings all of it back.
    expect(render(wearLook(dressAs(page, "midnight"), lookOf(page))).css).toBe(css);
    expect(normalizeDoc(clone(createDoc())).theme.classic).toBeUndefined();
  });

  it("still leaves out what was hidden, and shows by date what has one", () => {
    const { html } = render(doc, { now: Date.parse("2020-01-01") });
    expect(html).not.toContain("Secret stock list");
    expect(html).toMatch(/data-until="\d+" hidden/);
  });

  it("leaves a link out of the file once its last day is over", () => {
    const block = doc.blocks.find((b) => b.type === "link" && b.schedule.until);
    if (block?.type !== "link") throw new Error("no link with an end");
    const end = Date.parse(block.schedule.until);
    expect(render(doc, { now: end - 1000 }).html).toContain(block.title);
    expect(render(doc, { now: end }).html).not.toContain(block.title);
    // The workspace still shows it, with a note.
    expect(render(doc, { mode: "preview", now: end }).html).toContain("blk--sched");
  });

  it("opens again after it was saved by this version", () => expect(normalizeDoc(clone(doc))).toEqual(doc));
});

describe("normalizeDoc", () => {
  it("refuses what is no page and what comes from a later version", () => {
    for (const value of [null, 5, "x", [], {}, { theme: {} }]) expect(() => normalizeDoc(value)).toThrow();
    expect(() => normalizeDoc({ ...clone(v1), version: 99 })).toThrow("newer version");
  });

  it("replaces nonsense by something that works", () => {
    const doc = normalizeDoc({
      profile: { name: 7, avatarShape: "url(x)", avatarSize: 9e9 },
      blocks: [{ type: "script", html: "<script>" }, { type: "link", title: "ok", url: 5, icon: "constructor", id: "a b" }, null],
      theme: { background: { type: "pattern", color: "red;}</style>", pattern: { kind: "../x", ink: "url(//evil.example)", size: -4 } }, colors: { text: "#12" }, fonts: { heading: "Comic Sans", scale: 1e9 }, button: { shape: "9px;}" } },
      stickers: [{ art: "lemon", on: "profile", size: "big", turn: 1e6, h: 0.3 }, { art: "../../x", on: "profile" }, { art: "lemon", on: "no such block" }, { assetId: "missing", on: "profile" }],
    });
    expect(doc.blocks).toHaveLength(1);
    expect(doc.stickers).toHaveLength(1);
    expect(doc.stickers[0]).toMatchObject({ art: "lemon", size: 72, turn: 180, h: 0.5 });
    expect(doc.theme.fonts.scale).toBe(5);
    expect(doc.theme.background).toMatchObject({ color: "#e2f3ff", pattern: { kind: "gingham", ink: "#8fd3ff", size: 12 } });
    expect(render(doc).css).not.toMatch(/evil|<|Comic/);
  });

  it("keeps the pictures of stickers, drops pictures nobody shows, and gives every sticker its own name", () => {
    const asset = { mime: "image/png", dataUrl: "data:image/png;base64,iVBORw0KGgo=", width: 4, height: 4, name: "dot" };
    const doc = normalizeDoc({ profile: {}, blocks: [], assets: { a1: asset, a2: asset }, stickers: [{ id: "s", assetId: "a1", on: "profile" }, { id: "s", art: "star", on: "profile" }] });
    expect(Object.keys(doc.assets)).toEqual(["a1"]);
    expect([...usedAssetIds(doc)]).toEqual(["a1"]);
    expect(new Set(doc.stickers.map((one) => one.id)).size).toBe(2);
    expect(normalizeDoc({ profile: {}, stickers: Array.from({ length: 200 }, () => ({ art: "star", on: "profile" })) }).stickers).toHaveLength(MAX_STICKERS);
  });

  it("takes drawn pictures only when they are nothing but shapes", () => {
    const taken = (svg: string) => normalizeDoc({ profile: { avatarId: "a" }, blocks: [], assets: { a: { mime: "image/svg+xml", dataUrl: `data:image/svg+xml;base64,${btoa(svg)}`, width: 4, height: 4, name: "x" } } }).profile.avatarId;
    expect(taken('<svg xmlns="http://www.w3.org/2000/svg"><g fill="none"><path d="M0 0h4"/></g></svg>')).toBe("a");
    for (const inside of ["<script>alert(1)</script>", "<x:script xmlns:x='http://www.w3.org/2000/svg'>alert(1)</x:script>", '<rect onload="alert(1)"/>', '<image href="https://evil.example/x.png"/>', "<foreignObject><p>x</p></foreignObject>", "<!-- x -->"]) {
      expect([inside, taken(`<svg xmlns="http://www.w3.org/2000/svg">${inside}</svg>`)]).toEqual([inside, null]);
    }
    expect(taken('<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "b">]><svg/>')).toBeNull();
    // The pictures of all examples, and of the first version, pass.
    for (const { build } of EXAMPLES) expect(Object.keys(normalizeDoc(clone(build())).assets)).toEqual(Object.keys(build().assets));
    expect(Object.keys(normalizeDoc(clone(v1)).assets).length).toBe(Object.keys(v1.assets).length);
  });
});

describe("renderPage", () => {
  const example = getExample("illustrator")!.build();

  it("turns text into text, wherever it was typed", () => {
    const doc = normalizeDoc({
      name: EVIL,
      profile: { name: EVIL, handle: EVIL, bio: EVIL },
      settings: { title: EVIL, description: EVIL, footer: EVIL, lang: `en" onload="x`, url: "javascript:alert(1)" },
      blocks: [
        { id: "a", type: "link", title: EVIL, subtitle: EVIL, url: `https://example.com/${EVIL}` },
        { type: "header", text: EVIL },
        { type: "text", text: EVIL },
        { type: "video", url: "https://youtu.be/aqz-KE-bpKQ", title: EVIL },
        { type: "contact", kind: "email", value: "a@example.com", label: EVIL, message: EVIL },
        { type: "vcard", firstName: EVIL, label: EVIL },
        { type: "countdown", title: EVIL, doneText: EVIL, target: "2031-01-01" },
        { type: "faq", title: EVIL, items: [{ q: EVIL, a: EVIL }] },
      ],
      stickers: [{ art: "burst", on: "a", text: `"><script>x` }],
    });
    for (const mode of ["export", "preview", "mini"] as const) {
      const { html } = render(doc, { mode });
      const outside = html.replace(/<script>\(function\(\)[\s\S]*?<\/script>/, "");
      expect(outside).not.toMatch(/<script/i);
      expect(outside).not.toMatch(/<img src=x/);
      // An attribute that runs code would have to stand outside of the quotes.
      expect(outside.replace(/="[^"]*"/g, "=")).not.toMatch(/<[^>]*\son\w+\s*=/i);
      expect(outside.match(/<\/style>/g)).toHaveLength(1);
      expect(html).not.toMatch(/href="\s*javascript:/i);
    }
  });

  it.each(["javascript:alert(1)", "java\nscript:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:x"])("never makes a link out of %j", (url) => {
    const asset = { mime: "image/png", dataUrl: "data:image/png;base64,iVBORw0KGgo=", width: 4, height: 4, name: "dot" };
    const doc = normalizeDoc({
      profile: { name: "A" },
      assets: { a: asset },
      settings: { url },
      blocks: [
        { type: "link", title: "One", url },
        { type: "image", assetId: "a", url },
        { type: "grid", items: [{ assetId: "a", url }] },
        { type: "social", items: [{ platform: "website", url }] },
        { type: "video", url },
        ...["email", "phone", "sms", "whatsapp", "telegram", "link"].map((kind) => ({ type: "contact", kind, value: url, label: kind })),
      ],
    });
    for (const mode of ["export", "preview", "mini"] as const) {
      const { body, html } = render(doc, { mode });
      expect(body).not.toContain("href=");
      expect(html).not.toMatch(/canonical/);
    }
  });

  it("asks no other server for anything, and says so in its security policy", () => {
    for (const { build } of EXAMPLES) {
      const { html } = render(build());
      expect(requests(html)).toEqual([]);
      expect(html).toContain("default-src &#39;none&#39;");
    }
    // The counter does count: a page with a foreign picture, font and script has three.
    expect(requests('<img src="https://a.example/x.png"><style>@font-face{src:url(https://a.example/f.woff2)}</style><script src="https://a.example/x.js"></script><a href="https://a.example">x</a>')).toHaveLength(3);
  });

  it("writes stickers as drawings that move with their block", () => {
    const { body } = render(example);
    const first = body.split('<div class="blk"').find((one) => one.includes("Grumpy Lemon"))!;
    expect(body.match(/class="st[ "]/g)).toHaveLength(example.stickers.length);
    expect(body).toContain('role="img" aria-label="New"');
    expect(first).toContain("left:calc(100% + -18px)");
    // Moved to another place in the list, the sticker goes along.
    const turned = { ...example, blocks: [...example.blocks].reverse() };
    expect(render(turned).body.indexOf('aria-label="New"')).toBeGreaterThan(render(turned).body.indexOf("Grumpy Lemon"));
    // With its block hidden it is not in the file either.
    const hidden = { ...example, blocks: example.blocks.map((b, at) => (at ? b : { ...b, visible: false })) };
    expect(render(hidden).html).not.toContain('aria-label="New"');
  });

  it("keeps a sticker from beside a wide column in sight on a phone", () => {
    expect(across({ h: 1, x: -18 }, "100vw")).toBe("calc(100% + -18px)");
    // 260 pixels to the right of a block: never further than the edge of the screen.
    expect(across({ h: 1, x: 260 }, "100vw")).toBe("min(calc(100% + 260px),calc(50% + 100vw/2 - 12px))");
    expect(across({ h: 0, x: -260 }, "390px")).toBe("max(calc(0% + -260px),calc(50% - 390px/2 + 12px))");
    expect(across({ h: 0.5, x: 0 }, "100vw")).toBe("calc(50% + 0px)");
  });

  it("does not turn (1) or (c) into signs of their own", () => {
    const doc = createDoc();
    const css = (font: string) => renderPage({ ...doc, theme: { ...doc.theme, fonts: { ...doc.theme.fonts, heading: font, body: font } } }, options).html;
    expect(css("rethink-sans")).toContain("no-common-ligatures");
    expect(css("fraunces")).not.toContain("no-common-ligatures");
  });

  it("marks parts only for the workspace", () => {
    expect(render(example).html).not.toMatch(/data-id|data-st=|class="empty"/);
    const preview = render(example, { mode: "preview" });
    expect(preview.body).toContain('data-id="profile"');
    expect(preview.script).toBe("");
  });

  it("draws the badge in the accent only where that stands out, else like the name", () => {
    const doc = getExample("creator")!.build();
    const drawn = { accent: 0, text: 0 };
    for (let seed = 1; seed <= 150; seed++) {
      const dressed = wearLook(doc, remix(seed, lookOf(doc)));
      const colour = /\.vf\{[^}]*color:var\(--(accent|text)\)/.exec(render(dressed).html)![1] as keyof typeof drawn;
      drawn[colour]++;
      expect(lowest(dressed.theme.colors[colour], backgroundSamples(dressed.theme)), `look ${seed}`).toBeGreaterThanOrEqual(3);
    }
    expect(Math.min(drawn.accent, drawn.text)).toBeGreaterThan(0);
  });

  it("shows a place for blocks that are still empty, and leaves them out of the file", () => {
    const blocks = (["image", "grid", "social", "video", "vcard"] as const).map((type) => createBlock(type));
    const doc: PageDoc = { ...createDoc(), blocks: [...blocks, { ...createBlock("link"), title: "", url: "" } as Block] };
    expect(render(doc, { mode: "preview" }).body.match(/class="empty"/g)).toHaveLength(6);
    expect(render(doc).body).toContain('<div class="blocks"></div>');
  });

  it("puts only the rules a page uses into it", () => {
    const small = render(normalizeDoc({ profile: { name: "A" }, blocks: [{ type: "header", text: "Hello" }] })).css;
    for (const rule of [".btn{", ".fq{", ".vd{", ".cd{", ".st{", ".so{", "@keyframes pulse"]) expect(small).not.toContain(rule);
    expect(small).toContain(".hd{");
  });

  it("tags web links when asked, and nothing else", () => {
    const doc = clone(example);
    doc.settings.campaign = { on: true, source: "tiktok", medium: "", name: "", each: true };
    const { body } = render(doc);
    expect(body).toContain("https://example.com/zines/grumpy-lemon?utm_source=tiktok&amp;utm_content=the-grumpy-lemon-my-new-zine");
    expect(body).toContain('href="https://instagram.com/example"');
    expect(body).toContain('href="mailto:hello@example.com"');
  });

  it("has one main heading, also without a name", () => {
    expect(render(example).body.match(/<h1/g)).toHaveLength(1);
    expect(render({ ...example, profile: { ...example.profile, name: "" } }).body).toContain('<h1 class="sr">');
  });

  it("makes long names smaller instead of cutting them", () => {
    const size = (name: string) => Number(/100cqw\/([\d.]+)/.exec(render({ ...example, profile: { ...example.profile, name } }).css)![1]);
    expect(size("Donaudampfschifffahrtsgesellschaft")).toBeGreaterThan(size("Dot Marigold") * 3);
    expect(size("ドット・マリーゴールドの部屋")).toBeGreaterThan(size("Dot"));
  });
});

describe("fonts and their alphabets", () => {
  const base = createDoc();
  const page = (name: string, bio: string, heading = "shrikhand", body = "inter"): PageDoc => ({ ...base, profile: { ...base.profile, name, bio }, theme: { ...base.theme, fonts: { ...base.theme.fonts, heading, body } } });
  const asked = (doc: PageDoc, mode: RenderOptions["mode"] = "export") => {
    const files: string[] = [];
    renderPage(doc, { ...options, mode, fontUrl: (font, part) => (files.push(fontPath(font, part)), "") });
    return files;
  };

  it("puts an alphabet into the file only when the page has such letters", () => {
    expect(asked(page("Zoë Müller", "Crème brûlée – 5 €"))).toEqual(["/fonts/shrikhand.woff2", "/fonts/inter.woff2"]);
    expect(asked(page("Łucja Żółw", "Hello"))).toEqual(["/fonts/shrikhand.woff2", "/letters/shrikhand-ext.woff2", "/fonts/inter.woff2"]);
    expect(asked(page("Hello", "Привіт, світе"))).toEqual(["/fonts/shrikhand.woff2", "/fonts/inter.woff2", "/letters/inter-cyrillic.woff2"]);
    expect(asked(page("Hello", "Đây là trang của tôi. Mọi thứ ở đây."))).toEqual(["/fonts/shrikhand.woff2", "/fonts/inter.woff2", "/letters/inter-vietnamese.woff2"]);
    // In Croatian the same letter comes from the smaller file.
    expect(asked(page("Hello", "Đak"))).toEqual(["/fonts/shrikhand.woff2", "/fonts/inter.woff2", "/letters/inter-ext.woff2"]);
    expect(asked(page("Łucja", "Żółw", "system", "system-serif"))).toEqual([]);
  });

  it("gives an alphabet its range, after the basic letters", () => {
    const { css } = render(page("Łucja", "Hello"));
    expect(css.match(/@font-face\{font-family:"LB Shrikhand"[^}]*\}/g)?.map((rule) => /unicode-range:U\+100-130/.test(rule))).toEqual([false, true]);
  });

  it("does not count what is hidden, or only told to a screen reader", () => {
    const portrait = { ...getExample("illustrator")!.build() };
    const files = asked({ ...portrait, profile: { ...portrait.profile, name: "Łucja Żółw" } });
    expect(files).toContain("/letters/shrikhand-ext.woff2");
    expect(files).not.toContain("/letters/rethink-sans-ext.woff2");
    const block = { ...createBlock("header"), text: "Żółw", visible: false } as Block;
    expect(asked({ ...page("Hello", "Hello"), blocks: [block] })).toHaveLength(2);
    expect(asked({ ...page("Hello", "Hello"), blocks: [{ ...block, visible: true }] })).toContain("/letters/shrikhand-ext.woff2");
  });

  it("lets the workspace have every alphabet, for the browser to choose from", () => {
    expect(asked(page("Hello", "Hello"), "preview")).toEqual(["/fonts/shrikhand.woff2", "/letters/shrikhand-ext.woff2", "/fonts/inter.woff2", "/letters/inter-ext.woff2", "/letters/inter-vietnamese.woff2", "/letters/inter-cyrillic.woff2"]);
  });

  it("says which letters a font does not have", () => {
    const said = (doc: PageDoc) => reviewDoc(doc).map((one) => one.message).filter((message) => message.includes("does not have the letters"));
    expect(said(page("Łucja Żółw", "Привіт"))).toEqual([]);
    expect(said(page("Привіт", "Привіт"))).toEqual(["Shrikhand does not have the letters П р и в і т. They appear in a typeface of the visitor's device."]);
    expect(said(page("Привіт", "你好", "system", "system"))).toEqual([]);
    expect(lettersFor(getFont("outfit"), "Mọi")).toEqual({ parts: [], missing: ["ọ"] });
    // The Romanian Ț belongs to an alphabet that Shrikhand has, but nobody has drawn it.
    expect(lettersFor(getFont("shrikhand"), "Țară")).toEqual({ parts: ["ext"], missing: ["Ț"] });
    expect(lettersFor(getFont("shrikhand"), "Ț")).toEqual({ parts: [], missing: ["Ț"] });
    expect(lettersFor(getFont("nunito"), "Țară")).toEqual({ parts: ["ext"], missing: [] });
  });

  it("finds a file for every alphabet, and has none left over", () => {
    const told = FONTS.flatMap((font) => (font.letters ?? []).map((part) => fontPath(font, part)));
    const files = (folder: string) => readdirSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../public", folder)).filter((name) => name.endsWith(".woff2"));
    expect(files("letters").map((name) => `/letters/${name}`).sort()).toEqual(told.sort());
    expect(files("fonts").sort()).toEqual(FONTS.flatMap((font) => font.file ?? []).sort());
  });
});

describe("an example, while the language changes", () => {
  afterEach(() => setDictionary("en", {}));
  const spots = (doc: PageDoc) => doc.stickers.map(({ art, h, x, turn, flip }) => ({ art, h, x: x + 0, turn: turn + 0, flip }));

  it("stands the other way round where one reads from right to left, and comes back", () => {
    const doc = getExample("illustrator")!.build();
    setDictionary("ar", {});
    const arabic = refreshStarter(doc);
    expect(arabic.settings.dir).toBe("rtl");
    expect(spots(arabic).slice(0, 3)).toEqual([
      { art: "lemon", h: 0.5, x: -104, turn: -14, flip: true },
      { art: "cherries", h: 0.5, x: 108, turn: 12, flip: true },
      // A word is never written backwards.
      { art: "burst", h: 0, x: 18, turn: -12, flip: false },
    ]);
    // Opened anew it is the same page, and one that was stored is left as it is.
    expect(spots(getExample("illustrator")!.build())).toEqual(spots(arabic));
    expect(spots(refreshStarter(clone(doc)))).toEqual(spots(doc));
    setDictionary("de", {});
    expect(spots(refreshStarter(arabic))).toEqual(spots(doc));
  });

  it("leaves a sticker where the visitor put it", () => {
    const doc = getExample("illustrator")!.build();
    const moved = { ...doc, stickers: doc.stickers.map((one, at) => (at ? one : { ...one, x: 90 })) };
    setDictionary("ar", {});
    expect(spots(refreshStarter(moved))[0]).toEqual({ art: "lemon", h: 0.5, x: 90, turn: 14, flip: false });
    setDictionary("de", {});
    expect(spots(refreshStarter(refreshStarter(moved)))[0].x).toBe(90);
  });
});

describe("reviewDoc", () => {
  const messages = (doc: PageDoc) => reviewDoc(doc).map((one) => `${one.level}: ${one.message}`).join("\n");
  const base = getExample("illustrator")!.build();
  const change = (over: Partial<PageDoc>): PageDoc => ({ ...base, ...over });

  it("has one thing to say about the examples: their links are made up", () => {
    for (const { id, build } of EXAMPLES) {
      const serious = reviewDoc(build()).filter((one) => one.level !== "info");
      expect(serious.map((one) => one.message.replace(/^\d+/, "N")), id).toEqual(["N links still have made-up addresses from an example."]);
    }
  });

  it("knows a made-up address from a real one", () => {
    const [first] = base.blocks as Extract<Block, { type: "link" }>[];
    const isMadeUp = (url: string) => messages(change({ blocks: [{ ...first, url }] })).includes("1 link still has a made-up address");
    for (const url of ["https://example.com", "www.example.org/shop", "hello@example.com", "https://instagram.com/example", "youtube.com/@example", "https://linkedin.com/in/example", "https://example.bandcamp.com"]) expect(isMadeUp(url), url).toBe(true);
    for (const url of ["https://my-example.com", "https://en.wikipedia.org/wiki/Example", "https://dotmarigold.com/example/shop", "me@counterexample.com", "https://instagram.com/example.studio"]) expect(isMadeUp(url), url).toBe(false);
  });

  it("says when the contact card leaves something out", () => {
    const card = { ...createBlock("vcard"), firstName: "Ada" } as Extract<Block, { type: "vcard" }>;
    expect(messages(change({ blocks: [{ ...card, phone: "ask me", email: "ada(at)home" }] }))).toMatch(/phone number on the contact card is not valid[^]*email address on the contact card is not valid/);
    expect(messages(change({ blocks: [{ ...card, phone: "+49 30 123456", email: "ada@home.org" }] }))).not.toMatch(/contact card/);
  });

  it("finds broken, missing and doubled links", () => {
    const [first, second, ...rest] = base.blocks as Extract<Block, { type: "link" }>[];
    const doc = change({ blocks: [{ ...first, url: "htp://example" }, { ...second, url: "" }, ...rest, { ...rest[0], id: "again", title: "Prints, again", url: "http://www.example.com/prints/?utm_source=x" }] });
    expect(messages(doc)).toMatch(/error: The Grumpy Lemon/);
    expect(messages(doc)).toMatch(/error: Sticker sheet no\. 4: Breakfast has no link/);
    expect(messages(doc)).toMatch(/Prints and postcards and Prints, again lead to the same address/);
    // Hidden blocks are not in the file, so their links do not matter.
    expect(messages(change({ blocks: [{ ...first, url: "nonsense", visible: false }, second] }))).not.toMatch(/error/);
  });

  it("sees a dark sticker behind dark text", () => {
    const behind = (colour: string): Sticker => ({ ...base.stickers[0], art: "blob", behind: true, size: 200, colour });
    expect(messages(change({ stickers: [behind("#3a0f2b")] }))).toMatch(/warning: A sticker behind a text/);
    expect(messages(change({ stickers: [behind("#ffd52e")] }))).not.toMatch(/sticker behind/);
  });
});
