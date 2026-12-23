/** Everything about many links at once: reading a pasted list, finding the same address twice, checking a page. */
import { t } from "@/i18n";
import { createBlock, uid } from "./defaults";
import { detectPlatform, getPlatform, PLATFORMS } from "./icons";
import { isPhone, readPhone } from "./phone";
import type { ContactBlock, LinkBlock, PageDoc, SocialBlock } from "./types";
import { chatNumber, checkUrl, contactHref, parseVideo, prettyUrl, safeUrl } from "./url";

/** The letters in which spreadsheets on Windows save a plain CSV, by language. */
const OLD_LETTERS: Record<string, string> = { pl: "windows-1250", ru: "windows-1251", uk: "windows-1251", tr: "windows-1254", ar: "windows-1256", ur: "windows-1256", vi: "windows-1258", ja: "shift_jis", ko: "euc-kr", zh: "gb18030" };

/** The text of a file: UTF-8 or UTF-16, and what is neither in the older letters that are usual in this language. */
export function textFrom(bytes: Uint8Array, language = "en"): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder(OLD_LETTERS[language] ?? "windows-1252").decode(bytes);
  }
}

/** Words that statistics hang on an address. The page behind it is the same without them. */
const EXTRAS = /^(?:utm_\w+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igsh|igshid|si)$/i;

/** The same text for two addresses that lead to the same place, "" for something that is no address. */
export function linkKey(input: string): string {
  const href = safeUrl(input);
  if (!href) return "";
  const url = new URL(href);
  if (url.protocol === "mailto:") return `mailto:${url.pathname.toLowerCase()}`;
  if (url.protocol === "tel:" || url.protocol === "sms:") return `${url.protocol}${url.pathname.replace(/[^\d+]/g, "")}`;
  const query = [...url.searchParams].filter(([key]) => !EXTRAS.test(key)).map(([key, value]) => `${key}=${value}`).sort().join("&");
  return `${url.host.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "")}${query && `?${query}`}${url.hash.length > 1 ? url.hash : ""}`;
}

const OPENS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
/** An address without the signs of the sentence around it. A bracket belongs to it when it was opened inside: /wiki/Foo_(bar) */
function bare(word: string): string {
  let text = word.replace(/^["'<([{“”‘’«]+/, "");
  for (;;) {
    const last = text.at(-1) ?? "";
    const opens = OPENS[last];
    if (opens ? text.split(last).length > text.split(opens).length : /["'>“”‘’»,;!]/.test(last) || /[^/]\.$/.test(text)) text = text.slice(0, -1);
    else return text;
  }
}

/** What was probably meant by an address with a slip of the finger in it, or null. */
export function suggestUrl(input: string): string | null {
  const raw = input.trim();
  const schemed = /^["'<([{“‘«]*(?:h{0,3}t{1,3}p|w{2,4}[.,])/i.test(raw);
  // A text with spaces is a text, unless it starts like an address.
  if (!raw || checkUrl(raw).ok || (!schemed && /\s/.test(raw))) return null;
  const fixed = bare(raw)
    .replace(/\\/g, "/")
    .replace(/^h{0,3}t{1,3}p{1,2}(s*)\s*[:;.,]*\s*\/[/\s]*/i, (_, s: string) => (s ? "https://" : "http://"))
    .replace(/^(https?:\/\/)(?:https?:?\/+)+/i, "$1")
    .replace(/^((?:https?:\/\/)?)w{2,4}[.,]+/i, "$1www.")
    // Up to the first slash there are no commas and no spaces.
    .replace(/^((?:https?:\/\/)?)([^/?#]+)/i, (_, scheme: string, host: string) => scheme + host.replace(/\s+/g, "").replace(/,+/g, ".").replace(/\.{2,}/g, ".").replace(/\.$/, ""));
  const href = fixed === raw ? "" : safeUrl(fixed, { webOnly: true });
  return href && (schemed || ENDINGS.has(new URL(href).hostname.split(".").at(-1) ?? "")) ? fixed : null;
}

/** Brand names stay as they are. "Medium" is also a size, and would be translated as one. */
export const platformName = (id: string): string => (id === "medium" ? "Medium" : t(getPlatform(id).label));

export interface FoundLink {
  id: string;
  title: string;
  note: string;
  url: string;
  /** Where the same address stood before: earlier in the list, or on the page already. */
  double: "" | "list" | "page";
}
/** A line without an address above several links with names of their own. */
export interface FoundHeading {
  id: string;
  heading: string;
}
export interface Skipped {
  line: string;
  reason: string;
}
export interface LinkList {
  entries: (FoundLink | FoundHeading)[];
  skipped: Skipped[];
}
export const isHeading = (one: FoundLink | FoundHeading): one is FoundHeading => "heading" in one;

const ENDINGS = new Set("com org net edu gov int info biz name io co me app dev page site online shop store blog art design studio photo photos music video tv fm news live link links club world today space zone xyz ai cc gg so to ly be gl eu uk de fr es it pt nl pl se no dk fi at ch ie is cz sk hu ro bg gr tr ua ru by lt lv ee hr si rs us ca mx br ar cl pe au nz jp kr cn tw hk sg my th vn ph id in pk bd lk np ir il sa ae eg ma tn dz ng ke za cafe pizza bar berlin paris london nyc coffee restaurant".split(" "));

/** An address as people write it: with a scheme, with www, or a domain whose ending is a known one. */
function asAddress(word: string): string {
  const clean = bare(word);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(clean) || /^(?:mailto|tel|sms|javascript|data|vbscript|file|blob):/i.test(clean) || /^www\./i.test(clean)) return clean;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/.test(clean)) return clean;
  const domain = /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(\p{L}{2,})(?::\d+)?(?:[/?#]\S*)?$/u.exec(clean);
  return domain && ENDINGS.has(domain[1].toLowerCase()) ? clean : "";
}

const capital = (text: string) => text.replace(/^\p{Ll}/u, (letter) => letter.toLocaleUpperCase());

/** A name for an address that came without one. */
export function titleFor(input: string): string {
  const href = safeUrl(input);
  if (!href) return "";
  const url = new URL(href);
  if (url.protocol === "mailto:") return t("Email");
  if (url.protocol === "tel:" || url.protocol === "sms:") return t("Phone");
  const platform = detectPlatform(href);
  if (platform && platform !== "website") return platformName(platform);
  const last = url.pathname.split("/").filter(Boolean).at(-1) ?? "";
  let words = "";
  try {
    words = decodeURIComponent(last).replace(/\.(?:html?|php|aspx?)$/i, "").replace(/[-_+]+/g, " ").trim();
  } catch {
    // Not written in UTF-8. The domain is a name too.
  }
  return /\p{L}{3}/u.test(words) && words.length <= 60 && !/^[\da-f]{8,}$/i.test(words) ? capital(words) : url.hostname.replace(/^www\./, "");
}

/** The names web pages have for letters and signs: those from 160 to 255 in their order, and the usual ones of the others. */
const LETTERS = "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml".split(" ");
const SIGNS = new Map(Object.entries({ amp: 38, lt: 60, gt: 62, quot: 34, apos: 39, OElig: 338, oelig: 339, Scaron: 352, scaron: 353, ensp: 8194, emsp: 8195, thinsp: 8201, zwnj: 8204, zwj: 8205, lrm: 8206, rlm: 8207, ndash: 8211, mdash: 8212, lsquo: 8216, rsquo: 8217, sbquo: 8218, ldquo: 8220, rdquo: 8221, bdquo: 8222, bull: 8226, hellip: 8230, lsaquo: 8249, rsaquo: 8250, euro: 8364, trade: 8482, larr: 8592, rarr: 8594, hearts: 9829 }));
function signOf(name: string): string | null {
  const at = LETTERS.indexOf(name);
  const code = at < 0 ? SIGNS.get(name) : at + 160;
  return code ? String.fromCodePoint(code) : null;
}
const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi, (all, dec?: string, hex?: string, name?: string) => {
      if (name) return signOf(name) ?? signOf(name.toLowerCase()) ?? all;
      const code = dec ? Number(dec) : parseInt(hex ?? "", 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/\s+/g, " ")
    .trim();

/** Cells of a table as text, with quotes around cells that hold the separator or a line break. */
function cells(text: string, separator: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let at = 0; at < text.length; at++) {
    const sign = text[at];
    if (quoted) {
      if (sign !== '"') cell += sign;
      else if (text[at + 1] === '"') {
        cell += '"';
        at++;
      } else quoted = false;
    } else if (sign === '"' && !cell.trim()) {
      cell = "";
      quoted = true;
    } else if (sign === separator || sign === "\n") {
      rows[rows.length - 1].push(cell.trim());
      cell = "";
      if (sign === "\n") rows.push([]);
    } else cell += sign;
  }
  rows[rows.length - 1].push(cell.trim());
  return rows.filter((row) => row.some(Boolean));
}

/** Several addresses in one line without any other word are several lines. */
function apart(line: string): string[] {
  const all = line.split(/[,;|]\s*|\s+/).filter(Boolean);
  return all.length > 1 && all.every((one) => /^(?:https?:\/\/|www\.)/i.test(one) && asAddress(one)) ? all : [line];
}

const CALLS = /tel|phone|fon|mobil|cell|call|gsm|handy|ruf|whats|sms|portable|тел|моб|電話|电话|手机|전화|هاتف|جوال|فون|फ़?ोन|ফোন|điện/iu;
/** A phone number at the end of a line, or null. "ISBN 0-306-40615-2" looks like one, so a number without a country code needs a word for it. */
function callIn(line: string): { name: string; url: string } | null {
  const [, words, number] = /^(.*?)[\s:：|–—-]*((?:\+|\(\+|\(?0|\(\d|(?=\d{3}[-. ]\d{3}[-. ]\d{4}$)\d)[\d\s()./–-]{5,}\d)$/u.exec(line) ?? [];
  if (!number || !isPhone(number) || words.split(/\s+/).some(asAddress)) return null;
  const name = words.trim();
  if (name && !/^(?:\(?\+|00)/.test(number) && (!CALLS.test(name) || /fax/i.test(name))) return null;
  return { name, url: number };
}
/** "Instagram: @name" names an account without its address. On Mastodon the name tells the server as well. */
function handleIn(line: string): { name: string; url: string } | null {
  const [, words, handle, server] = /^(.{1,30}?)[\s:：|=–—-]+@([\w][\w.-]{0,63})(?:@([\w-]+(?:\.[\w-]+)+))?$/u.exec(line) ?? [];
  const platform = words && PLATFORMS.find((one) => one.placeholder.includes("yourname") && one.label.toLowerCase() === words.trim().toLowerCase());
  if (!platform || (server && platform.id !== "mastodon")) return null;
  return { name: platform.label, url: server ? `https://${server}/@${handle}` : platform.placeholder.replace("yourname", handle) };
}

/** The text as a table with one column of addresses, or null when it is none. */
function table(text: string): { rows: string[][]; url: number; title: number; note: number } | null {
  // An address may hold a comma itself.
  const bare = text.split("\n").every((line) => !line.trim() || (!/\s/.test(line.trim()) && asAddress(line.trim())));
  for (const separator of bare ? ["\t", ";"] : ["\t", ";", ","]) {
    if (!text.includes(separator)) continue;
    const rows = cells(text, separator);
    const wide = rows.filter((row) => row.length > 1);
    if (!wide.length || wide.length < rows.length * 0.8) continue;
    const width = Math.max(...wide.map((row) => row.length));
    const hits = Array.from({ length: width }, (_, column) => wide.filter((row) => row[column] && !/\s/.test(row[column]) && asAddress(row[column])).length);
    const url = hits.indexOf(Math.max(...hits));
    const headed = !wide[0].some((cell) => !/\s/.test(cell) && asAddress(cell));
    if (!hits[url] || hits[url] < (wide.length - (headed ? 1 : 0)) * 0.6) continue;
    const head = headed ? wide[0].map((cell) => cell.toLowerCase()) : [];
    const named = (pattern: RegExp) => head.findIndex((cell, column) => column !== url && pattern.test(cell));
    const filled = (column: number) => wide.filter((row) => row[column] && !asAddress(row[column])).length;
    let title = named(/tit[eourl]|título|tytuł|başlık|name|label|text|nom|nazwa|назв|имя|наимен|عنوان|اسم|标题|名称|タイトル|名前|제목|이름/);
    if (title < 0) title = Array.from({ length: width }, (_, column) => column).filter((column) => column !== url && filled(column)).sort((a, b) => filled(b) - filled(a) || a - b)[0] ?? -1;
    const note = named(/desc|not[ei]|sub|caption|detail|beschr|omschr|opis|опис|примеч|açıkl|وصف|说明|备注|説明|備考|설명|메모/);
    return { rows: headed ? wide.slice(1) : wide, url, title, note: note === title ? -1 : note };
  }
  return null;
}

/**
 * Reads links from whatever people have: one address per line, a list with names, Markdown, a table
 * from a spreadsheet, a piece of a web page or the bookmarks file of a browser.
 */
export function readLinks(text: string, doc?: PageDoc): LinkList {
  const entries: (FoundLink | FoundHeading)[] = [];
  const skipped: Skipped[] = [];
  const known = new Set(doc ? pageLinks(doc).map((one) => linkKey(one.url)).filter(Boolean) : []);
  const met = new Set<string>();

  const add = (url: string, title: string, note = "", line = url) => {
    const checked = checkUrl(url);
    const better = checked.ok ? "" : (suggestUrl(url) ?? "");
    if (!checked.ok && !better) {
      skipped.push({ line, reason: checked.message });
      return;
    }
    const address = better || url.trim();
    const key = linkKey(address);
    const name = title.replace(/\s+/g, " ").trim();
    entries.push({
      id: uid("l"),
      title: Array.from(name && linkKey(name) !== key ? name : titleFor(address)).slice(0, 120).join(""),
      note: Array.from(note.replace(/\s+/g, " ").trim()).slice(0, 160).join(""),
      url: address,
      double: met.has(key) ? "list" : known.has(key) ? "page" : "",
    });
    met.add(key);
  };

  if (/<a\s[^>]*href/i.test(text)) {
    const page = text.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi, " ");
    // Folders of bookmarks and headings of a page. The last one before a link belongs to it, others have no links of their own.
    const heads = [...page.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)].filter(([, , inner]) => !/<a\s[^>]*href/i.test(inner) && plain(inner));
    let from = 0;
    for (const found of page.matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi)) {
      const [line, a, b, c, inner] = found;
      const url = plain(a ?? b ?? c ?? "");
      // Jumps inside the copied page lead nowhere from here.
      if (!url || url.startsWith("#")) continue;
      const head = heads.filter(({ index }) => index >= from && index < found.index).at(-1);
      from = found.index;
      if (head) entries.push({ id: uid("l"), heading: Array.from(plain(head[2])).slice(0, 120).join("") });
      add(url, plain(inner), "", plain(line) || url);
    }
    return { entries, skipped };
  }

  const clean = text.replace(/\r\n?/g, "\n").replace(/^\ufeff/, "").split("\n").flatMap(apart).join("\n");
  const grid = table(clean);
  if (grid) {
    for (const row of grid.rows) {
      const url = row[grid.url] ?? "";
      if (url) add(url, grid.title >= 0 ? (row[grid.title] ?? "") : "", grid.note >= 0 ? (row[grid.note] ?? "") : "", row.join(", "));
      else skipped.push({ line: row.filter(Boolean).join(", "), reason: t("There is no address in this row.") });
    }
    return { entries, skipped };
  }

  /** A line without an address: the name of the next one, or a heading above several. */
  let waiting = "";
  const settle = () => {
    if (waiting) entries.push({ id: uid("l"), heading: Array.from(waiting).slice(0, 120).join("") });
    waiting = "";
  };
  for (const raw of clean.split("\n")) {
    const line = raw
      .replace(/^\s*(?:[-*+•▪◦–—]|#{1,6}|\d{1,3}[.)])\s+/, "")
      // A picture in Markdown is no link.
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/(\*\*|__|~~|`)(?=\S)(.+?)\1/g, "$2")
      .trim();
    if (!line) continue;
    const marked = [...line.matchAll(/\[([^\]]*)\]\(\s*<?((?:[^\s()<>]|\([^\s()]*\))+)>?(?:\s+"[^"]*")?\s*\)/g)];
    if (marked.length) {
      settle();
      for (const [, title, url] of marked) add(url, title.replace(/[*_`]/g, ""), "", line);
      continue;
    }
    const other = callIn(line) ?? handleIn(line);
    if (other) {
      if (other.name) settle();
      add(other.url, other.name || waiting, "", line);
      waiting = "";
      continue;
    }
    const words = line.split(/\s+/);
    const at = words.map(asAddress);
    // Those with a scheme are meant, a bare domain next to them may be part of the name.
    const schemed = at.filter((one) => /^[a-z][a-z0-9+.-]*:/i.test(one));
    const addresses = schemed.length ? schemed : at.filter(Boolean);
    if (!addresses.length) {
      const whole = suggestUrl(line);
      if (whole) {
        add(line, waiting, "", line);
        waiting = "";
        continue;
      }
      settle();
      waiting = line.replace(/\s*[:：]$/, "");
      continue;
    }
    const name = words
      .filter((_, index) => !addresses.includes(at[index]))
      .join(" ")
      .replace(/^[\s:|>=→–—-]+|[\s:,;|<=(→–—-]+$/g, "")
      .replace(/^["“'](.*)["”']$/, "$1");
    if (name) settle();
    addresses.forEach((address, index) => add(address, index ? "" : name || waiting, "", line));
    waiting = "";
  }
  if (waiting) skipped.push({ line: waiting, reason: t("There is no address in this line.") });
  return { entries, skipped };
}

const ICONS: readonly (readonly [RegExp, string])[] = [
  [/news ?letter|mailing|subscribe|postcard/i, "mail-open"],
  [/shop|store|merch|collection|buy|boutique|tienda|etsy/i, "shopping-bag"],
  [/ticket|tour|gig|concert|event/i, "ticket"],
  [/podcast|episode/i, "podcast"],
  [/video|watch|film|trailer|youtu|vimeo|twitch/i, "circle-play"],
  [/music|album|single|listen|song|spotify|bandcamp|soundcloud/i, "music"],
  [/photo|camera|gallery|instagram/i, "camera"],
  [/portfolio|my work|projects|design|behance|dribbble/i, "palette"],
  [/zine|book|novel|read/i, "book-open"],
  [/blog|article|magazine|press/i, "newspaper"],
  [/lesson|course|class|learn|tutorial/i, "graduation-cap"],
  [/book a|booking|calendar|appointment|calendly/i, "calendar"],
  [/menu|recipe|food|kitchen/i, "utensils"],
  [/map|direction|find us|location/i, "map-pin"],
  [/tip|donat|support|coffee|patreon|ko-fi/i, "hand-heart"],
  [/pdf|download|\bcv\b|resume/i, "file-text"],
  [/github|gitlab|code/i, "code"],
  [/gift/i, "gift"],
  [/job|hire|linkedin/i, "briefcase"],
  [/mailto:|e-?mail|contact/i, "mail"],
  [/^tel:|phone|call/i, "phone"],
];

/** An icon that suits the words of a link. */
export const iconFor = (title: string, url: string): string => ICONS.find(([pattern]) => pattern.test(title))?.[1] ?? ICONS.find(([pattern]) => pattern.test(url))?.[1] ?? "link";

/** The blocks for the chosen entries. With `row`, social profiles share one row of icons. */
export function linkBlocks(entries: readonly (FoundLink | FoundHeading)[], options: { row: boolean; icons: boolean }): PageDoc["blocks"] {
  const blocks: PageDoc["blocks"] = [];
  const items: SocialBlock["items"] = [];
  for (const one of entries) {
    if (isHeading(one)) {
      blocks.push({ id: uid("b"), visible: true, type: "header", text: one.heading });
      continue;
    }
    const platform = options.row ? detectPlatform(safeUrl(one.url)) : null;
    // "My Instagram" says no more than the icon does. "How I press cider" on YouTube is a button.
    const said = platform ? platformName(platform) : "";
    if (platform && one.title.toLowerCase().includes(said.toLowerCase()) && one.title.length <= said.length + 6) items.push({ id: uid("s"), platform, url: one.url });
    else blocks.push({ ...(createBlock("link") as LinkBlock), title: one.title, subtitle: one.note, url: one.url, ...(options.icons ? { leading: "icon" as const, icon: iconFor(one.title, one.url) } : {}) });
  }
  if (items.length) blocks.push({ ...(createBlock("social") as SocialBlock), items });
  return blocks;
}

export interface PageLink {
  blockId: string;
  /** What the link is called in the list of links. */
  label: string;
  url: string;
  /** What is wrong with it: nothing to press, or not what is promised. */
  problem: string;
  /** Works, but is worth a look. */
  hint: string;
  /** A repaired address to take over. */
  better: string | null;
  /** The label of an earlier link to the same address. */
  twin: string | null;
}

/** What somebody who calls or writes will find, but the one who typed the number cannot see. */
function callHint(value: string): string {
  const { numbers, extension, more } = readPhone(value);
  const [number = ""] = numbers;
  if (more) return t("Only the first number is dialled: {number}", { number });
  if (extension) return t("The extension is not dialled. Visitors have to key it in themselves.");
  // Emergency and service numbers are short, and the same for everybody in the country.
  if (number.length > 6 && !number.startsWith("+")) return t("Without the country code this number only works in its own country. Write it like +1 555 123 4567.");
  return "";
}
function contactHint({ kind, value }: ContactBlock): string {
  if (kind === "phone" || kind === "sms") return callHint(value);
  if (kind !== "whatsapp" || /^https?:/i.test(value.trim())) return "";
  const { numbers, more } = readPhone(value);
  if (more) return t("Only the first number is dialled: {number}", { number: numbers[0] });
  return numbers[0]?.startsWith("+") ? "" : t("WhatsApp reads this number as {number}. Is that the right country code?", { number: `+${chatNumber(value)}` });
}

/** Every address on the page, in its order, with what the check found out about its form. Nothing is opened for this. */
export function pageLinks(doc: PageDoc): PageLink[] {
  const list: PageLink[] = [];
  const first = new Map<string, string>();
  const add = (blockId: string, label: string, url: string, problem: string, better: string | null = null, note = "") => {
    const key = problem ? "" : linkKey(url);
    const twin = key ? (first.get(key) ?? null) : null;
    if (key && twin === null) first.set(key, label);
    const href = problem ? "" : safeUrl(url);
    const hint =
      note ||
      (/^http:/i.test(href)
        ? t("This address starts with http, without the s. Many sites are not found there any more.")
        : /^https:\/\/(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?(?:.*&)?phone=)(?:\+|%2B)?0/i.test(href)
          ? t("WhatsApp needs the number with its country code, without a zero in front, like +1 555 123 4567.")
          : /^(?:tel|sms):/.test(href)
            ? callHint(url)
            : "");
    list.push({ blockId, label, url, problem, hint: problem ? "" : hint, better, twin });
  };
  const test = (blockId: string, label: string, url: string, needed = true) => {
    if (!url.trim()) {
      if (needed) add(blockId, label, "", t("{item} has no link.", { item: label }));
      return;
    }
    const checked = checkUrl(url);
    add(blockId, label, url, checked.ok ? "" : checked.message, checked.ok ? null : suggestUrl(url));
  };
  for (const b of doc.blocks) {
    if (!b.visible) continue;
    if (b.type === "link") test(b.id, b.title.trim() || t("Untitled link"), b.url);
    else if (b.type === "image" && b.assetId) test(b.id, b.alt.trim() || b.caption.trim() || t("Image"), b.url, false);
    else if (b.type === "grid") for (const one of b.items) test(b.id, one.alt.trim() || t("Image"), one.url, false);
    else if (b.type === "social") for (const one of b.items) test(b.id, platformName(one.platform), one.url);
    else if (b.type === "video") add(b.id, b.title.trim() || t("Video"), b.url, parseVideo(b.url) ? "" : b.url.trim() ? t("Video: only YouTube and Vimeo links can be embedded.") : t("Video has no link."));
    else if (b.type === "contact") {
      const href = contactHref(b);
      const problem = href
        ? ""
        : b.kind === "email"
          ? t("The email address is not valid.")
          : b.kind === "link"
            ? t("This link is not valid. Check for typos.")
            : b.kind === "whatsapp" && readPhone(b.value).numbers.length
              ? t("WhatsApp needs the number with its country code, without a zero in front, like +1 555 123 4567.")
              : t("Enter a valid number or user name.");
      add(b.id, b.label.trim() || t("Contact"), href || b.value, problem, null, contactHint(b));
    } else if (b.type === "vcard" && b.website.trim()) {
      const checked = checkUrl(b.website, { webOnly: true });
      add(b.id, b.label.trim() || t("Save contact"), b.website, checked.ok ? "" : checked.message, checked.ok ? null : suggestUrl(b.website));
    }
  }
  return list;
}

/** For lists of links: short, and never longer than a line. */
export const shortUrl = (url: string): string => prettyUrl(url) || url;
