import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { covered, overflow, settle, shoot } from "./site";

/** Every word 40 percent longer, as it may well be in another language. Places for values stay as they are. */
const longer = (text: string) => text.split(/(\{[^}]*\})/).map((part, at) => (at % 2 ? part : part.replace(/\p{L}{2,}/gu, (word) => word + word.slice(-Math.ceil(word.length * 0.4)).toLowerCase()))).join("");
const keys: string[] = [...Object.keys(JSON.parse(readFileSync("public/locales/fr.json", "utf8"))), ...JSON.parse(readFileSync("e2e/long.json", "utf8"))];
const words = JSON.stringify(Object.fromEntries(keys.map((key) => [key, longer(key)])));
const SIZES = { "320": { width: 320, height: 640 }, "390": { width: 390, height: 844 }, "820": { width: 820, height: 1180 }, "1280": { width: 1280, height: 720 } };
test.use({ serviceWorkers: "block" });

/** Texts that are cut off, and parts whose inside is wider than they are. */
const cut = (page: Page) =>
  page.evaluate(() => {
    const list = new Set<string>();
    for (const one of (document.querySelector("dialog[open]") ?? document.body).querySelectorAll<HTMLElement>("*")) {
      if (one.closest("svg, iframe, .fan-in, [data-user-content]") || !one.checkVisibility() || one.scrollWidth <= one.clientWidth + 1 || !one.clientWidth) continue;
      const { overflowX, display, position } = getComputedStyle(one);
      if (display === "inline" || position === "fixed" || overflowX === "auto" || overflowX === "scroll" || one.matches("input, select, textarea, .unseen, .visually-hidden")) continue;
      list.add(`${one.tagName.toLowerCase()}.${String(one.className).split(" ")[0]} “${(one.innerText ?? "").replace(/\s+/g, " ").slice(0, 40)}” ${one.scrollWidth} in ${one.clientWidth}`);
      if (list.size > 14) break;
    }
    return [...list];
  });

async function long(page: Page, language: string, address: string): Promise<void> {
  await page.route("**/locales/*.json*", (route) => route.fulfill({ contentType: "application/json", body: words }));
  await page.addInitScript((code) => localStorage.setItem("loadout.language", code), language);
  await page.goto(address);
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await settle(page, 700);
}

for (const language of ["de", "ar"]) {
  for (const [name, size] of Object.entries(SIZES)) {
    test(`long words, ${language} ${name}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(size);
      const found: string[] = [];
      const look = async (what: string, whole = false) => {
        await page.waitForTimeout(350);
        await shoot(page, `long-${language}-${name}-${what}`, whole);
        const front = await page.locator("dialog[open]").count();
        found.push(...(await overflow(page)).map((one) => `${what}: wide ${one}`), ...(front ? [] : await covered(page)).map((one) => `${what}: covered ${one}`), ...(await cut(page)).map((one) => `${what}: cut ${one}`));
      };
      await long(page, language, "/");
      await look("home", true);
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
      if (name === "320" || name === "390") await page.keyboard.press("Escape");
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
      for (const [address, what] of [["/faq/", "faq"], ["/privacy/", "privacy"]] as const) {
        await page.goto(address);
        await settle(page, 500);
        await look(what);
      }
      expect.soft(found).toEqual([]);
    });
  }
}
