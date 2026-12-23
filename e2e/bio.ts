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

/** Opens an exported page the way a visitor would, and writes down what it asks the network for. */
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

/** Opens a page from a backup file, as somebody does who brings one along. */
export async function openBackup(page: Page, doc: { name: string }): Promise<void> {
  await page.getByRole("button", { name: "Your pages" }).click();
  const [files] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Open a backup" }).click()]);
  await files.setFiles({ name: "page.linkbio.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(doc)) });
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Page name" })).toHaveValue(doc.name);
}

/** The finished file of the page that is open. */
export async function exported(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const html = await textOf(await downloaded(page, () => page.getByRole("button", { name: "Download index.html" }).click()));
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  return html;
}

export interface Part {
  name: string;
  /** Left, top, width and height. */
  box: number[];
  style: Record<string, string>;
}
/** What the eye gets from every part of a page: its place and size, its colours, its type. `body` is the body of that page. */
export const partsOf = (body: Locator): Promise<Part[]> =>
  body.evaluate(async (inside: HTMLElement) => {
    const document = inside.ownerDocument;
    const view = document.defaultView;
    const page = inside.querySelector(".page");
    if (!view || !page) throw new Error("there is no page");
    view.scrollTo(0, 0);
    await document.fonts.ready;
    // Pictures further down wait until somebody scrolls to them.
    await Promise.all([...document.images].map((picture) => Object.assign(picture, { loading: "eager" }).decode().catch(() => undefined)));
    const { left, top } = page.getBoundingClientRect();
    const seen =
      "color background-color background-image background-size background-position border-top-width border-top-style border-top-color border-top-left-radius border-bottom-right-radius box-shadow font-family font-size font-weight font-style letter-spacing line-height text-align text-transform text-shadow text-decoration-line opacity filter clip-path object-fit rotate transform".split(
        " ",
      );
    return [...inside.querySelectorAll<HTMLElement>(".bg, .page, .page *")]
      .filter((one) => one.getClientRects().length && !one.parentElement?.closest("svg"))
      .map((one) => {
        const box = one.getBoundingClientRect();
        const style = view.getComputedStyle(one);
        const words = one.childElementCount || one.dataset.u ? "" : (one.textContent ?? "").trim().slice(0, 24);
        return {
          name: `${one.tagName.toLowerCase()}.${[...one.classList].filter((name) => !name.startsWith("blk--")).join(".")} ${words}`.trim(),
          box: [box.left - left, box.top - top, box.width, box.height],
          // The preview has pictures under other addresses.
          style: Object.fromEntries(seen.map((name) => [name, style.getPropertyValue(name).replace(/url\([^)]*\)/g, "url()")])),
        };
      });
  });
/** Where two looks at a page differ. */
export function differences(one: Part[], other: Part[]): string[] {
  const left = [...other];
  const list = one.length === other.length ? [] : [`${one.length} parts and ${other.length}`];
  for (const part of one) {
    const at = left.findIndex(({ name }) => name === part.name);
    const twin = left.splice(at, at < 0 ? 0 : 1)[0];
    if (!twin) {
      list.push(`${part.name} is missing`);
      continue;
    }
    if (part.box.some((value, side) => Math.abs(value - twin.box[side]) > 0.6)) list.push(`${part.name} ${part.box.map(Math.round)} and ${twin.box.map(Math.round)}`);
    for (const [name, value] of Object.entries(part.style)) if (value !== twin.style[name]) list.push(`${part.name} ${name}: ${value.slice(0, 80)} and ${twin.style[name].slice(0, 80)}`);
  }
  return [...list, ...left.map(({ name }) => `${name} is new`)].slice(0, 12);
}

/** The same for a page of the classic design. The entrance has a wrapper of its own today, and a date is written for the reader's own clock. */
export const partsAsBefore = async (body: Locator): Promise<Part[]> =>
  (await partsOf(body)).filter(({ name }) => !/^(div|time)\.(in)?( |$)/.test(name)).map((one) => ({ ...one, name: one.name.replace("profile.in", "profile").replace("blk.in", "blk") }));

/** Everything the classic design keeps, letter by letter. */
export const classicStore = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const wait = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const all: Record<string, unknown> = {};
    for (const key of Object.keys(localStorage).filter((one) => one.startsWith("linkbio:"))) all[key] = localStorage.getItem(key);
    for (const { name, version } of await indexedDB.databases()) {
      if (name !== "linkbio") continue;
      const db = await wait(indexedDB.open(name));
      all.version = version;
      for (const table of db.objectStoreNames) all[table] = await wait(db.transaction(table).objectStore(table).getAll());
      db.close();
    }
    return JSON.stringify(all);
  });

/** Puts a page into the storage the way the classic design does. */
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
