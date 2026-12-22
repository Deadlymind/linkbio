/** What an exported page is made of, and what it would fetch from elsewhere. Both are read from the finished file. */

export const PARTS = ["fonts", "pictures", "stickers", "text", "script"] as const;
export type PartName = (typeof PARTS)[number];
export type Composition = Record<PartName, number> & { total: number };

const bytes = (text: string) => new TextEncoder().encode(text).length;
const sum = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].reduce((total, [found]) => total + bytes(found), 0);

export function composition(html: string): Composition {
  const total = bytes(html);
  const fonts = sum(html, /data:font\/woff2;base64,[A-Za-z0-9+/=]+/g);
  const pictures = sum(html, /data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+/g);
  const stickers = sum(html, /<span class="st[ "][^>]*><svg[\s\S]*?<\/svg><\/span>/g);
  const script = sum(html, /<script>[\s\S]*?<\/script>/g);
  return { fonts, pictures, stickers, script, text: total - fonts - pictures - stickers - script, total };
}

/** Whole percents of each part that add up to 100. A part that is there is never called nothing. */
export function shares(made: Composition): { part: PartName; bytes: number; percent: number }[] {
  const list = PARTS.filter((part) => made[part] > 0).map((part) => ({ part, bytes: made[part], exact: (made[part] / made.total) * 100 }));
  const percents = list.map(({ exact }) => Math.max(1, Math.floor(exact)));
  let left = 100 - percents.reduce((total, one) => total + one, 0);
  const order = list.map(({ exact }, index) => ({ index, rest: exact - Math.floor(exact) })).sort((a, b) => b.rest - a.rest);
  for (let turn = 0; left > 0 && order.length; turn++, left--) percents[order[turn % order.length].index]++;
  // The parts that were lifted to one percent are paid for by the largest.
  if (left < 0) percents[percents.indexOf(Math.max(...percents))] += left;
  return list.map(({ part, bytes: size }, index) => ({ part, bytes: size, percent: percents[index] }));
}

/**
 * Every address the browser would ask for while it opens the page, without a press on anything.
 * Links that wait to be pressed are not among them. In a page from LinkBio this list is empty.
 */
export function requests(html: string): string[] {
  const found: string[] = [];
  const add = (value: string) => {
    const address = value.replace(/&amp;/g, "&").trim();
    if (address && !/^(?:data|blob):|^#/i.test(address)) found.push(address);
  };
  for (const [, , value] of html.matchAll(/<(?:img|script|iframe|video|audio|source|embed|input|track)\b[^>]*?\s(?:src|poster)\s*=\s*(["'])(.*?)\1/gi)) add(value);
  for (const [, , value] of html.matchAll(/<(?:img|source)\b[^>]*?\ssrcset\s*=\s*(["'])(.*?)\1/gi)) add(value);
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) if (/\brel\s*=\s*["']?[^"'>]*\b(?:stylesheet|icon|preload|prefetch|preconnect|modulepreload|manifest)\b/i.test(tag)) add(/\bhref\s*=\s*(["'])(.*?)\1/i.exec(tag)?.[2] ?? "");
  for (const [, , value] of html.matchAll(/\burl\(\s*(["']?)(.*?)\1\s*\)/gi)) add(value);
  for (const [, , value] of html.matchAll(/@import\s+(["'])(.*?)\1/gi)) add(value);
  return found;
}
