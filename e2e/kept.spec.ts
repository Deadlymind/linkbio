// What people have made stays theirs: pages of the classic design come over and stay there as they are, the last
// words survive a window that closes, and a browser in trouble says so instead of showing an empty shelf.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { buttons, classicStore, downloaded, inside, kept, openBackup, openDesk, row, storeOld, textOf } from "./bio";
import { png } from "./samples";
import { overflow, settle, shoot, watch } from "./site";

const old = JSON.parse(readFileSync("src/lib/bio/fixtures/page-v1.json", "utf8"));
const title = (page: Page) => page.getByRole("textbox", { name: "Page name" });
const shelf = (page: Page) => page.getByRole("dialog", { name: "Your pages" }).locator(".shelf").first().locator("strong");
const names = async (page: Page) => {
  await page.getByRole("button", { name: "Your pages" }).click();
  await expect(page.getByRole("dialog", { name: "Your pages" }).locator(".shelf-tools").first()).toBeVisible();
  const all = await shelf(page).allInnerTexts();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  return all;
};

test("a page of the classic design comes over, follows its changes, and never writes over yours", async ({ page }) => {
  const problems = watch(page);
  await storeOld(page, old);
  let there = await classicStore(page);
  await openDesk(page);
  // The page that is open over there is the one that opens here, with its pictures.
  await expect(title(page)).toHaveValue("Kiln & Clay");
  expect(await inside(page).locator(".gr img").evaluateAll((all) => all.map((one) => (one as HTMLImageElement).naturalWidth > 0))).toEqual([true, true, true, true]);
  expect(await names(page)).toEqual(["Kiln & Clay"]);
  expect(await classicStore(page)).toBe(there);

  // Changed over there, not here: the new version takes its place.
  await storeOld(page, { ...old, name: "Kiln & Clay, open again", updatedAt: old.updatedAt + 1000 });
  await openDesk(page);
  await expect(title(page)).toHaveValue("Kiln & Clay, open again");
  expect(await names(page)).toEqual(["Kiln & Clay, open again"]);

  // Changed on both sides: both are there, and the one that comes says where it is from.
  await title(page).fill("My own kiln");
  await kept(page);
  await storeOld(page, { ...old, name: "Kiln & Clay, closed", updatedAt: old.updatedAt + 2000 });
  there = await classicStore(page);
  await openDesk(page);
  await expect(title(page)).toHaveValue("My own kiln");
  await expect(page.getByText("“Kiln & Clay, closed (classic design)” came over from the classic design.")).toBeVisible();
  await settle(page);
  await shoot(page, "linkbio-came-over");
  await page.getByRole("button", { name: "Open it" }).click();
  await expect(title(page)).toHaveValue("Kiln & Clay, closed (classic design)");
  expect(await names(page)).toEqual(["My own kiln", "Kiln & Clay, closed (classic design)"]);

  // Nothing comes twice, and what is deleted here stays away.
  await openDesk(page);
  await expect(page.getByText(/came over from the classic design/)).toHaveCount(0);
  await page.getByRole("button", { name: "Your pages" }).click();
  await page.getByRole("button", { name: "Delete Kiln & Clay, closed (classic design)" }).click();
  await expect(shelf(page)).toHaveText(["My own kiln"]);
  await page.keyboard.press("Escape");
  await openDesk(page);
  expect(await names(page)).toEqual(["My own kiln"]);
  expect(await classicStore(page)).toBe(there);
  // The plain text from which the old pages were stored names no icon, so the browser asked for one by itself.
  expect(problems.filter((one) => !one.includes("/favicon.ico"))).toEqual([]);
});

test("pages that this design kept under the old names on its first evening are there too", async ({ page }) => {
  await storeOld(page, { ...old, version: 2, id: "evening", name: "First evening", stickers: [{ id: "s1", art: "cat", assetId: null, on: "profile", h: 1, v: 0, x: 0, y: 40, size: 90, turn: 0, flip: false, behind: false, colour: "", second: "", text: "", bare: false }] });
  // One whose window closed on that evening waits in the small storage.
  await page.evaluate((late) => localStorage.setItem(`linkbio:doc:${late.id}`, JSON.stringify(late)), { ...old, version: 2, id: "late", name: "Just before midnight", updatedAt: old.updatedAt + 5 });
  const there = await classicStore(page);
  await openDesk(page);
  await expect(title(page)).toHaveValue("First evening");
  await expect(inside(page).locator(".st svg")).toHaveCount(1);
  expect((await names(page)).sort()).toEqual(["First evening", "Just before midnight"]);
  expect(await classicStore(page)).toBe(there);
});

test("an example that somebody only looked at in the classic design does not come over", async ({ page }) => {
  await storeOld(page, { ...old, name: "Kiln & Clay (shop)", updatedAt: old.createdAt, blocks: old.blocks.filter((one: { id: string }) => one.id.startsWith("ex-")) });
  await openDesk(page);
  await expect(inside(page).locator("h1")).toHaveText("Dot Marigold");
  await expect(page.locator(".bar-kept[data-state=untouched]")).toBeAttached();
});

test("the last words survive a window that closes, however heavy the pictures are", async ({ page }) => {
  await openDesk(page);
  // Noise cannot be packed: more than two million letters in all.
  let seed = 1;
  const noise = () => (seed = (seed * 16807) % 2147483647) % 256;
  const heavy = (name: string) => ({ id: name, mime: "image/png", name, width: 520, height: 420, dataUrl: `data:image/png;base64,${png(520, 420, () => [noise(), noise(), noise(), 255]).buffer.toString("base64")}` });
  const assets = { ...old.assets, "sh-1": heavy("sh-1"), "sh-2": heavy("sh-2"), "sh-3": heavy("sh-3") };
  expect(JSON.stringify(assets).length).toBeGreaterThan(2_200_000);
  await openBackup(page, { ...old, name: "Three heavy pictures", assets });
  await kept(page);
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
  const field = page.getByRole("textbox", { name: "Title", exact: true });
  await field.press("End");
  await field.pressSequentially(" by the river");
  await page.reload();
  await expect(page.locator(".desk[data-ready]")).toBeVisible();
  await expect.poll(async () => (await buttons(page))[0]).toBe("Shop the autumn collection by the river");
  await expect(title(page)).toHaveValue("Three heavy pictures");
  await expect.poll(() => inside(page).locator(".gr img").evaluateAll((all) => all.slice(0, 3).map((one) => (one as HTMLImageElement).naturalWidth))).toEqual([520, 520, 520]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("linkbio-new:doc:")))).toEqual([]);
});

test("a database that does not open is no empty shelf: the builder says so, and tries again", async ({ page }) => {
  await openDesk(page, "/builder/?example=musician");
  await title(page).fill("Tour page");
  await kept(page);
  // From here on every try fails the way it does in a browser in trouble: the request itself says no.
  await page.goto("/robots.txt");
  await page.evaluate(
    () =>
      new Promise((done, failed) => {
        const newer = indexedDB.open("from-tomorrow", 2);
        newer.onsuccess = () => done(newer.result.close());
        newer.onerror = failed;
      }),
  );
  await page.addInitScript(() => {
    const { open } = IDBFactory.prototype;
    IDBFactory.prototype.open = function (name, version) {
      return /^linkbio/.test(name) && !("healed" in window) ? open.call(this, "from-tomorrow", 1) : open.call(this, name, version);
    };
  });
  await page.goto("/builder/");
  const trouble = page.getByText("This browser does not open its storage right now.").last();
  await expect(trouble).toBeVisible();
  await expect(page.getByText(/Your saved pages are still in there/)).toBeVisible();
  await settle(page);
  await shoot(page, "linkbio-no-storage");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(trouble).toBeVisible();
  await expect(title(page)).not.toHaveValue("Tour page");
  await page.evaluate(() => Object.assign(window, { healed: true }));
  await page.getByRole("button", { name: "Try again" }).last().click();
  await expect(title(page)).toHaveValue("Tour page");
  await title(page).fill("Tour page, all dates");
  await kept(page);
});

test("a page that the builder cannot draw can still be taken away as a file", async ({ page }) => {
  // Some page in some browser will always find a fault that nobody knew.
  await page.addInitScript(() => {
    const { split } = String.prototype;
    String.prototype.split = function (...given: unknown[]) {
      if (String(this) === "Poison") throw new Error("nobody knew this one");
      return Reflect.apply(split, this, given) as string[];
    };
  });
  await storeOld(page, { ...old, version: 2, id: "poison", name: "Poisoned page", profile: { ...old.profile, name: "Poison" } });
  await page.goto("/builder/");
  await expect(page.getByRole("heading", { name: "The builder got stuck" })).toBeVisible();
  await settle(page);
  expect(await overflow(page)).toEqual([]);
  await shoot(page, "linkbio-stuck");
  const file = await downloaded(page, () => page.getByRole("button", { name: "Download a backup" }).click());
  expect(file.suggestedFilename()).toBe("Poisoned page.linkbio.json");
  const backup = JSON.parse(await textOf(file));
  expect([backup.name, backup.profile.name, backup.blocks.length]).toEqual(["Poisoned page", "Poison", old.blocks.length]);
  await page.getByRole("link", { name: "Start a new page" }).click();
  await expect(page.locator(".desk[data-ready]")).toBeVisible();
  await expect(title(page)).toHaveValue("Untitled page");
});

test("the privacy page counts what both designs keep, and deletes all of it", async ({ page }) => {
  await storeOld(page, old);
  await openDesk(page, "/builder/?example=musician");
  await title(page).fill("Tour page");
  await kept(page);
  await page.goto("/privacy/");
  const list = page.locator(".saved-work li");
  await expect(list).toHaveText(["2 pages in the builder", "1 page in the classic design"]);
  await page.getByRole("button", { name: "Clear saved work" }).click();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByText("Nothing. No pages and no earlier looks.")).toBeVisible();
  const left = JSON.parse(await classicStore(page));
  expect([left.docs, left.meta]).toEqual([[], []]);
  await page.reload();
  await expect(page.getByText("Nothing. No pages and no earlier looks.")).toBeVisible();
  await openDesk(page);
  await expect(inside(page).locator("h1")).toHaveText("Dot Marigold");
});
