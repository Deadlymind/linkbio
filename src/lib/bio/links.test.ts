import { describe, expect, it } from "vitest";
import { createDoc } from "./defaults";
import { iconFor, isHeading, linkBlocks, linkKey, pageLinks, readLinks, suggestUrl, textFrom, titleFor } from "./links";
import { safeUrl } from "./url";

const read = (text: string) => readLinks(text).entries.map((one) => (isHeading(one) ? `# ${one.heading}` : `${one.title} = ${one.url}`));

describe("readLinks", () => {
  it("reads one address per line and finds names for them", () =>
    expect(read("https://example.com/my-new-zine\nwww.example.com\ninstagram.com/dotmarigold\nhello@example.com\n\nexample.org/a%20pear.html?x=1")).toEqual([
      "My new zine = https://example.com/my-new-zine",
      "example.com = www.example.com",
      "Instagram = instagram.com/dotmarigold",
      "Email = hello@example.com",
      "A pear = example.org/a%20pear.html?x=1",
    ]));

  it("reads names before, behind and above the address", () =>
    expect(read("My shop: https://example.com/shop\nhttps://example.com/blog - Notes on pears\n3) “Prints” | example.com/prints\nThe Grumpy Lemon\nhttps://example.com/zine\n• 🍋 Lemons → https://example.com/lemons.")).toEqual([
      "My shop = https://example.com/shop",
      "Notes on pears = https://example.com/blog",
      "Prints = example.com/prints",
      "The Grumpy Lemon = https://example.com/zine",
      "🍋 Lemons = https://example.com/lemons",
    ]));

  it("does not take the comma or the semicolon before an address for a part of the name", () =>
    expect(read("Write to the kitchen, jam@example.com\nPodcast, episode 12; https://example.com/podcast/12\nShop – www.example.com/shop")).toEqual([
      "Write to the kitchen = jam@example.com",
      "Podcast, episode 12 = https://example.com/podcast/12",
      "Shop = www.example.com/shop",
    ]));

  it("keeps a line above several named links as a heading", () =>
    expect(read("Listen:\n- Spotify https://open.spotify.com/artist/1\n- Bandcamp https://example.bandcamp.com\nWatch\nLive in Ghent https://vimeo.com/76979871")).toEqual(["# Listen", "Spotify = https://open.spotify.com/artist/1", "Bandcamp = https://example.bandcamp.com", "# Watch", "Live in Ghent = https://vimeo.com/76979871"]));

  it("reads Markdown, a piece of a web page and the bookmarks of a browser", () => {
    expect(read("## Links\n* [My **shop**](https://example.com/shop) and [blog](<https://example.com/blog> \"x\")")).toEqual(["# Links", "My shop = https://example.com/shop", "blog = https://example.com/blog"]);
    expect(read(`<ul><li><a class="x" href="https://example.com/?a=1&amp;b=2"><img src=x>Prints &amp; <b>postcards</b></a><li><a href='#top'>Up</a></ul>`)).toEqual(["Prints & postcards = https://example.com/?a=1&b=2"]);
    expect(read(`<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><DT><A HREF="https://example.com/" ADD_DATE="1">Home</A></DL>`)).toEqual(["Home = https://example.com/"]);
  });

  it("reads tables with and without a head, with quotes and with other separators", () => {
    expect(read('Title,URL,Clicks\n"Prints, postcards",https://example.com/prints,12\n"The ""Grumpy"" Lemon",https://example.com/zine,7')).toEqual(["Prints, postcards = https://example.com/prints", 'The "Grumpy" Lemon = https://example.com/zine']);
    expect(read("https://example.com/a;Shop\nhttps://example.com/b;Blog")).toEqual(["Shop = https://example.com/a", "Blog = https://example.com/b"]);
    expect(readLinks("Nom\tAdresse\tDescription\nBoutique\thttps://example.com/b\tTout est fait main").entries[0]).toMatchObject({ title: "Boutique", url: "https://example.com/b", note: "Tout est fait main" });
    expect(read("My shop, https://example.com/shop")).toEqual(["My shop = https://example.com/shop"]);
  });

  it("does not take a comma in an address for a table", () => {
    expect(read("https://example.com/map/52.1,4.3")).toEqual(["example.com = https://example.com/map/52.1,4.3"]);
    expect(read("https://example.com/a, https://example.com/b https://example.com/c")).toHaveLength(3);
  });

  it("repairs slips, and says what it cannot use and why", () => {
    const { entries, skipped } = readLinks("My shop htps://example.com/shop\njavascript:alert(1)\nCall me maybe\nftp://example.com/x");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ title: "My shop", url: "https://example.com/shop" });
    expect(skipped.map((one) => one.line)).toEqual(["javascript:alert(1)", "ftp://example.com/x"]);
    expect(skipped[0].reason).toContain("javascript:");
  });

  it("marks what is there twice, in the list or on the page", () => {
    const doc = createDoc();
    const list = readLinks("Again https://www.example.com/project/?utm_source=x\nA https://example.com/a\nB http://example.com/a#", doc).entries;
    expect(list.map((one) => !isHeading(one) && one.double)).toEqual(["page", "", "list"]);
  });

  it("reads files in the letters that spreadsheets write", () => {
    const line = "Käse;https://example.com/k";
    const plain = Uint8Array.from(line, (letter) => letter.charCodeAt(0));
    const wide = Uint8Array.from([0xff, 0xfe, ...[...line].flatMap((letter) => [letter.charCodeAt(0), 0])]);
    for (const bytes of [new TextEncoder().encode(line), new TextEncoder().encode(`\ufeff${line}`), plain, wide]) expect(read(textFrom(bytes))).toEqual(["Käse = https://example.com/k"]);
    expect(textFrom(Uint8Array.of(0xaf, 0xf3, 0xb3, 0x77), "pl")).toBe("Żółw");
    expect(textFrom(Uint8Array.of(0xd1, 0xfb, 0xf0), "uk")).toBe("Сыр");
  });

  it("survives anything", () => {
    for (const text of ["", " \n\n", ",,,", '"""', "<a href=>x</a>", "[x](y)", "\u0000", "a".repeat(50000), "%%%://", "https://example.com/%E0%A4%A"]) expect(() => readLinks(text)).not.toThrow();
  });

  it("never makes a block with an address that runs code", () => {
    const evil = ["javascript:alert(1)", "[x](javascript:alert(1))", '<a href="java&#10;script:alert(1)">x</a>', "x,data:text/html;base64,AAAA", "vbscript:x"];
    for (const text of evil) for (const block of linkBlocks(readLinks(text).entries, { row: true, icons: true })) if (block.type === "link") expect(safeUrl(block.url), text).toMatch(/^(https?|mailto|tel):/);
  });
});

describe("linkBlocks", () => {
  const { entries } = readLinks("News\nMy Instagram https://instagram.com/x\nNewsletter https://example.com/n\nHow I press cider https://youtube.com/watch?v=aqz-KE-bpKQ\nBandcamp https://x.bandcamp.com");

  it("gathers profiles in one row of icons and leaves the rest as buttons", () => {
    const blocks = linkBlocks(entries, { row: true, icons: true });
    expect(blocks.map((b) => b.type)).toEqual(["header", "link", "link", "social"]);
    expect(blocks[1]).toMatchObject({ title: "Newsletter", icon: "mail-open", leading: "icon" });
    expect(blocks[3]).toMatchObject({ items: [{ platform: "instagram" }, { platform: "bandcamp" }] });
  });

  it("makes plain buttons of all of them otherwise", () => {
    const blocks = linkBlocks(entries, { row: false, icons: false });
    expect(blocks.map((b) => b.type)).toEqual(["header", "link", "link", "link", "link"]);
    expect(blocks[1]).toMatchObject({ leading: "none" });
  });

  it("guesses icons from the words first", () => {
    expect(iconFor("Buy tickets", "https://example.com/shop")).toBe("shopping-bag");
    expect(iconFor("Anything", "https://example.com/podcast")).toBe("podcast");
    expect(iconFor("Anything", "https://example.com")).toBe("link");
  });
});

describe("addresses", () => {
  it("knows when two of them are the same", () => {
    expect(linkKey("http://www.Example.com/a/?b=2&a=1&utm_source=x&fbclid=1")).toBe(linkKey("example.com/a?a=1&b=2"));
    expect(linkKey("mailto:Me@Example.com?subject=Hi")).toBe(linkKey("me@example.com"));
    expect(linkKey("https://example.com/a")).not.toBe(linkKey("https://example.com/b"));
    expect(linkKey("https://example.com/watch?v=1")).not.toBe(linkKey("https://example.com/watch?v=2"));
    expect(linkKey("nonsense")).toBe("");
  });

  it.each([
    ["htp://example.com", "http://example.com"],
    ["https//example.com/a", "https://example.com/a"],
    ["https:/ /example.com", "https://example.com"],
    ["hhttps://example.com", "https://example.com"],
    ["https://https://example.com", "https://example.com"],
    ["https:\\\\example.com", null],
    ["www.example,com/a", "www.example.com/a"],
    ["example,com", "example.com"],
    ["example.com,", "example.com"],
    ["Hello there, friend.", null],
    ["javascript:alert(1)", null],
    ["example.com", null],
    ["", null],
  ])("suggests for %j", (input, better) => expect(suggestUrl(input)).toBe(better));

  it("names an address that came without a name", () => {
    expect(titleFor("https://example.com/")).toBe("example.com");
    expect(titleFor("https://example.com/p/9f8a7b6c5d4e")).toBe("example.com");
    expect(titleFor("https://ko-fi.com/dot")).toBe("Tip jar");
    expect(titleFor("javascript:alert(1)")).toBe("");
  });

  it("lists every address of a page with its trouble", () => {
    const doc = createDoc();
    const list = pageLinks(doc);
    expect(list).toHaveLength(5);
    expect(list.slice(2).every((one) => one.problem)).toBe(true);
    expect(pageLinks({ ...doc, blocks: [doc.blocks[0], { ...doc.blocks[0], id: "x" }] })[1].twin).toBe("My website");
  });
});
