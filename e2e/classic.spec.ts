// Pages that people make in one design of the app and look for in the other. Runs with both behind the real web server.
import { expect, type Page, test } from "@playwright/test";
import { buttons, differences, inside, kept, partsAsBefore } from "./bio";
import { button, listen, open, press, shows, stored } from "./both/steps";
import { png } from "./samples";

/** What the classic design keeps: its pages, the list of them, and which one was open. */
const classicStore = async (page: Page) => Object.fromEntries(Object.entries(await stored(page)).filter(([name]) => /^(database linkbio |local linkbio:)/.test(name)));
type Doc = { name: string; updatedAt: number; profile: { name: string; avatarId: string }; assets: Record<string, { dataUrl: string }>; stickers?: unknown[] };
const pagesIn = async (page: Page, database: string): Promise<Doc[]> => JSON.parse((await stored(page))[`database ${database} docs`] ?? "[]");
const face = ({ profile, assets }: Doc) => assets[profile.avatarId]?.dataUrl;

// The classic builder
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const phoneThere = (page: Page) => page.frameLocator('iframe[title="Page preview"]');
const savedThere = async (page: Page, words: string) => {
  await expect.poll(async () => JSON.stringify(await pagesIn(page, "linkbio"))).toContain(words);
  await expect(page.getByRole("status").filter({ hasText: "Saved in this browser" })).toBeVisible();
};
const listThere = (page: Page) => page.getByRole("dialog", { name: "Your pages" });

// The new one
const ready = (page: Page) => expect(page.locator(".desk[data-ready]")).toBeVisible();
const shelf = async (page: Page) => {
  await page.getByRole("button", { name: "Your pages" }).click();
  const window = page.getByRole("dialog", { name: "Your pages" });
  await expect(window.locator(".shelf-tools").first()).toBeVisible();
  const names = await window.locator(".shelf").first().locator("strong").allInnerTexts();
  await page.keyboard.press("Escape");
  await expect(window).toBeHidden();
  return names;
};
/** The button in the classic builder once somebody has worked there: the new design comes in a tab of its own. */
const goOver = async (page: Page): Promise<Page> => {
  const opened = page.context().waitForEvent("page");
  await button(page, "classic").filter({ visible: true }).first().click();
  const beside = await opened;
  await shows(beside, "new");
  await ready(beside);
  await shows(page, "classic");
  return beside;
};
/** Everything that goes wrong in any tab of a test. */
const everywhere = (page: Page): string[][] => {
  const lists = [listen(page)];
  page.context().on("page", (one) => lists.push(listen(one)));
  return lists;
};

test("a page with a picture from the classic builder opens in the new one, and stays there as it was", async ({ page }) => {
  test.setTimeout(150_000);
  const faults = everywhere(page);
  await open(page, "/builder/?example=shop", "classic");
  await field(page, "Page name").fill("Harbour bakery");
  await field(page, "Display name").fill("Harbour Bakery");
  await field(page, "Short bio").fill("Bread at seven, and what is left at noon for half.");
  const [files] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Replace picture" }).click()]);
  await files.setFiles(png(640, 480));
  await page.getByRole("button", { name: "Use picture" }).click();
  await expect(page.getByRole("button", { name: "Use picture" })).toBeHidden();
  await savedThere(page, "Bread at seven");
  await expect.poll(async () => face((await pagesIn(page, "linkbio"))[0])).toMatch(/^data:image\/(png|jpeg|webp)/);
  await page.waitForTimeout(700);
  const before = await classicStore(page);
  const [bakery] = await pagesIn(page, "linkbio");
  await phoneThere(page).locator("body").evaluate((body) => body.ownerDocument.defaultView?.scrollTo(0, 0));
  const there = await partsAsBefore(phoneThere(page).locator("body"));
  expect(there.length).toBeGreaterThan(60);

  // The new builder opens the page that was open there: the same words, the same picture, the same look.
  const tab = await goOver(page);
  await expect(field(tab, "Page name")).toHaveValue("Harbour bakery");
  await expect(inside(tab).locator("h1")).toHaveText("Harbour Bakery");
  await expect.poll(() => inside(tab).locator(".av img").evaluate((picture: HTMLImageElement) => picture.naturalWidth)).toBeGreaterThan(100);
  await tab.locator(".middle .phone").evaluate((phone: HTMLElement) => phone.style.setProperty("--h", "780"));
  await expect.poll(async () => differences(there, await partsAsBefore(inside(tab).locator("body")))).toEqual([]);
  expect(await shelf(tab)).toEqual(["Harbour bakery"]);
  await page.close();

  // Changed here, with something the classic design does not know. Over there nothing moves, letter by letter.
  await field(tab, "Page name").fill("Harbour bakery in summer");
  await tab.getByRole("tab", { name: "Stickers" }).click();
  await tab.getByRole("button", { name: "Cat", exact: true }).first().click();
  await kept(tab);
  const [summer] = await pagesIn(tab, "linkbio-new");
  expect(summer).toMatchObject({ name: "Harbour bakery in summer", stickers: [{ art: "cat" }] });
  expect(face(summer)).toBe(face(bakery));
  expect(await classicStore(tab)).toEqual(before);
  await press(tab, "new");
  await expect(field(tab, "Page name")).toHaveValue("Harbour bakery");
  await expect(field(tab, "Short bio")).toHaveValue("Bread at seven, and what is left at noon for half.");
  await expect.poll(async () => differences(there, await partsAsBefore(phoneThere(tab).locator("body")))).toEqual([]);
  // It stores what it opens after a moment, and that is the same page.
  await tab.waitForTimeout(900);
  expect(await classicStore(tab)).toEqual(before);

  // Later a change there, and a page more. Both arrive, neither takes the place of what was made here, and nothing comes twice.
  await field(tab, "Short bio").fill("Bread at six.");
  await savedThere(tab, "Bread at six.");
  await tab.getByRole("button", { name: "Pages", exact: true }).click();
  await listThere(tab).getByRole("button", { name: /^Blank page/ }).click();
  await expect(listThere(tab)).toBeHidden();
  await field(tab, "Page name").fill("Winter market");
  await savedThere(tab, "Winter market");
  const later = await classicStore(tab);
  const again = await goOver(tab);
  await tab.close();
  await expect(field(again, "Page name")).toHaveValue("Harbour bakery in summer");
  await expect(again.getByText("2 pages came over from the classic design.")).toBeVisible();
  const all = ["Harbour bakery (classic design)", "Harbour bakery in summer", "Winter market"];
  expect((await shelf(again)).sort()).toEqual(all);
  await again.reload();
  await ready(again);
  await again.waitForTimeout(500);
  expect((await shelf(again)).sort()).toEqual(all);
  const copies = await pagesIn(again, "linkbio-new");
  expect(copies.map(face).filter(Boolean)).toEqual([face(bakery), face(bakery)]);
  expect(await classicStore(again)).toEqual(later);
  expect(faults.flat()).toEqual([]);
});

test("words typed right before the button is pressed are there in both designs", async ({ page }) => {
  const faults = everywhere(page);
  await open(page, "/builder/", "classic");
  // Time for the untouched page to be stored: only what comes after it is at stake.
  await expect.poll(async () => (await pagesIn(page, "linkbio")).length).toBe(1);
  await page.waitForTimeout(700);
  await field(page, "Display name").pressSequentially("Last words, ");
  const words = await field(page, "Display name").inputValue();
  expect(words).toContain("Last words, ");
  const tab = await goOver(page);
  // The builder there stores a change half a second later, or when its tab goes into the background: at the latest the next visit brings it.
  await expect(async () => {
    const name = inside(tab).locator("h1");
    if ((await name.textContent()) !== words) {
      await tab.reload();
      await ready(tab);
    }
    expect(await name.textContent()).toBe(words);
  }).toPass();
  await expect(field(page, "Display name")).toHaveValue(words);
  await page.close();

  // The same the other way round, in the same tab. The classic design keeps its own version, and this one is back when somebody returns.
  await field(tab, "Page name").fill("Typed at the last moment");
  await press(tab, "new");
  await expect(field(tab, "Display name")).toHaveValue(words);
  await expect(field(tab, "Page name")).not.toHaveValue("Typed at the last moment");
  await press(tab, "classic");
  await ready(tab);
  await expect(field(tab, "Page name")).toHaveValue("Typed at the last moment");
  await expect(inside(tab).locator("h1")).toHaveText(words);
  expect(await shelf(tab)).toEqual(["Typed at the last moment"]);
  expect(faults.flat()).toEqual([]);
});

test("the example that the classic builder keeps unasked does not come over", async ({ page }) => {
  await open(page, "/builder/", "classic");
  await expect.poll(async () => (await pagesIn(page, "linkbio")).length).toBe(1);
  await open(page, "/builder/", "new");
  await ready(page);
  await page.waitForTimeout(500);
  expect(await buttons(page)).toContain("The Grumpy Lemon, my new zine");
  expect(await pagesIn(page, "linkbio-new")).toEqual([]);
});
