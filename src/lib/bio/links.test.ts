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

  it("leaves a bracket that belongs to the address where it is", () => {
    expect(read("https://en.wikipedia.org/wiki/Foo_(bar)")).toEqual(["Foo (bar) = https://en.wikipedia.org/wiki/Foo_(bar)"]);
    expect(read("Foo (https://en.wikipedia.org/wiki/Foo_(bar)).")).toEqual(["Foo = https://en.wikipedia.org/wiki/Foo_(bar)"]);
    expect(read("[Foo](https://en.wikipedia.org/wiki/Foo_(bar)) and [x](https://example.com/a)")).toEqual(["Foo = https://en.wikipedia.org/wiki/Foo_(bar)", "x = https://example.com/a"]);
    expect(read("My shop (see https://example.com/shop).")).toEqual(["My shop (see = https://example.com/shop"]);
  });

  it("reads bookmarks with their folders and letters, and not what is commented out", () => {
    const file = `<!DOCTYPE NETSCAPE-Bookmark-file-1><TITLE>Bookmarks</TITLE><H1>Bookmarks</H1><DL><p><DT><H3 ADD_DATE="1">Bar</H3><DL><p><DT><H3>Recipes &amp; caf&eacute;s</H3><DL><p><DT><A HREF="https://example.com/a">Cr&egrave;me br&ucirc;l&eacute;e &ndash; &ldquo;the best&rdquo;</A><!-- <DT><A HREF="https://example.com/old">Old</A> --></DL><DT><H3>Empty</H3><DL></DL></DL>`;
    expect(read(file)).toEqual(["# Recipes & cafés", "Crème brûlée – “the best” = https://example.com/a"]);
    expect(read('<h2><a href="https://example.com/b">Blog</a></h2>')).toEqual(["Blog = https://example.com/b"]);
  });

  it("reads phone numbers and names on a network", () => {
    expect(read("Phone: +49 (0)30 123456\nMy studio 0049 170 1234567\nTel. 030 123456")).toEqual(["Phone = +49 (0)30 123456", "My studio = 0049 170 1234567", "Tel. = 030 123456"]);
    expect(read("Instagram: @dot.draws\nTikTok @dot\nMastodon: @dot@example.social")).toEqual(["Instagram = https://instagram.com/dot.draws", "TikTok = https://tiktok.com/@dot", "Mastodon = https://example.social/@dot"]);
    expect(read("0170 1234567\nCall (555) 123-4567\nMobile: 555-123-4567")).toEqual(["Phone = 0170 1234567", "Call = (555) 123-4567", "Mobile = 555-123-4567"]);
    expect(read("Call us https://example.com/call +49 30 123456")).toEqual(["Call us +49 30 123456 = https://example.com/call"]);
    // Opening hours, book numbers, years and dates are no numbers to call.
    for (const line of ["Mon-Fri 09.00 - 17.00", "ISBN 0-306-40615-2", "Fax: 030 123456", "Since 01.02.2020"]) expect(readLinks(line).entries, line).toEqual([]);
    expect(read("2019 - 2024\nShop https://example.com/shop")).toEqual(["# 2019 - 2024", "Shop = https://example.com/shop"]);
  });

  it("takes the marks of a text editor off a name, and leaves pictures out", () => {
    expect(read("- **Blog**: https://example.com/blog\n__Shop__ https://example.com/shop\n![logo](https://example.com/logo.png) [Home](https://example.com)")).toEqual(["Blog = https://example.com/blog", "Shop = https://example.com/shop", "Home = https://example.com"]);
  });

  it("finds the note in a table in other languages", () => {
    for (const head of ["Name;Link;Notiz", "Titel;Adresse;Beschreibung", "Nome;Endereço;Descrição", "Название;Адрес;Описание"]) expect(readLinks(`${head}\nShop;https://example.com/s;Von Hand gemacht`).entries[0], head).toMatchObject({ title: "Shop", note: "Von Hand gemacht" });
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

  it("says what a phone number lacks, and what of it is not dialled", () => {
    const doc = createDoc();
    const said = (kind: "phone" | "whatsapp", value: string) => {
      const [{ problem, hint }] = pageLinks({ ...doc, blocks: [{ id: "a", visible: true, type: "contact", kind, value, label: "Call", message: "" }] });
      return { problem, hint };
    };
    expect(said("phone", "+49 30 123456")).toEqual({ problem: "", hint: "" });
    expect(said("whatsapp", "0170 1234567").problem).toMatch(/country code/);
    expect(said("whatsapp", "49 170 1234567").hint).toMatch(/\+491701234567/);
    expect(said("phone", "030 123456").hint).toMatch(/country code/);
    expect(said("phone", "+1 555 123 4567 ext. 12").hint).toMatch(/extension/);
    expect(said("phone", "+49 30 123456, +49 170 1234567").hint).toMatch(/first/);
    expect(said("phone", "112").hint).toBe("");
  });

  it("lists every address of a page with its trouble", () => {
    const doc = createDoc();
    const list = pageLinks(doc);
    expect(list).toHaveLength(5);
    expect(list.slice(2).every((one) => one.problem)).toBe(true);
    expect(pageLinks({ ...doc, blocks: [doc.blocks[0], { ...doc.blocks[0], id: "x" }] })[1].twin).toBe("My website");
  });
});
