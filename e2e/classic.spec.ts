// Pages that people make in one design of the app and look for in the other. Runs with both behind the real web server.
import { expect, type Page, test } from "@playwright/test";
import { buttons, differences, inside, kept, partsAsBefore } from "./bio";
import { listen, open, press, stored } from "./both/steps";
import { png } from "./samples";

/** What the classic design keeps: its pages, the list of them, and which one was open. */
const classicStore = async (page: Page) => Object.fromEntries(Object.entries(await stored(page)).filter(([name]) => /^(database linkbio |local linkbio:)/.test(name)));
type Doc = { name: string; updatedAt: number; profile: { name: string; avatarId: string }; assets: Record<string, { dataUrl: string }>; stickers?: unknown[] };
const pagesIn = async (page: Page, database: string): Promise<Doc[]> => JSON.parse((await stored(page))[`database ${database} docs`] ?? "[]");
const face = ({ profile, assets }: Doc) => assets[profile.avatarId]?.dataUrl;

// The classic builder
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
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

test("a page with a picture from the classic builder opens in the new one, and stays there as it was", async ({ page }) => {
  test.setTimeout(120_000);
  const faults = listen(page);
  await open(page, "/builder/", "classic");
  await field(page, "Page name").fill("Harbour bakery");
  await field(page, "Display name").fill("Harbour Bakery");
  await field(page, "Short bio").fill("Bread at seven, and what is left at noon for half.");
  const [files] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Add picture" }).click()]);
  await files.setFiles(png(640, 480));
  await page.getByRole("button", { name: "Use picture" }).click();
  await expect(page.getByRole("button", { name: "Replace picture" })).toBeVisible();
  await savedThere(page, "Bread at seven");
  const before = await classicStore(page);
  const [bakery] = await pagesIn(page, "linkbio");
  expect(face(bakery)).toMatch(/^data:image\//);
  const there = await partsAsBefore(page.frameLocator('iframe[title="Page preview"]').locator("body"));

  // The new builder opens the page that was open there: the same words, the same picture, the same look.
  await press(page, "classic");
  await ready(page);
  await expect(field(page, "Page name")).toHaveValue("Harbour bakery");
  await expect(inside(page).locator("h1")).toHaveText("Harbour Bakery");
  await expect.poll(() => inside(page).locator(".av img").evaluate((picture: HTMLImageElement) => picture.naturalWidth)).toBeGreaterThan(100);
  await page.locator(".middle .phone").evaluate((phone: HTMLElement) => phone.style.setProperty("--h", "780"));
  await expect.poll(async () => differences(there, await partsAsBefore(inside(page).locator("body")))).toEqual([]);
  expect(await shelf(page)).toEqual(["Harbour bakery"]);

  // Changed here, with something the classic design does not know. Over there nothing moves, letter by letter.
  await field(page, "Page name").fill("Harbour bakery in summer");
  await page.getByRole("tab", { name: "Stickers" }).click();
  await page.getByRole("button", { name: "Cherries", exact: true }).first().click();
  await kept(page);
  const [summer] = await pagesIn(page, "linkbio-new");
  expect(summer).toMatchObject({ name: "Harbour bakery in summer", stickers: [{ art: "cherries" }] });
  expect(face(summer)).toBe(face(bakery));
  expect(await classicStore(page)).toEqual(before);
  await press(page, "new");
  await expect(field(page, "Page name")).toHaveValue("Harbour bakery");
  await expect(field(page, "Short bio")).toHaveValue("Bread at seven, and what is left at noon for half.");
  await expect(page.getByRole("button", { name: "Replace picture" })).toBeVisible();
  await expect.poll(() => page.frameLocator('iframe[title="Page preview"]').locator(".av img").evaluate((picture: HTMLImageElement) => picture.naturalWidth)).toBeGreaterThan(100);
  // It stores what it opens after a moment, and that is the same page.
  await page.waitForTimeout(900);
  expect(await classicStore(page)).toEqual(before);

  // Later a change there, and a page more. Both arrive, neither takes the place of what was made here, and nothing comes twice.
  await field(page, "Short bio").fill("Bread at six.");
  await savedThere(page, "Bread at six.");
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await listThere(page).getByRole("button", { name: /^Blank page/ }).click();
  await expect(listThere(page)).toBeHidden();
  await field(page, "Page name").fill("Winter market");
  await savedThere(page, "Winter market");
  const later = await classicStore(page);
  await press(page, "classic");
  await ready(page);
  await expect(field(page, "Page name")).toHaveValue("Harbour bakery in summer");
  await expect(page.getByText("2 pages came over from the classic design.")).toBeVisible();
  const all = ["Harbour bakery (classic design)", "Harbour bakery in summer", "Winter market"];
  expect((await shelf(page)).sort()).toEqual(all);
  await page.reload();
  await ready(page);
  await page.waitForTimeout(500);
  expect((await shelf(page)).sort()).toEqual(all);
  const copies = await pagesIn(page, "linkbio-new");
  expect(copies.map(face).filter(Boolean)).toEqual([face(bakery), face(bakery)]);
  expect(await classicStore(page)).toEqual(later);
  expect(faults).toEqual([]);
});

test("words typed right before the button is pressed are there in both designs", async ({ page }) => {
  const faults = listen(page);
  await open(page, "/builder/", "classic");
  // Time for the untouched page to be stored: only what comes after it is at stake.
  await expect.poll(async () => (await pagesIn(page, "linkbio")).length).toBe(1);
  await page.waitForTimeout(700);
  await field(page, "Display name").pressSequentially(", last words");
  const words = await field(page, "Display name").inputValue();
  expect(words).toContain(", last words");
  await press(page, "classic");
  await ready(page);
  await expect(inside(page).locator("h1")).toHaveText(words);

  // The same the other way round. The classic design keeps its own version, and this one is back when somebody returns.
  await field(page, "Page name").fill("Typed at the last moment");
  await press(page, "new");
  await expect(field(page, "Display name")).toHaveValue(words);
  await press(page, "classic");
  await ready(page);
  await expect(field(page, "Page name")).toHaveValue("Typed at the last moment");
  await expect(inside(page).locator("h1")).toHaveText(words);
  expect(await shelf(page)).toEqual(["Typed at the last moment"]);
  expect(faults).toEqual([]);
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
