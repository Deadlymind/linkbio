// Hands and eyes for the tests of this app: the page on the phone, the workspace around it, and the files that come out.
import { readFileSync } from "node:fs";
import { type Download, expect, type Locator, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { settle } from "./site";

export const HOME = "The page on the phone";
export const DESK = "Your page";

/** The page on the phone, from the inside. */
export const inside = (page: Page, title = DESK) => page.frameLocator(`iframe[title="${title}"]`);
/** The names of the buttons on the phone, from top to bottom. */
export const buttons = (page: Page, title = DESK) => inside(page, title).locator(".btn__label").evaluateAll((all) => all.map((one) => one.firstChild?.textContent ?? ""));

/** The workspace, once its page is there. */
export async function openDesk(page: Page, address = "/builder/"): Promise<void> {
  await page.goto(address);
  await expect(page.locator(".desk[data-ready]")).toBeVisible();
  await settle(page);
}
/** Waits until the browser really has the last change. */
export const kept = (page: Page) => expect(page.locator(".bar-kept[data-state=saved]")).toBeAttached();
export const row = (page: Page, name: string) => page.locator("#panel-left .row-main", { hasText: name }).first();
export const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true }).first();
export const redo = (page: Page) => page.getByRole("button", { name: "Redo", exact: true }).first();

/** Where something on the phone's page is, in the pixels of the window. */
export async function spot(page: Page, selector: string, title = DESK): Promise<{ x: number; y: number; width: number; height: number }> {
  return page.evaluate(
    ([name, part]) => {
      const frame = document.querySelector<HTMLIFrameElement>(`iframe[title="${name}"]`);
      const found = frame?.contentDocument?.querySelector(part);
      if (!frame || !found) throw new Error(`${part} is not on the page`);
      const [around, box] = [frame.getBoundingClientRect(), found.getBoundingClientRect()];
      const scale = around.width / frame.clientWidth;
      return { x: around.left + (box.left + box.width / 2) * scale, y: around.top + (box.top + box.height / 2) * scale, width: box.width * scale, height: box.height * scale };
    },
    [title, selector] as const,
  );
}

/** The stickers on the phone's page, the newest last. */
export async function stuck(page: Page, title = DESK): Promise<{ id: string; x: number; y: number; size: number; behind: boolean }[]> {
  return page.evaluate((name) => {
    const frame = document.querySelector<HTMLIFrameElement>(`iframe[title="${name}"]`);
    if (!frame?.contentDocument) throw new Error("there is no page");
    const around = frame.getBoundingClientRect();
    const scale = around.width / frame.clientWidth;
    return [...frame.contentDocument.querySelectorAll<HTMLElement>("[data-st]")].map((one) => {
      const box = one.getBoundingClientRect();
      return { id: one.dataset.st ?? "", x: around.left + (box.left + box.width / 2) * scale, y: around.top + (box.top + box.height / 2) * scale, size: one.offsetWidth || box.width, behind: one.classList.contains("st--back") };
    });
  }, title);
}

/** The one sticker that was not there before. Stickers stand in the page where their block is, not in the order they came. */
export async function fresh(page: Page, before: { id: string }[], title = DESK) {
  const known = new Set(before.map((one) => one.id));
  const added = async () => (await stuck(page, title)).filter((one) => !known.has(one.id));
  await expect.poll(async () => (await added()).length).toBe(1);
  return (await added())[0];
}
/** A sticker as it is now. */
export async function now(page: Page, id: string, title = DESK) {
  const found = (await stuck(page, title)).find((one) => one.id === id);
  if (!found) throw new Error("the sticker is gone");
  return found;
}

/** The middle of something in the window. It has to be in sight, or the mouse would press beside the page. */
export async function middle(page: Page, part: Locator): Promise<{ x: number; y: number }> {
  await part.scrollIntoViewIfNeeded();
  const box = await part.boundingBox();
  if (!box) throw new Error("it is not on the screen");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Carries something with the mouse, as a hand does: down, a few steps, up. */
export async function carry(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const size = page.viewportSize();
  if (size && (from.x < 0 || from.y < 0 || from.x > size.width || from.y > size.height)) throw new Error(`nothing to take at ${from.x}, ${from.y}: that is outside of the window`);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= 8; step++) await page.mouse.move(from.x + ((to.x - from.x) * step) / 8, from.y + ((to.y - from.y) * step) / 8);
  await page.waitForTimeout(80);
  await page.mouse.up();
}

export async function downloaded(page: Page, press: () => Promise<unknown>): Promise<Download> {
  const [download] = await Promise.all([page.waitForEvent("download"), press()]);
  return download;
}
export const bytesOf = async (download: Download): Promise<Buffer> => readFileSync(await download.path());
export const textOf = async (download: Download): Promise<string> => (await bytesOf(download)).toString("utf8");
/** Width and height from the head of a PNG. */
export const pngSize = (bytes: Buffer) => ({ mark: bytes.toString("hex", 0, 8), width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) });

/** Opens an exported page the way a visitor would, and writes down what it asks the network for. */
/** What a scanner reads from a picture of a QR code. The app draws with one library, this is another one. */
export async function scanned(page: Page, code: Buffer): Promise<string | undefined> {
  const { side, pixels } = await page.evaluate(async (address) => {
    const picture = new Image();
    picture.src = address;
    await picture.decode();
    // As small as a camera would see it.
    const side = 420;
    const context = Object.assign(document.createElement("canvas"), { width: side, height: side }).getContext("2d") as CanvasRenderingContext2D;
    context.drawImage(picture, 0, 0, side, side);
    return { side, pixels: [...context.getImageData(0, 0, side, side).data] };
  }, `data:image/png;base64,${code.toString("base64")}`);
  return jsQR(Uint8ClampedArray.from(pixels), side, side)?.data;
}

export async function published(page: Page, html: string): Promise<{ visitor: Page; asked: string[] }> {
  const address = "https://page.example/";
  const visitor = await page.context().newPage();
  const asked: string[] = [];
  visitor.on("request", (request) => {
    if (!/^(data|blob):/.test(request.url()) && request.url() !== address) asked.push(request.url());
  });
  await visitor.route(`${address}**`, (route) => (route.request().url() === address ? route.fulfill({ contentType: "text/html; charset=utf-8", body: html }) : route.abort()));
  await visitor.goto(address);
  await visitor.evaluate(() => document.fonts.ready);
  return { visitor, asked };
}

/** Puts a page into the storage the way the first version of the app did. */
export async function storeOld(page: Page, doc: { id: string; name: string; updatedAt: number }): Promise<void> {
  await page.goto("/robots.txt");
  await page.evaluate(async (old) => {
    await new Promise<void>((done, failed) => {
      const ask = indexedDB.open("linkbio", 1);
      ask.onupgradeneeded = () => {
        ask.result.createObjectStore("docs", { keyPath: "id" });
        ask.result.createObjectStore("meta", { keyPath: "id" });
      };
      ask.onerror = () => failed(ask.error);
      ask.onsuccess = () => {
        const tx = ask.result.transaction(["docs", "meta"], "readwrite");
        tx.objectStore("docs").put(old);
        tx.objectStore("meta").put({ id: old.id, name: old.name, updatedAt: old.updatedAt });
        tx.oncomplete = () => {
          ask.result.close();
          done();
        };
        tx.onerror = () => failed(tx.error);
      };
    });
    localStorage.setItem("linkbio:current", old.id);
  }, doc);
}
