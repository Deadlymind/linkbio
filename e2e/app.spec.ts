// The main journeys: dress up the phone on the home page, go on in the workspace, take the page along as a file,
// and find old pages again.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { buttons, bytesOf, carry, classicStore, downloaded, fresh, HOME, inside, kept, middle, now, openDesk, pngSize, published, redo, row, scanned, spot, storeOld, stuck, textOf, undo } from "./bio";
import { png, type Sample } from "./samples";
import { covered, overflow, settle, shoot, sizes, watch } from "./site";

const ZINE = "The Grumpy Lemon, my new zine";
const old = JSON.parse(readFileSync("src/lib/bio/fixtures/page-v1.json", "utf8"));

const unread = async (page: Page, part?: string): Promise<string[]> => {
  const builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).exclude("iframe");
  const { violations } = await (part ? builder.include(part) : builder).analyze();
  return violations
    .filter((found) => found.impact === "serious" || found.impact === "critical")
    .flatMap((found) => found.nodes.slice(0, 4).map((node) => `${found.id}: ${node.target.join(" ")} ${node.any[0]?.message ?? ""}`));
};

test.describe("the home page", () => {
  test("the name in the headline is the name on the phone", async ({ page }) => {
    const problems = watch(page);
    await page.goto("/");
    await settle(page);
    const name = page.getByRole("textbox", { name: "Name on the page" });
    await expect(name).toHaveValue("Dot Marigold");
    await name.fill("");
    await name.pressSequentially("Pip & Co <3");
    await expect(inside(page, HOME).locator("h1")).toHaveText("Pip & Co <3");
    await undo(page).click();
    await expect(name).toHaveValue("Dot Marigold");
    await expect(inside(page, HOME).locator("h1")).toHaveText("Dot Marigold");
    // Sixty letters without a gap are the most it takes, and they fit.
    await name.fill("W".repeat(80));
    await expect(name).toHaveValue("W".repeat(60));
    expect(await overflow(page)).toEqual([]);
    expect(problems).toEqual([]);
  });

  test("a sticker goes on, moves, grows, turns and comes off with the keyboard alone", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const before = await stuck(page, HOME);
    const at = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
    let steps = 0;
    while ((await at()) !== "Grumpy lemon" && steps++ < 40) await page.keyboard.press("Tab");
    expect(await at()).toBe("Grumpy lemon");
    await page.keyboard.press("Enter");
    // It lands in view, and the arrow keys are its own at once.
    await expect.poll(at).toMatch(/^Grumpy lemon, on /);
    const first = await fresh(page, before, HOME);
    // Not on top of another one, and all of it on the page.
    for (const one of before) expect(Math.hypot(one.x - first.x, one.y - first.y)).toBeGreaterThan(40);
    for (let press = 0; press < 5; press++) await page.keyboard.press("ArrowUp");
    await expect.poll(async () => Math.round(first.y - (await now(page, first.id, HOME)).y)).toBeGreaterThanOrEqual(14);
    await page.keyboard.press("+");
    await expect.poll(async () => (await now(page, first.id, HOME)).size).toBeGreaterThan(first.size);
    await page.keyboard.press("b");
    await expect.poll(async () => (await now(page, first.id, HOME)).behind).toBe(true);
    await shoot(page, "linkbio-sticker-keys");
    await page.keyboard.press("Delete");
    await expect.poll(async () => (await stuck(page, HOME)).length).toBe(before.length);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(async () => (await stuck(page, HOME)).length).toBe(before.length + 1);
    // One that is further down the page comes into view with the focus.
    await page.getByRole("button", { name: /^Star, on / }).focus();
    const phone = await page.locator(`iframe[title="${HOME}"]`).boundingBox();
    if (!phone) throw new Error("no phone");
    const { y } = await spot(page, '[data-st="ex-illustrators5"]', HOME);
    expect(y).toBeGreaterThan(phone.y);
    expect(y).toBeLessThan(phone.y + phone.height);
  });

  test("a sticker lands where the mouse lets go of it, and beside the phone it goes back", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const before = await stuck(page, HOME);
    const from = await middle(page, page.getByRole("button", { name: "Strawberry", exact: true }));
    const name = await spot(page, "h1", HOME);
    const to = { x: name.x + 40, y: name.y + 30 };
    await carry(page, from, to);
    const landed = await fresh(page, before, HOME);
    expect(Math.hypot(landed.x - to.x, landed.y - to.y)).toBeLessThan(4);
    await settle(page);
    await shoot(page, "linkbio-sticker-mouse");
    // Taken again, it moves along.
    await carry(page, landed, { x: landed.x - 70, y: landed.y + 60 });
    await expect.poll(async () => {
      const moved = await now(page, landed.id, HOME);
      return Math.hypot(moved.x - landed.x + 70, moved.y - landed.y - 60);
    }).toBeLessThan(5);
    await carry(page, from, { x: 8, y: 500 });
    await page.waitForTimeout(400);
    expect((await stuck(page, HOME)).length).toBe(before.length + 1);
  });

  test("Remix changes the look and keeps the words, and Undo brings the old look back", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const style = () => inside(page, HOME).locator("style").first().evaluate((one) => one.textContent);
    const words = async () => [await inside(page, HOME).locator(".profile").innerText(), ...(await buttons(page, HOME))];
    const said = await words();
    const before = await style();
    await page.getByRole("button", { name: "Remix", exact: true }).click();
    await expect.poll(style).not.toBe(before);
    expect(await words()).toEqual(said);
    await undo(page).click();
    await expect.poll(style).toBe(before);
  });

  test("what was made here is there in the workspace, and still here on the way back", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await page.getByRole("textbox", { name: "Name on the page" }).fill("Uma Teller");
    await page.getByRole("button", { name: "Cat", exact: true }).click();
    const count = (await stuck(page, HOME)).length;
    await page.getByRole("link", { name: "Keep building this" }).first().click();
    await expect(page).toHaveURL(/\/builder\/$/);
    await expect(page.locator(".desk[data-ready]")).toBeVisible();
    await expect(inside(page).locator("h1")).toHaveText("Uma Teller");
    expect((await stuck(page)).length).toBe(count);
    // Taken along once more it is the same page, with what was changed over there, and no copy.
    await row(page, "Prints and postcards").click();
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("Prints, postcards, a flag");
    await kept(page);
    await page.goBack();
    await expect(page.getByRole("textbox", { name: "Name on the page" })).toHaveValue("Uma Teller");
    await page.getByRole("link", { name: "Keep building this" }).first().dblclick();
    await expect(page.locator(".desk[data-ready]")).toBeVisible();
    await expect.poll(async () => await buttons(page)).toContain("Prints, postcards, a flag");
    await page.getByRole("button", { name: "Your pages" }).click();
    await expect(page.getByRole("dialog").locator(".shelf-tools")).toHaveCount(1);
    await page.goto("/");
    // Who comes back to a page that is finished can begin anew, and change their mind about it.
    const name = page.getByRole("textbox", { name: "Name on the page" });
    await expect(name).toHaveValue("Uma Teller");
    await page.getByRole("button", { name: "Start again" }).first().click();
    await expect(name).toHaveValue("Dot Marigold");
    await undo(page).click();
    await expect(name).toHaveValue("Uma Teller");
  });

  test("the file of the home page can be taken along", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const label = page.locator(".care-label");
    await expect(label).toContainText(/\d+ KB, in one piece/);
    const told = Number(/(\d+) KB, in one piece/.exec(await label.innerText())?.[1]);
    const file = await downloaded(page, () => page.getByRole("button", { name: "Download this page" }).click());
    const html = await textOf(file);
    // The label says what the file weighs, not what it might.
    expect(told).toBe(Math.round((await bytesOf(file)).length / 1000));
    const { visitor, asked } = await published(page, html);
    await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Dot Marigold");
    expect(asked).toEqual([]);
  });

  test("a pasted list becomes buttons", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await page.getByRole("textbox", { name: "Your list" }).fill("Our shop https://example.com/shop\njavascript:alert(1)\nnews.example.com\nhttps://example.com/shop");
    await page.getByRole("button", { name: "Put 2 links on the page" }).click();
    expect((await buttons(page, HOME)).slice(-2)).toEqual(["Our shop", "news.example.com"]);
    // The same list has nothing new now, and says so.
    await expect(page.getByText("All of these links are on the page already")).toBeVisible();
    await expect(page.getByRole("button", { name: "Nothing new to add" })).toBeDisabled();
    await expect(inside(page, HOME).locator('a[href^="javascript"]')).toHaveCount(0);
  });
});

test.describe("on a phone, with a finger", () => {
  test.use({ viewport: sizes.phone, hasTouch: true });

  test("a sticker is pressed, or carried up onto the page", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const before = await stuck(page, HOME);
    await page.getByRole("button", { name: "Grumpy lemon", exact: true }).tap();
    await fresh(page, before, HOME);
    await settle(page);
    await shoot(page, "linkbio-home-phone-sticker");
    // The knob for size and turn is not cut off by the edge of the phone.
    const [knob, screen] = [await page.locator(".is-picked .held-corner").boundingBox(), await page.locator(`iframe[title="${HOME}"]`).boundingBox()];
    if (!knob || !screen) throw new Error("no knob");
    expect(knob.x).toBeGreaterThanOrEqual(screen.x);
    expect(knob.x + knob.width).toBeLessThanOrEqual(screen.x + screen.width);
    // The bar of the picked sticker stands where the tabs were. Done brings them back, and so does a press on the page.
    const bar = page.getByRole("group", { name: "The picked sticker" });
    await bar.getByRole("button", { name: "Larger" }).tap();
    await bar.getByRole("button", { name: "Done" }).tap();
    await expect(bar).toBeHidden();
    for (const tray of ["Outfits", "Blocks"]) {
      await page.getByRole("button", { name: tray, exact: true }).tap();
      await shoot(page, `linkbio-home-phone-${tray.toLowerCase()}`);
    }
    await page.getByRole("button", { name: "Stickers", exact: true }).tap();
    const lemon = await stuck(page, HOME);
    const from = await middle(page, page.getByRole("button", { name: "Cherries", exact: true }));
    const to = { x: 200, y: 520 };
    const finger = await page.context().newCDPSession(page);
    await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let step = 1; step <= 10; step++) await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + ((to.x - from.x) * step) / 10, y: from.y + ((to.y - from.y) * step) / 10 }] });
    await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    const landed = await fresh(page, lemon, HOME);
    expect(Math.hypot(landed.x - to.x, landed.y - to.y)).toBeLessThan(6);
    await expect(bar).toBeVisible();
    // A press on the page beside it lets go of it.
    await page.touchscreen.tap(66, 560);
    await expect(bar).toBeHidden();
  });

  test("the workspace: edit in the sheet, see it on the page, export", async ({ page }) => {
    const problems = watch(page);
    await openDesk(page);
    await shoot(page, "linkbio-desk-phone");
    expect(await overflow(page)).toEqual([]);
    // A press on the page opens what was pressed.
    const lemon = await spot(page, ".btn__label");
    await page.touchscreen.tap(lemon.x, lemon.y);
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    await expect(title).toHaveValue(ZINE);
    await title.fill("A zine for the bus");
    await expect.poll(async () => (await buttons(page))[0]).toBe("A zine for the bus");
    // The block that is being edited can be seen above the sheet.
    const [edited, sheet] = [await spot(page, ".blk--sel"), await page.locator("#panel-left").boundingBox()];
    expect(edited.y).toBeLessThan(sheet?.y ?? 0);
    await shoot(page, "linkbio-desk-phone-edit");
    await page.getByRole("tab", { name: "Stickers" }).tap();
    await page.getByRole("button", { name: "Cat", exact: true }).tap();
    await expect(page.getByRole("region", { name: "The picked sticker" })).toBeVisible();
    // The sheet has all of its settings already.
    await expect(page.getByRole("group", { name: "The picked sticker" })).toBeHidden();
    await settle(page);
    await shoot(page, "linkbio-desk-phone-stickers");
    await page.getByRole("tab", { name: "Style" }).tap();
    await settle(page);
    await shoot(page, "linkbio-desk-phone-style");
    // The same tab once more puts the sheet away.
    await page.getByRole("tab", { name: "Style" }).tap();
    await expect(page.locator("#panel-right")).toBeHidden();
    await undo(page).tap();
    await page.getByRole("button", { name: "Export", exact: true }).tap();
    await settle(page, 600);
    await shoot(page, "linkbio-export-phone");
    expect(await overflow(page)).toEqual([]);
    const html = await textOf(await downloaded(page, () => page.getByRole("button", { name: "Download index.html" }).tap()));
    expect(html).toContain("A zine for the bus");
    expect(problems).toEqual([]);
  });
});

test.describe("on a phone, with a finger that scrolls", () => {
  test.use({ viewport: sizes.phone, hasTouch: true, isMobile: true });

  type Place = { x: number; y: number };
  /** The page goes up by so many pixels, as when somebody scrolls. */
  const swipe = async (page: Page, { x, y }: Place, up: number) => {
    const finger = await page.context().newCDPSession(page);
    await finger.send("Input.synthesizeScrollGesture", { x: Math.round(x), y: Math.round(y), yDistance: -up, gestureSourceType: "touch", speed: 900 });
  };
  const drag = async (page: Page, from: Place, to: Place) => {
    const finger = await page.context().newCDPSession(page);
    await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let step = 1; step <= 10; step++) await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + ((to.x - from.x) * step) / 10, y: from.y + ((to.y - from.y) * step) / 10 }] });
    await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  /** Where the stickers are kept on the page, which scrolling must not change. */
  const places = (page: Page, title: string) => inside(page, title).locator("[data-st]").evaluateAll((all) => all.map((one) => one.getAttribute("style")));
  /** A sticker with nothing else lying over it, in the middle of the screen if possible. */
  const handy = async (page: Page, title: string) => {
    const all = (await stuck(page, title)).filter(({ behind }) => !behind);
    const free = await page.evaluate((list) => list.map(({ x, y }) => y > 90 && y < innerHeight - 60 && Boolean(document.elementFromPoint(x, y)?.closest(".stage"))), all);
    const [first] = all.filter((_, at) => free[at]).sort((a, b) => Math.abs(a.y - 420) - Math.abs(b.y - 420));
    if (!first) throw new Error("no sticker in sight");
    return first;
  };
  const picked = (page: Page, id: string) => page.locator(`.held.is-picked[data-over="${id}"]`);

  for (const [where, address, title] of [["the home page", "/", HOME], ["the page in the workspace", "/builder/", "Your page"]] as const)
    test(`a finger that comes down on a sticker scrolls ${where}, a tap picks the sticker, and then it can be carried`, async ({ page }) => {
      if (address === "/") await page.goto(address);
      else await openDesk(page, address);
      await settle(page);
      const scrolled = () => (address === "/" ? page.evaluate(() => scrollY) : inside(page, title).locator("body").evaluate((body) => body.ownerDocument.defaultView?.scrollY ?? 0));
      const scroll = (to: number) => (address === "/" ? page.evaluate((y) => scrollTo(0, y), to) : inside(page, title).locator("body").evaluate((body, y) => body.ownerDocument.defaultView?.scrollTo(0, y), to));
      if (address === "/") await page.locator(".stage").evaluate((stage) => scrollTo(0, stage.getBoundingClientRect().top + scrollY - 90));
      await page.waitForTimeout(300);
      const before = await places(page, title);
      const [start, one] = [await scrolled(), await handy(page, title)];
      await swipe(page, one, 200);
      await expect.poll(scrolled).toBeGreaterThan(start + 100);
      expect(await places(page, title)).toEqual(before);
      await expect(page.locator(".held.is-picked")).toHaveCount(0);

      await scroll(start);
      await expect.poll(scrolled).toBe(start);
      await page.touchscreen.tap(one.x, one.y);
      await expect(picked(page, one.id)).toBeVisible();
      const from = await now(page, one.id, title);
      const to = { x: from.x < 195 ? from.x + 60 : from.x - 60, y: from.y - 50 };
      await drag(page, from, to);
      await expect
        .poll(async () => {
          const there = await now(page, one.id, title);
          return Math.hypot(there.x - to.x, there.y - to.y);
        })
        .toBeLessThan(8);
      expect(await scrolled()).toBe(start);
      if (address === "/") await page.getByRole("group", { name: "The picked sticker" }).getByRole("button", { name: "Done" }).tap();
      await undo(page).tap();
      await expect.poll(() => places(page, title)).toEqual(before);
    });

  test("a sticker that is only tapped lands where it covers no words", async ({ page }) => {
    const hidden: string[] = [];
    for (const [address, title] of [["/", HOME], ["/builder/?example=shop", "Your page"]] as const) {
      if (address === "/") await page.goto(address);
      else await openDesk(page, address);
      await settle(page);
      if (address !== "/") await page.getByRole("tab", { name: "Stickers" }).tap();
      for (const name of ["Cat", "Cherries", "Mug"]) {
        const before = await stuck(page, title);
        await page.getByRole("button", { name, exact: true }).first().tap();
        const { id } = await fresh(page, before, title);
        const words = await inside(page, title)
          .locator(`[data-st="${id}"]`)
          .evaluate((sticker) => {
            const box = sticker.getBoundingClientRect();
            const walk = sticker.ownerDocument.createTreeWalker(sticker.ownerDocument.body, NodeFilter.SHOW_TEXT);
            const range = sticker.ownerDocument.createRange();
            const under: string[] = [];
            while (walk.nextNode()) {
              if (!walk.currentNode.textContent?.trim() || walk.currentNode.parentElement?.closest("[data-st]")) continue;
              range.selectNodeContents(walk.currentNode);
              for (const line of range.getClientRects()) {
                const [wide, high] = [Math.min(box.right, line.right) - Math.max(box.left, line.left), Math.min(box.bottom, line.bottom) - Math.max(box.top, line.top)];
                // The corners of a sticker are empty.
                if (wide > 0 && high > 0 && (wide * high) / (box.width * box.height) > 0.06) under.push(`${walk.currentNode.textContent.trim().slice(0, 30)} ${Math.round((wide * high * 100) / (box.width * box.height))}%`);
              }
            }
            return under;
          });
        hidden.push(...words.map((one) => `${title}, ${name}: ${one}`));
      }
      await shoot(page, `linkbio-tapped-${address === "/" ? "home" : "desk"}`);
    }
    expect(hidden).toEqual([]);
  });
});

test.describe("the workspace", () => {
  test("opens dressed, takes an edit back and forth, and exports what is on the phone", async ({ page }) => {
    const problems = watch(page);
    await openDesk(page);
    expect((await buttons(page))[0]).toBe(ZINE);
    await row(page, ZINE).click();
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    await title.fill('Zine & <b>"glue"</b>');
    await expect.poll(async () => (await buttons(page))[0]).toBe('Zine & <b>"glue"</b>');
    await shoot(page, "linkbio-desk-block");
    await undo(page).click();
    await expect.poll(async () => (await buttons(page))[0]).toBe(ZINE);
    await expect(title).toHaveValue(ZINE);
    await redo(page).click();
    await expect.poll(async () => (await buttons(page))[0]).toBe('Zine & <b>"glue"</b>');

    // What is hidden is missing from the file as well.
    await page.getByRole("button", { name: "All blocks" }).click();
    await page.locator("#panel-left").getByRole("button", { name: "Hide Prints and postcards" }).click();
    await expect.poll(async () => (await buttons(page)).includes("Prints and postcards")).toBe(false);
    await page.keyboard.press("ControlOrMeta+s");
    const taking = page.getByRole("dialog", { name: "Take your page with you" });
    // Its addresses are still those of the example, and that is all there is to say about it.
    await expect(taking.locator(".export-do > .issues > li")).toHaveText([/^6 links still have made-up addresses from an example\./]);
    await expect(taking.locator(".care-label")).toContainText("KB");
    await settle(page, 400);
    await shoot(page, "linkbio-export");
    const download = await downloaded(page, () => taking.getByRole("button", { name: "Download index.html" }).click());
    expect(download.suggestedFilename()).toBe("index.html");
    const html = await textOf(download);
    expect(html).toContain("Zine &amp; &lt;b&gt;&quot;glue&quot;&lt;/b&gt;");
    expect(html).not.toContain("Prints and postcards");
    expect(html).toContain("Content-Security-Policy");
    expect(html.match(/<span class="st[ "]/g)).toHaveLength(5);

    const { visitor, asked } = await published(page, html);
    await expect(visitor.getByRole("link", { name: /Sticker sheet no\. 4/ })).toHaveAttribute("href", "https://example.com/stickers/breakfast");
    await expect(visitor.locator(".st svg")).toHaveCount(5);
    expect(asked).toEqual([]);
    // Stickers may hang over the side of a small screen. Nothing else does, and the page does not scroll sideways.
    for (const width of [320, 1440]) {
      await visitor.setViewportSize({ width, height: 800 });
      const out = await visitor.evaluate(() => [...document.querySelectorAll(".page *:not(.st, .st *)")].filter((one) => one.getBoundingClientRect().right > innerWidth + 1 || one.getBoundingClientRect().left < -1).map((one) => one.className));
      expect(out).toEqual([]);
      // Not even a finger can push it sideways: there is nothing beside it.
      expect(await visitor.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
    await visitor.close();
    expect(problems).toEqual([]);
  });

  test("a link that would run code never becomes one", async ({ page }) => {
    await openDesk(page);
    await row(page, ZINE).click();
    const link = page.getByRole("textbox", { name: "Link", exact: true });
    for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:x"]) {
      await link.fill(bad);
      await expect(link).toHaveAttribute("aria-invalid", "true");
      await expect(inside(page).locator(".blk").first().locator("a")).toHaveCount(0);
    }
    await page.keyboard.press("ControlOrMeta+s");
    const taking = page.getByRole("dialog");
    await expect(taking.locator('.issues [data-level="error"]')).toHaveCount(1);
    const html = await textOf(await downloaded(page, () => taking.getByRole("button", { name: "Download index.html" }).click()));
    expect(html).not.toMatch(/(href|src)="\s*(javascript|vbscript|data:text)/i);
    // The report leads to the block that is meant.
    await taking.locator('[data-level="error"]').getByRole("button", { name: "Show" }).click();
    await expect(link).toHaveValue("vbscript:x");
  });

  test("a word typed just before a reload is still there", async ({ page }) => {
    await openDesk(page, "/builder/?example=shop");
    await row(page, "Shop the autumn collection").click();
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    await title.press("End");
    await title.pressSequentially(" today");
    await page.reload();
    await expect(page.locator(".desk[data-ready]")).toBeVisible();
    await expect.poll(async () => (await buttons(page))[0]).toBe("Shop the autumn collection today");
    await kept(page);
    expect(new URL(page.url()).search).toBe("");
    // Under load a database can lose what it is told while the window closes.
    await page.evaluate(() =>
      addEventListener(
        "pagehide",
        () => {
          IDBDatabase.prototype.transaction = () => {
            throw new DOMException("closing", "InvalidStateError");
          };
        },
        { capture: true },
      ),
    );
    await row(page, "Shop the autumn collection").click();
    await title.press("End");
    await title.pressSequentially(", all of it");
    await page.reload();
    await expect(page.locator(".desk[data-ready]")).toBeVisible();
    await expect.poll(async () => (await buttons(page))[0]).toBe("Shop the autumn collection today, all of it");
    // The copy that helped is not needed any more.
    expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("linkbio-new:doc:")))).toEqual([]);
  });

  test("a page of the first version opens with everything on it", async ({ page }) => {
    await storeOld(page, old);
    const there = await classicStore(page);
    const problems = watch(page);
    await openDesk(page);
    await expect(inside(page).locator("h1")).toHaveText("Kiln & Clay");
    const names = await buttons(page);
    for (const block of old.blocks) if (block.type === "link" && block.visible) expect(names).toContain(block.title);
    await settle(page);
    await shoot(page, "linkbio-desk-old-page");
    const html = await textOf(await downloaded(page, async () => {
      await page.getByRole("button", { name: "Export", exact: true }).click();
      await page.getByRole("button", { name: "Download index.html" }).click();
    }));
    expect(html).toContain("Shop the autumn collection");
    expect(html).not.toContain("Secret stock list");
    // The classic design keeps its own.
    expect(await classicStore(page)).toBe(there);
    expect(problems).toEqual([]);
  });

  test("a page from the small storage moves to the others", async ({ page }) => {
    await page.goto("/robots.txt");
    await page.evaluate((page) => {
      localStorage.setItem(`linkbio-new:doc:${page.id}`, JSON.stringify(page));
      localStorage.setItem("linkbio-new:current", page.id);
    }, { ...old, version: 2 });
    await openDesk(page);
    await expect(inside(page).locator("h1")).toHaveText("Kiln & Clay");
    expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("linkbio-new:doc:")))).toEqual([]);
    await page.reload();
    await expect(inside(page).locator("h1")).toHaveText("Kiln & Clay");
  });

  test("a backup of the first version opens next to the other pages, and goes out again as one", async ({ page }) => {
    await openDesk(page);
    await page.getByRole("button", { name: "Your pages" }).click();
    const [files] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Open a backup" }).click()]);
    await files.setFiles({ name: "kiln.linkbio.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(old)) });
    await expect(inside(page).locator("h1")).toHaveText("Kiln & Clay");
    await page.keyboard.press("ControlOrMeta+o");
    const pages = page.getByRole("dialog", { name: "Your pages" });
    await expect(pages.locator('.shelf-page[aria-current="true"]')).toContainText(old.name);
    await settle(page, 700);
    await shoot(page, "linkbio-pages");
    const backup = JSON.parse(await textOf(await downloaded(page, () => pages.getByRole("button", { name: "Download a backup", exact: true }).click())));
    expect(backup.blocks).toHaveLength(old.blocks.length);
    // Deleted, and back again.
    await pages.getByRole("button", { name: `Delete ${old.name}` }).click();
    await expect(pages.getByRole("button", { name: `Delete ${old.name}` })).toHaveCount(0);
    await page.getByRole("button", { name: "Undo", exact: true }).last().click();
    await expect(pages.getByRole("button", { name: `Delete ${old.name}` })).toBeVisible();
    // A file that is none says so and changes nothing.
    const [again] = await Promise.all([page.waitForEvent("filechooser"), pages.getByRole("button", { name: "Open a backup" }).click()]);
    await again.setFiles({ name: "notes.json", mimeType: "application/json", buffer: Buffer.from("[1, 2") });
    await expect(page.getByText("This file is not valid JSON.")).toBeVisible();
  });

  test("two windows with the same page lose nothing", async ({ page, context }) => {
    await openDesk(page, "/builder/?example=musician");
    const name = page.getByRole("textbox", { name: "Page name" });
    await name.fill("Tour page");
    await kept(page);
    const second = await context.newPage();
    // This one hears nothing of the other: as if both were changed in the same moment.
    await second.addInitScript(() => Reflect.deleteProperty(window, "BroadcastChannel"));
    await openDesk(second);
    await expect(second.getByRole("textbox", { name: "Page name" })).toHaveValue("Tour page");
    await name.fill("Tour page, first window");
    await page.waitForTimeout(700);
    await kept(page);
    await second.getByRole("textbox", { name: "Page name" }).fill("Tour page, second window");
    await expect(second.getByText("Another window changed this page at the same time.")).toBeVisible();
    await second.keyboard.press("Escape");
    await second.getByRole("button", { name: "Your pages" }).click();
    const names = second.getByRole("dialog", { name: "Your pages" }).locator(".shelf").first().locator("strong");
    await expect(names).toHaveText(["Tour page, second window (this window)", "Tour page, first window"]);
  });

  test("the window that rests shows what the other one changed", async ({ page, context }) => {
    await openDesk(page, "/builder/?example=musician");
    await page.getByRole("textbox", { name: "Page name" }).fill("Tour page");
    await kept(page);
    const second = await context.newPage();
    await openDesk(second);
    await page.getByRole("textbox", { name: "Page name" }).fill("Tour page, new dates");
    await expect(second.getByRole("textbox", { name: "Page name" })).toHaveValue("Tour page, new dates");
  });

  test("links from a list, with a table and what is there twice", async ({ page }) => {
    await openDesk(page);
    const before = await buttons(page);
    await page.keyboard.press("l");
    const list = page.getByRole("dialog", { name: "Links from a list" });
    await list.getByRole("textbox", { name: "Your list" }).fill("Name,Address\nTea shop,https://example.com/tea\nTea shop again,https://example.com/tea\nInstagram,https://instagram.com/tea\nBad one,javascript:alert(1)");
    await expect(list.getByText("2 links for your page")).toBeVisible();
    await settle(page);
    await shoot(page, "linkbio-links");
    expect(await unread(page, "dialog")).toEqual([]);
    await list.getByRole("button", { name: "Put 2 links on the page" }).click();
    await expect.poll(async () => (await buttons(page)).slice(-1)).toEqual(["Tea shop"]);
    await page.getByRole("button", { name: "Undo", exact: true }).last().click();
    await expect.poll(() => buttons(page)).toEqual(before);
  });

  test("Remix leaves alone what is locked and keeps the earlier looks", async ({ page }) => {
    await openDesk(page);
    const root = (what: string) => inside(page).locator("body").evaluate((body, name) => getComputedStyle(body).getPropertyValue(name).trim(), what);
    const button = () => inside(page).locator(".btn__label").first().evaluate((one) => getComputedStyle(one).color);
    const colours = async () => [await root("--accent"), await root("--text"), await button()].join();
    const [colour, type] = [await colours(), await root("font-family")];
    await page.getByText("Colours", { exact: true }).first().click();
    const remix = page.getByRole("button", { name: "Remix", exact: true });
    const types = new Set([type]);
    for (let press = 0; press < 5; press++) {
      await remix.click();
      await page.waitForTimeout(120);
      expect(await colours()).toBe(colour);
      types.add(await root("font-family"));
    }
    expect(types.size).toBeGreaterThan(1);
    const strip = page.getByRole("list", { name: "Earlier looks" }).getByRole("button");
    await expect(strip).toHaveCount(6);
    await strip.last().click();
    await expect.poll(() => root("font-family")).toBe(type);
    await settle(page);
    await shoot(page, "linkbio-remix");
    await page.reload();
    await expect(strip).toHaveCount(6);
  });

  test("stickers: dressed in other colours, with a word, behind the texts, and one of your own", async ({ page }) => {
    await openDesk(page);
    const before = await stuck(page);
    const count = before.length;
    await page.getByRole("tab", { name: "Stickers" }).click();
    await page.locator("#panel-right").getByRole("button", { name: /^Burst/ }).click();
    const { id } = await fresh(page, before);
    const drawn = inside(page).locator(`[data-st="${id}"]`);
    const picked = page.getByRole("region", { name: "The picked sticker" });
    await picked.getByRole("textbox", { name: "Word on the sticker" }).fill("Sale");
    // Typed key by key, as people do it.
    const colour = picked.getByRole("textbox", { name: "Colour", exact: true });
    await colour.fill("");
    await colour.pressSequentially("#3355ff");
    const size = picked.getByRole("textbox", { name: "Size" }).or(picked.getByRole("spinbutton", { name: "Size" }));
    await size.fill("");
    await size.pressSequentially("140");
    await expect.poll(async () => (await now(page, id)).size).toBe(140);
    await expect(drawn).toContainText("Sale");
    expect(await drawn.innerHTML()).toContain("#3355ff");
    await picked.getByText("Behind the texts").click();
    await expect.poll(async () => (await now(page, id)).behind).toBe(true);
    await settle(page);
    await shoot(page, "linkbio-stickers");
    const [files] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Use a picture of your own" }).click()]);
    await files.setFiles(png(300, 200));
    await expect.poll(async () => (await stuck(page)).length).toBe(count + 2);
    await expect(inside(page).locator(".st img")).toHaveCount(1);
  });

  test("a block is carried to its place, and a dropped picture is asked what it is for", async ({ page }) => {
    await openDesk(page);
    await page.keyboard.press("a");
    const heading = await page.locator("#panel-left").getByRole("button", { name: /^Section header/ }).boundingBox();
    if (!heading) throw new Error("no block to carry");
    const third = await spot(page, ".blocks > :nth-child(3)");
    await carry(page, { x: heading.x + 60, y: heading.y + 20 }, { x: third.x, y: third.y - third.height / 2 + 4 });
    await expect(inside(page).locator(".blocks > :nth-child(3) .hd")).toBeAttached();
    await page.getByRole("textbox", { name: "Heading" }).fill("Fresh from the desk");
    await expect(inside(page).locator(".hd")).toHaveText("Fresh from the desk");

    const file = png(320, 240, undefined, "beach.png");
    await page.locator(".desk").evaluate(
      (desk, { data, name }) => {
        const moved = new DataTransfer();
        moved.items.add(new File([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))], name, { type: "image/png" }));
        moved.items.add(new File(["Shop https://example.com/shop"], "links.txt", { type: "text/plain" }));
        for (const type of ["dragenter", "dragover", "drop"]) desk.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: moved }));
      },
      { data: file.buffer.toString("base64"), name: file.name },
    );
    const ask = page.getByRole("dialog", { name: "Where should the picture go?" });
    await expect(ask).toBeVisible();
    await expect(page.getByText("1 file was left out.")).toBeVisible();
    await settle(page);
    await shoot(page, "linkbio-picture");
    await ask.getByRole("button", { name: "As the profile picture" }).click();
    const crop = page.getByRole("dialog", { name: "Crop your picture" });
    await expect(crop).toBeVisible();
    await settle(page);
    await shoot(page, "linkbio-crop");
    const before = await inside(page).locator(".av img").getAttribute("src");
    await crop.getByRole("button", { name: "Use picture" }).click();
    await expect.poll(() => inside(page).locator(".av img").getAttribute("src")).not.toBe(before);
  });

  test("the address becomes a QR code, a share card and the social preview in the ZIP", async ({ page }) => {
    await openDesk(page);
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const taking = page.getByRole("dialog");
    await taking.getByRole("tab", { name: "QR code" }).click();
    await expect(taking.getByRole("button", { name: "Download PNG" })).toBeDisabled();
    await taking.getByRole("textbox", { name: "Page address" }).fill("https://dot.example.com/links");
    await expect(taking.getByRole("img", { name: /QR code for/ })).toBeVisible();
    await settle(page);
    await shoot(page, "linkbio-qr");
    const take = async () => bytesOf(await downloaded(page, () => taking.getByRole("button", { name: "Download PNG" }).click()));
    const plain = await take();
    const code = pngSize(plain);
    expect(code.mark).toBe("89504e470d0a1a0a");
    expect(code.width).toBe(code.height);
    expect(code.width).toBeGreaterThan(900);
    expect(await scanned(page, plain)).toBe("https://dot.example.com/links");
    // Dressed up it can still be read.
    await taking.getByRole("button", { name: "Colour of the page" }).click();
    await taking.getByText("Round", { exact: true }).click();
    const dressed = await take();
    expect(dressed.equals(plain)).toBe(false);
    expect(await scanned(page, dressed)).toBe("https://dot.example.com/links");

    await taking.getByRole("tab", { name: "Share card" }).click();
    await expect(taking.getByRole("button", { name: "Download PNG" })).toBeEnabled();
    await settle(page);
    await shoot(page, "linkbio-card");
    const card = pngSize(await bytesOf(await downloaded(page, () => taking.getByRole("button", { name: "Download PNG" }).click())));
    expect([card.width, card.height]).toEqual([1200, 630]);
    await taking.getByRole("button", { name: "Use as social preview image" }).click();
    await taking.getByRole("tab", { name: "The page" }).click();
    const files = unzipSync(await bytesOf(await downloaded(page, () => taking.getByRole("button", { name: "Download ZIP" }).click())));
    const names = Object.keys(files);
    expect(names).toContain("index.html");
    const social = names.find((name) => name.startsWith("social."));
    expect(social).toBeTruthy();
    expect(names.some((name) => /^fonts\/.*\.woff2$/.test(name))).toBe(true);
    expect(Buffer.from(files["index.html"]).toString()).toContain(`<meta property="og:image" content="https://dot.example.com/links/${social}">`);
  });

  test("every kind of block is made, filled in and in the file", async ({ page }) => {
    test.setTimeout(120_000);
    const problems = watch(page);
    await openDesk(page, "/builder/?new=1");
    const add = async (kind: string) => {
      await page.getByRole("button", { name: "Add a block" }).click();
      await page.locator("#panel-left .piece", { has: page.getByText(kind, { exact: true }) }).click();
      await expect(page.locator("#panel-left").getByRole("heading", { level: 2 })).toHaveText(kind);
    };
    const back = () => page.getByRole("button", { name: "All blocks" }).click();
    const picture = (name: string, red: number, green: number, blue: number) => png(320, 240, () => [red, green, blue, 255], name);
    const choose = async (button: Locator, files: Sample[]) => {
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]);
      await chooser.setFiles(files);
    };
    const field = (name: string) => page.locator("#panel-left").getByLabel(name, { exact: true });

    await add("Section header");
    await field("Heading").fill("Where the van parks");
    await back();
    await add("Text");
    await field("Text").fill("Two lines\nof <b>plain</b> text");
    await field("Show as a card").check();
    await back();
    await add("Image");
    await choose(page.getByRole("button", { name: "Choose image" }), [picture("van.png", 220, 80, 60)]);
    await field("Description for screen readers").fill("The van, freshly washed");
    await field("Caption (optional)").fill("Her name is Gerda");
    await shoot(page, "linkbio-kind-image");
    await back();
    await add("Image grid");
    await choose(page.getByRole("button", { name: "Add images" }), [picture("a.png", 250, 210, 60), picture("b.png", 60, 160, 120), picture("c.png", 80, 90, 200)]);
    await field("Description of image 3").fill("Waffle, blue plate");
    await shoot(page, "linkbio-kind-grid");
    // The words are one step, the three pictures together are another.
    await undo(page).click();
    await expect(field("Description of image 3")).toHaveValue("");
    await undo(page).click();
    await expect(field("Description of image 1")).toHaveCount(0);
    await redo(page).click();
    await expect(field("Description of image 3")).toHaveValue("");
    await back();
    await add("Divider");
    await page.getByText("Wave", { exact: true }).click();
    await back();
    await add("Social icons");
    await field("Link for Instagram").fill("https://instagram.com/gerda.van");
    await page.getByRole("button", { name: "Add icon" }).click();
    await field("Link for Website").fill("https://bandcamp.com/gerda");
    await expect(field("Destination of icon 4")).toHaveValue("bandcamp");
    await shoot(page, "linkbio-kind-social");
    await back();
    await add("Video");
    await field("YouTube or Vimeo link").fill("https://youtu.be/aqz-KE-bpKQ?t=30");
    await expect(page.getByText("YouTube video recognised.")).toBeVisible();
    await shoot(page, "linkbio-kind-video");
    await back();
    await add("Contact button");
    await field("Email address").fill("gerda@example.com");
    await back();
    await add("Save contact");
    await expect(page.getByText("Add a name or a company.")).toBeVisible();
    await field("First name").fill("Gerda");
    await field("Phone").fill("+1 555 123 4567");
    await shoot(page, "linkbio-kind-card");
    await back();
    await add("Countdown");
    // Typed key by key: month, day and year, then the time.
    await field("Counts down to").focus();
    await page.keyboard.type("05012031");
    await page.keyboard.press("Tab");
    await page.keyboard.type("0600PM");
    await expect(field("Counts down to")).toHaveValue("2031-05-01T18:00");
    await expect(inside(page).locator(".cd__date").last()).toContainText("May 1, 2031");
    await shoot(page, "linkbio-kind-countdown");
    await back();
    await add("FAQ");
    await field("Question 1").fill("Do you take cards?");
    await field("Answer 1").fill("Cards, coins and compliments.");
    await shoot(page, "linkbio-kind-faq");
    await back();
    await add("Link button");
    await field("Title").fill("Book the van");
    await field("Link").fill("example.com/book");
    await expect(page.getByText("https:// will be added.")).toBeVisible();
    await shoot(page, "linkbio-kind-link");

    await page.getByRole("button", { name: "Export", exact: true }).click();
    const html = await textOf(await downloaded(page, () => page.getByRole("button", { name: "Download index.html" }).click()));
    const { visitor, asked } = await published(page, html);
    await expect(visitor.getByRole("heading", { name: "Where the van parks" })).toBeVisible();
    await expect(visitor.getByText("of <b>plain</b> text")).toBeVisible();
    await expect(visitor.getByRole("img", { name: "The van, freshly washed" })).toBeVisible();
    await expect(visitor.locator(".gr img")).toHaveCount(3);
    await expect(visitor.locator(".dv--wave")).toBeVisible();
    // Two of the four icons have no address yet and stay out.
    await expect(visitor.locator(".so a")).toHaveCount(2);
    await expect(visitor.getByRole("link", { name: "Bandcamp" })).toHaveAttribute("href", "https://bandcamp.com/gerda");
    await expect(visitor.locator(".vd__link")).toHaveAttribute("href", /youtube\.com\/watch\?v=aqz-KE-bpKQ/);
    await expect(visitor.getByRole("link", { name: "Email me" })).toHaveAttribute("href", "mailto:gerda@example.com");
    const card = await visitor.getByRole("link", { name: "Save my contact" }).getAttribute("href");
    expect(decodeURIComponent(card ?? "")).toContain("FN:Gerda");
    await expect(visitor.getByRole("timer")).toContainText(/\d/);
    await visitor.getByText("Do you take cards?").click();
    await expect(visitor.getByText("Cards, coins and compliments.")).toBeVisible();
    await expect(visitor.getByRole("link", { name: "Book the van" })).toHaveAttribute("href", "https://example.com/book");
    expect(asked).toEqual([]);
    await visitor.evaluate(() => scrollTo(0, 0));
    await settle(visitor, 900);
    await shoot(visitor, "linkbio-kinds-file", true);
    expect(problems).toEqual([]);
  });

  test("every example leaves as a page that anybody can read, in its own clothes and in others", async ({ page }) => {
    test.setTimeout(150_000);
    const found: string[] = [];
    for (const example of ["illustrator", "creator", "shop", "musician", "freelancer", "restaurant"]) {
      await openDesk(page, `/builder/?example=${example}`);
      for (const look of ["own", "remixed"]) {
        if (look === "remixed") await page.locator(".remix-go").click();
        await page.getByRole("button", { name: "Export", exact: true }).click();
        const { visitor, asked } = await published(page, await textOf(await downloaded(page, () => page.getByRole("button", { name: "Download index.html" }).click())));
        const list = asked.map((one) => `asks for ${one}`);
        // While the blocks come in they are pale. What counts is how they stay.
        await visitor.evaluate(async () => void (await Promise.all(document.getAnimations().filter((one) => one.effect?.getTiming().iterations === 1).map((one) => one.finished))));
        for (const width of [320, 1280]) {
          await visitor.setViewportSize({ width, height: 844 });
          list.push(...(await unread(visitor)), ...(await overflow(visitor)));
        }
        await visitor.setViewportSize({ width: 390, height: 844 });
        await shoot(visitor, `linkbio-file-${example}-${look}`);
        // Who goes from link to link with the keyboard sees where they are.
        await visitor.keyboard.press("Tab");
        if (!(await visitor.evaluate(() => document.activeElement?.matches("a:focus-visible") && getComputedStyle(document.activeElement).outlineStyle !== "none"))) list.push("the first link does not show that it has the keyboard");
        found.push(...list.map((one) => `${example}, ${look}: ${one}`));
        await visitor.close();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
      }
    }
    expect(found).toEqual([]);
  });

  test("a page that cannot be stored is not lost by opening another one", async ({ page }) => {
    await openDesk(page);
    await row(page, ZINE).click();
    // From here on the browser has no room left.
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = () => {
        throw new DOMException("full", "QuotaExceededError");
      };
    });
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("The last lemon");
    await expect(page.getByText("Not saved. Download a backup.")).toBeVisible();
    const pages = page.getByRole("dialog", { name: "Your pages" });
    await page.getByRole("button", { name: "Your pages" }).click();
    await pages.getByRole("button", { name: /^Blank page/ }).click();
    await expect(page.getByText(/could not be saved in this browser, so it stays open/)).toBeVisible();
    expect(await buttons(page)).toContain("The last lemon");
    await shoot(page, "linkbio-refused");
    // Somebody who does not need it can still go on.
    await page.getByRole("button", { name: "Open anyway" }).click();
    await expect.poll(async () => (await buttons(page)).includes("The last lemon")).toBe(false);
  });

  test("two hundred links at once", async ({ page }) => {
    await openDesk(page);
    const before = (await buttons(page)).length;
    await page.getByRole("button", { name: "Links from a list" }).click();
    const list = page.getByRole("dialog", { name: "Links from a list" });
    const stalls = (count: number) => Array.from({ length: count }, (_, at) => `Stall number ${at + 1}, https://example.com/stalls/${at + 1}`).join("\n");
    // More than a page holds is said, not cut off.
    await list.getByRole("textbox", { name: "Your list" }).fill(stalls(600));
    await expect(list.getByRole("button", { name: /^The page has room for \d+ more blocks$/ })).toBeDisabled();
    await list.getByRole("textbox", { name: "Your list" }).fill(stalls(200));
    await list.getByRole("button", { name: "Put 200 links on the page" }).click();
    await expect.poll(async () => (await buttons(page)).length).toBe(before + 200);
    // Typing in the last of them still keeps up.
    await row(page, "Stall number 200").click();
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    await title.press("End");
    const started = Date.now();
    await title.pressSequentially(", by the sea");
    await expect.poll(async () => (await buttons(page)).at(-1)).toBe("Stall number 200, by the sea");
    expect(Date.now() - started).toBeLessThan(6000);
    await settle(page);
    await shoot(page, "linkbio-many");
    await undo(page).click();
    await undo(page).click();
    await expect.poll(async () => (await buttons(page)).length).toBe(before);
  });

  test("Polish letters stay in the chosen font, in the file as well", async ({ page }) => {
    await openDesk(page);
    await row(page, "Dot Marigold").click();
    await page.getByRole("textbox", { name: "Display name" }).fill("Łucja Żółw");
    await expect(inside(page).locator("h1")).toHaveText("Łucja Żółw");
    await page.keyboard.press("ControlOrMeta+s");
    const taking = page.getByRole("dialog");
    const html = await textOf(await downloaded(page, () => taking.getByRole("button", { name: "Download index.html" }).click()));
    const { visitor, asked } = await published(page, html);
    const drawn = await visitor.evaluate(() => [...document.fonts].map((face) => `${face.family.replace(/"/g, "")} ${face.unicodeRange.startsWith("U+100") ? "ext" : "basic"} ${face.status}`).sort());
    expect(drawn).toContain("LB Shrikhand ext loaded");
    expect(drawn).toContain("LB Shrikhand basic loaded");
    // The texts have no such letters, so their font brings none along.
    expect(drawn.filter((one) => one.includes("ext"))).toHaveLength(1);
    expect(asked).toEqual([]);
    await settle(visitor, 900);
    await shoot(visitor, "linkbio-polish");
  });

  test("campaign tags are on the links of the file", async ({ page }) => {
    await openDesk(page);
    await page.getByRole("tab", { name: "Page", exact: true }).click();
    await settle(page);
    await shoot(page, "linkbio-page");
    await page.getByText("Tag the web links on this page").click();
    await page.getByRole("textbox", { name: "Source" }).fill("instagram");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const html = await textOf(await downloaded(page, () => page.getByRole("button", { name: "Download index.html" }).click()));
    expect(html).toMatch(/href="https:\/\/example\.com\/zines\/grumpy-lemon\?utm_source=instagram/);
    expect(html).toContain('href="mailto:hello@example.com"');
  });

  test("blocks change places with the keyboard, and a page with nothing on it still helps", async ({ page }) => {
    await openDesk(page);
    const [first, second] = await buttons(page);
    await page.locator("#panel-left .row-grip").first().focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(150);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(150);
    await page.keyboard.press("Space");
    await expect.poll(async () => (await buttons(page)).slice(0, 2)).toEqual([second, first]);
    const rows = page.locator("#panel-left .rows > .row");
    for (let left = await rows.count(); left > 0; left--) {
      await rows.first().locator(".row-main").click();
      await page.locator("#panel-left .editor-tools").getByRole("button", { name: /^Delete / }).click();
      await expect(rows).toHaveCount(left - 1);
    }
    await expect(page.getByText("No blocks yet.")).toBeVisible();
    await expect(inside(page).locator("h1")).toHaveText("Dot Marigold");
    await shoot(page, "linkbio-desk-empty");
  });

  test("every control can be pressed and read, in all three sizes and both themes", async ({ page }) => {
    test.setTimeout(150_000);
    await openDesk(page);
    const found: string[] = [];
    const note = (where: string, list: string[]) => found.push(...list.map((one) => `${where}: ${one}`));
    for (const [size, viewport] of Object.entries(sizes)) {
      await page.setViewportSize(viewport);
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await page.evaluate((dark) => document.documentElement.classList.toggle("dark", dark), theme === "dark");
        for (const tab of ["Blocks", "Page", "Style", "Stickers"]) {
          const one = page.getByRole("tab", { name: tab, exact: true });
          if ((await one.getAttribute("aria-selected")) !== "true") await one.click();
          if (tab === "Blocks") await row(page, "Sticker sheet no. 4").click();
          if (tab === "Style") for (const more of await page.locator("#panel-right .more:not([open]) > summary").all()) if (await more.isVisible()) await more.click();
          // Handles of stickers that are half out of sight would count as lying over the bar.
          await page.locator('iframe[title="Your page"]').evaluate((frame) => (frame as HTMLIFrameElement).contentWindow?.scrollTo(0, 0));
          await page.waitForTimeout(200);
          if (theme === "light") note(`${size} ${tab}`, (await covered(page)).filter((one) => !one.includes("over button.held")));
          note(`${size} ${theme} ${tab}`, await unread(page));
          note(`${size} ${tab}`, await overflow(page));
          await shoot(page, `linkbio-desk-${tab.toLowerCase()}.${size}.${theme}`);
          if (tab === "Blocks") await page.getByRole("button", { name: "All blocks" }).click();
        }
      }
    }
    expect(found).toEqual([]);
  });

  test("the windows can be read in both themes", async ({ page }) => {
    await openDesk(page);
    const found: string[] = [];
    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((dark) => document.documentElement.classList.toggle("dark", dark), theme === "dark");
      for (const [name, open] of [
        ["export", () => page.getByRole("button", { name: "Export", exact: true }).click()],
        ["qr", () => page.getByRole("tab", { name: "QR code" }).click()],
        ["card", () => page.getByRole("tab", { name: "Share card" }).click()],
      ] as const) {
        await open();
        await page.waitForTimeout(700);
        found.push(...(await unread(page, "dialog")).map((one) => `${name} ${theme}: ${one}`));
        if (theme === "dark") await shoot(page, `linkbio-${name}-dark`);
      }
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Your pages" }).click();
      await page.waitForTimeout(700);
      found.push(...(await unread(page, "dialog")).map((one) => `pages ${theme}: ${one}`));
      await page.keyboard.press("Escape");
    }
    expect(found).toEqual([]);
  });
});

test("narrow phones in German, Ukrainian and Arabic", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 640 });
  const found: string[] = [];
  for (const language of ["de", "uk", "ar"]) {
    await page.goto("/");
    await settle(page, 600);
    await page.evaluate((code) => localStorage.setItem("loadout.language", code), language);
    for (const address of ["/", "/builder/"]) {
      await page.goto(address);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await settle(page, 500);
      found.push(...(await overflow(page)).map((one) => `${address} ${language}: ${one}`));
      await shoot(page, `linkbio-320-${address === "/" ? "home" : "desk"}-${language}`);
    }
  }
  expect(found).toEqual([]);
});
