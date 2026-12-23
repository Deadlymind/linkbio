// What is on the phone is what leaves as a file: the same places, sizes, colours and letters, in every outfit and on
// every screen. And a page of the classic design looks the way it did there.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { THEMES } from "../src/lib/bio/themes";
import { bytesOf, differences, downloaded, exported, inside, openBackup, openDesk, partsOf, published, storeOld } from "./bio";
import { settle, shoot, watch } from "./site";

const old = JSON.parse(readFileSync("src/lib/bio/fixtures/page-v1.json", "utf8"));
// What has a date shows up in the preview before its time, and in the file only then.
const blocks = old.blocks.filter((block: { visible: boolean; schedule?: { from: string } }) => block.visible && !block.schedule?.from);
const sticker = { art: null, assetId: null, h: 1, v: 0, x: 0, y: 0, size: 90, turn: 0, flip: false, behind: false, colour: "", second: "", text: "", bare: false };
/** Every kind of block, pictures, a name that is much too long, and stickers of all kinds. */
const full = {
  ...old,
  version: 2,
  id: "full",
  name: "Everything at once",
  profile: { ...old.profile, name: "Maximiliane Donaudampfschifffahrtsgesellschaft & Söhne", handle: "@maxi.does.really.not.stop.writing", bio: "Mugs, bowls & vases <3\nFrom a two-person studio.", verified: true },
  blocks: [...blocks, { id: "wave", type: "divider", visible: true, style: "wave" }],
  stickers: [
    { ...sticker, id: "s1", art: "cat", on: "profile", x: 20, y: 30, turn: 12 },
    { ...sticker, id: "s2", art: "burst", on: blocks[0].id, h: 0, v: 1, x: -30, y: 10, size: 110, turn: -8, text: "Neu, neu!" },
    { ...sticker, id: "s3", assetId: "sh-2", on: blocks[2].id, h: 0.5, v: 0.5, x: 60, y: 20, flip: true },
    { ...sticker, id: "s4", art: "blob", on: blocks[3].id, h: 0, v: 0.5, x: 40, size: 200, behind: true, colour: "#cdef45" },
  ],
};
const words = ["مرحبا بكم في المتجر", "بطاقات الهدايا", "كيف تعتنون بالقطع", "راسلونا"];
let word = 0;
const arabic = {
  ...full,
  id: "arabic",
  name: "Right to left",
  settings: { ...old.settings, lang: "ar", dir: "rtl" },
  profile: { ...full.profile, name: "مخبز الزيتون الصغير في شارع البحر الطويل", handle: "@olive.bakery", bio: "خبز طازج كل صباح، وقهوة لمن يستيقظ مبكرا." },
  blocks: full.blocks.map((block: Record<string, unknown>) => ("title" in block || "label" in block ? { ...block, ["title" in block ? "title" : "label"]: words[word++ % words.length] } : block)),
};

const wear = async (page: Page, outfit: string) => {
  const tab = page.getByRole("tab", { name: "Style" });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await page.locator("#panel-right .wardrobe").getByRole("button", { name: outfit, exact: true }).click();
};
/** Holds the page on the phone against a file, on three screens. */
async function compare(page: Page, visitor: Page): Promise<string[]> {
  const found: string[] = [];
  for (const width of [320, 390, 1280]) {
    await visitor.setViewportSize({ width, height: 800 });
    // Behind another window a browser may leave a page as it was drawn last.
    await page.bringToFront();
    await page.locator(".middle .phone").evaluate((phone: HTMLElement, wide) => phone.style.setProperty("--w", String(wide)), width);
    await expect.poll(() => inside(page).locator("body").evaluate((body) => body.ownerDocument.defaultView?.innerWidth)).toBe(width);
    await page.waitForTimeout(150);
    found.push(...differences(await partsOf(inside(page).locator("body")), await partsOf(visitor.locator("body"))).map((one) => `${width}: ${one}`));
  }
  return found;
}

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("the file looks like the page on the phone, in all outfits and on three screens", async ({ page }) => {
  test.setTimeout(240_000);
  await openDesk(page);
  const found: string[] = [];
  const outfits = THEMES.map(({ name }) => name);
  for (const [doc, looks] of [[full, outfits], [arabic, outfits.slice(0, 4)]] as const) {
    await openBackup(page, doc);
    for (const outfit of looks) {
      await wear(page, outfit);
      const { visitor, asked } = await published(page, await exported(page));
      found.push(...[...asked, ...(await compare(page, visitor))].map((one) => `${doc.name}, ${outfit}, ${one}`));
      if (outfit === looks[3]) await shoot(visitor, `linkbio-same-${doc.id}`, true);
      await visitor.close();
    }
  }
  expect(found).toEqual([]);
});

test("the examples leave as they are on the phone", async ({ page }) => {
  test.setTimeout(150_000);
  const found: string[] = [];
  for (const example of ["illustrator", "creator", "shop", "musician", "freelancer", "restaurant"]) {
    await openDesk(page, `/builder/?example=${example}`);
    const { visitor } = await published(page, await exported(page));
    found.push(...(await compare(page, visitor)).map((one) => `${example}, ${one}`));
    await visitor.close();
  }
  expect(found).toEqual([]);
});

test("a page of the classic design looks the way it did there, on the phone and in its new file", async ({ page }) => {
  // What the classic design made of this page, with its fonts put in as it did when somebody downloaded it.
  const before = readFileSync("src/lib/bio/fixtures/page-v1.html", "utf8").replace(/\/fonts\/([\w-]+\.woff2)/g, (_, file) => `data:font/woff2;base64,${readFileSync(`out/fonts/${file}`).toString("base64")}`);
  await storeOld(page, old);
  await openDesk(page);
  const { visitor: then } = await published(page, before);
  const { visitor: now } = await published(page, await exported(page));
  const found: string[] = [];
  // The entrance has a wrapper of its own today, and the date is written for the reader's own clock.
  const parts = async (of: Page) => (await partsOf(of.locator("body"))).filter(({ name }) => !/^(div|time)\.(in)?( |$)/.test(name)).map((one) => ({ ...one, name: one.name.replace("profile.in", "profile").replace("blk.in", "blk") }));
  for (const width of [320, 390, 768, 1280]) {
    for (const one of [then, now]) await one.setViewportSize({ width, height: 800 });
    const [was, is] = [await parts(then), await parts(now)];
    expect(was.length).toBeGreaterThan(90);
    found.push(...differences(was, is).map((one) => `${width}: ${one}`));
  }
  expect(found).toEqual([]);
  await now.setViewportSize({ width: 390, height: 844 });
  await shoot(now, "linkbio-same-classic", true);
  // What has a date is in the preview all the time and in the file on its days. Everything else is the same.
  await openBackup(page, { ...old, name: "Without a date", blocks });
  const { visitor: undated } = await published(page, await exported(page));
  expect(await compare(page, undated)).toEqual([]);
  // It has a new look as soon as somebody gives it one.
  await wear(page, "Midnight");
  const { visitor: dressed } = await published(page, await exported(page));
  await dressed.setViewportSize({ width: 1280, height: 800 });
  expect(differences(await partsOf(undated.locator("body")), await partsOf(dressed.locator("body"))).length).toBeGreaterThan(5);
});

test("the folder opens from a disk, with its fonts and its pictures", async ({ page }, info) => {
  await openDesk(page);
  await openBackup(page, full);
  await wear(page, "Tangerine");
  const { visitor: single } = await published(page, await exported(page));
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const files = unzipSync(await bytesOf(await downloaded(page, () => page.getByRole("button", { name: "Download ZIP" }).click())));
  const folder = info.outputPath("page");
  for (const [name, bytes] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    writeFileSync(path.join(folder, name), bytes);
  }
  const visitor = await page.context().newPage();
  const problems = watch(visitor);
  await visitor.goto(pathToFileURL(path.join(folder, "index.html")).href);
  await settle(visitor);
  const size = { width: 390, height: 800 };
  await visitor.setViewportSize(size);
  await single.setViewportSize(size);
  expect(differences(await partsOf(single.locator("body")), await partsOf(visitor.locator("body")))).toEqual([]);
  expect(await visitor.evaluate(() => [...document.images].filter((one) => !one.naturalWidth).length)).toBe(0);
  const fonts = await visitor.evaluate(() => [...document.fonts].filter((one) => one.status !== "unloaded").map((one) => `${one.family} ${one.status}`));
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.filter((one) => !one.endsWith(" loaded"))).toEqual([]);
  expect(problems).toEqual([]);
});

test("whatever somebody types stays text, in the preview and in the file", async ({ page }) => {
  const bad = `"><script>window.hit=1</script><img src=x onerror="window.hit=1">'</style></title>\${1}{{2}}`;
  const texts = new Set(["name", "handle", "bio", "title", "subtitle", "text", "alt", "caption", "q", "a", "label", "message", "firstName", "lastName", "org", "role", "address", "note", "doneText", "description", "footer", "phone", "email"]);
  const spoil = (value: unknown, link: string, key = ""): unknown => {
    if (Array.isArray(value)) return value.map((one) => spoil(one, link));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name, one]) => [name, name === "assets" || name === "theme" ? one : spoil(one, link, name)]));
    if (typeof value !== "string") return value;
    return texts.has(key) ? bad : key === "url" || key === "website" || key === "value" ? link : value;
  };
  await openDesk(page);
  // As they stand on the page: the video keeps its address, or there would be no tile.
  for (const [at, link] of ["javascript:window.hit=1", 'https://example.com/"><script>window.hit=1</script>?a="b\'c#<img src=x onerror=window.hit=1>', "data:text/html,<script>window.hit=1</script>"].entries()) {
    const doc = spoil(full, link) as typeof full;
    doc.name = `Bad page ${at}`;
    doc.blocks = doc.blocks.map((block: { type: string }) => (block.type === "video" ? { ...block, url: "https://vimeo.com/76979871" } : block));
    await openBackup(page, doc);
    const { visitor, asked } = await published(page, await exported(page));
    const problems = watch(visitor);
    for (const [where, body] of [["preview", inside(page).locator("body")], ["file", visitor.locator("body")]] as const) {
      // It is there to be read, letter by letter.
      await expect(body.locator("h1"), where).toContainText('"><script>window.hit=1</script>');
      const made = await body.evaluate((one) => {
        const all = [...one.ownerDocument.querySelectorAll("*")];
        return {
          scripts: one.ownerDocument.scripts.length,
          handlers: all.filter((part) => [...part.attributes].some(({ name }) => name.startsWith("on"))).length,
          strange: all.filter((part) => part.matches('img[src="x"], a[href^="javascript" i], a[href^="data:text/html" i], [src^="javascript" i]')).length,
        };
      });
      // The one script of the file is its own: the countdown and the video.
      expect(made, where).toEqual({ scripts: where === "file" ? 1 : 0, handlers: 0, strange: 0 });
    }
    for (const one of await visitor.locator("summary").all()) await one.click();
    expect(await visitor.evaluate(() => (window as { hit?: number }).hit)).toBeUndefined();
    expect(await page.evaluate(() => (window as { hit?: number }).hit)).toBeUndefined();
    const card = decodeURIComponent((await visitor.locator("a[download]").getAttribute("href")) ?? "").replace(/^data:[^,]*,/, "");
    expect(card.match(/^(BEGIN|END|FN|N|ORG|TITLE):/gm)).toEqual(["BEGIN:", "N:", "FN:", "ORG:", "TITLE:", "END:"]);
    expect(asked).toEqual([]);
    expect(problems).toEqual([]);
    await visitor.close();
  }
});

test("a countdown names the day of whoever reads it", async ({ page, browser }) => {
  await openDesk(page);
  // New Year in Berlin.
  await openBackup(page, { ...full, blocks: [{ id: "eve", type: "countdown", visible: true, title: "New year", target: "2031-12-31T23:00:00.000Z", doneText: "" }], stickers: [] });
  const html = await exported(page);
  const read = async (options: Parameters<Browser["newContext"]>[0]) => {
    const context = await browser.newContext(options);
    const visitor = await context.newPage();
    await visitor.route("https://page.example/", (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: html }));
    await visitor.goto("https://page.example/");
    const date = await visitor.locator(".cd__date").innerText();
    await context.close();
    return date.replace(/\s/g, " ");
  };
  expect(await read({ timezoneId: "Europe/Berlin" })).toBe("January 1, 2032 at 12:00 AM");
  expect(await read({ timezoneId: "America/New_York" })).toBe("December 31, 2031 at 6:00 PM");
  // Without a script nobody can know. Then it says whose clock it is.
  expect(await read({ timezoneId: "Europe/Berlin", javaScriptEnabled: false })).toBe("December 31, 2031 at 11:00 PM UTC");
});
