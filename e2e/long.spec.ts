// Other languages need more room than English. Here every word is 40 percent longer, and each text still has to fit.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { covered, overflow, settle } from "./site";

/** Places for values stay as they are. */
const longer = (text: string) => text.split(/(\{[^}]*\})/).map((part, at) => (at % 2 ? part : part.replace(/\p{L}{2,}/gu, (word) => word + word.slice(-Math.ceil(word.length * 0.4)).toLowerCase()))).join("");
/** Every text that has a translation, in its longer form. */
const words = JSON.stringify(Object.fromEntries(Object.keys(JSON.parse(readFileSync("public/locales/fr.json", "utf8")) as object).map((key) => [key, longer(key)])));
const PLACES = [
  { language: "de", width: 320, height: 640 },
  { language: "ar", width: 390, height: 844 },
  { language: "de", width: 820, height: 1180 },
  { language: "ar", width: 1280, height: 720 },
];
test.use({ serviceWorkers: "block" });

/** Texts that are cut off or stick out of their place. What a visitor wrote may be shortened, and pictures may hang over an edge. */
const cut = (page: Page) =>
  page.evaluate(() => {
    const list = new Set<string>();
    for (const one of (document.querySelector("dialog[open]") ?? document.body).querySelectorAll<HTMLElement>("*")) {
      if (![...one.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())) continue;
      if (one.closest("svg, iframe, .fan-in, [data-user-content], [translate=no], .unseen") || one.matches("select, textarea, option") || !one.checkVisibility() || one.clientWidth < 2) continue;
      const { overflowY } = getComputedStyle(one);
      const wide = one.scrollWidth > one.clientWidth + 1;
      const high = overflowY === "hidden" && one.scrollHeight > one.clientHeight + 3;
      if (wide || high) list.add(`${one.tagName.toLowerCase()}.${one.className} “${one.innerText.replace(/\s+/g, " ").slice(0, 40)}” ${one.scrollWidth}×${one.scrollHeight} in ${one.clientWidth}×${one.clientHeight}`);
    }
    return [...list];
  });

for (const { language, ...size } of PLACES) {
  test(`long words, ${language} at ${size.width}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await page.route("**/locales/*.json*", (route) => route.fulfill({ contentType: "application/json", body: words }));
    await page.addInitScript((code) => localStorage.setItem("loadout.language", code), language);
    const found: string[] = [];
    // The sheet of a phone lies over the page, and so over the stickers on it.
    const look = async (what: string) => {
      await page.waitForTimeout(350);
      const front = await page.locator("dialog[open]").count();
      found.push(...(await overflow(page)).map((one) => `${what}: wide ${one}`), ...(front ? [] : await covered(page)).filter((one) => !one.includes("over button.held")).map((one) => `${what}: covered ${one}`), ...(await cut(page)).map((one) => `${what}: cut ${one}`));
    };
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await settle(page, 700);
    await look("home");
    await page.goto("/builder/");
    await expect(page.locator(".desk[data-ready]")).toBeVisible();
    await settle(page, 700);
    const tabs = page.locator(".desk [role=tab]");
    for (const [at, what] of ["blocks", "page", "style", "stickers"].entries()) {
      if ((await tabs.nth(at).getAttribute("aria-selected")) !== "true") await tabs.nth(at).click();
      if (what === "blocks") await look("list");
      if (what === "blocks") await page.locator("#panel-left .row-main").nth(1).click();
      await look(what);
      if (what === "stickers") {
        await page.locator("#panel-right .piece, #panel-right .sheet button").first().click();
        await look("picked");
      }
    }
    if (size.width < 720) await page.keyboard.press("Escape");
    await page.locator(".bar-export").click();
    for (const [at, what] of ["export", "qr", "card"].entries()) {
      await page.locator("dialog [role=tab]").nth(at).click();
      await page.waitForTimeout(400);
      await look(what);
    }
    await page.keyboard.press("Escape");
    await page.locator(".bar-pages").click();
    await page.waitForTimeout(500);
    await look("pages");
    await page.keyboard.press("Escape");
    if ((await tabs.first().getAttribute("aria-selected")) !== "true") await tabs.first().click();
    if (await page.locator("#panel-left .back").isVisible()) await page.locator("#panel-left .back").click();
    await page.locator(".blocks-add .btn").nth(1).click();
    await page.locator("dialog textarea").fill("Käse https://example.com/k\nhttps://example.com/k\nno address here\nhttps://instagram.com/x");
    await look("links");
    for (const what of ["faq", "privacy"]) {
      await page.goto(`/${what}/`);
      await settle(page, 500);
      await look(what);
    }
    expect(found).toEqual([]);
  });
}
