/** Everything worth telling somebody before their page goes out. */
import { plural, t } from "@/i18n";
import { contrast, lowest } from "./color";
import { getFont, lettersFor } from "./fonts";
import { pageLinks } from "./links";
import { backgroundSamples, bodyColours, buttonSurfaces, READABLE, readableAlternative, readableTheme, underTexts } from "./look";
import { readPhone } from "./phone";
import { pageDescription, renderPage, wordsOf } from "./render";
import type { PageDoc, Theme } from "./types";
import { checkUrl, safeUrl } from "./url";
import { cardEmail } from "./vcard";

export interface ContrastReport {
  /** The lowest ratio on everything the text can stand on. */
  ratio: number;
  pass: boolean;
  /** A colour close to the present one that can be read everywhere, or null when no single colour can. */
  suggestion: string | null;
  /** True when a photo lies behind the text: then the result is the worst case. */
  estimated: boolean;
}

function report(fg: string, surfaces: readonly string[], estimated: boolean): ContrastReport {
  const ratio = lowest(fg, surfaces);
  return { ratio, pass: ratio >= READABLE, suggestion: readableAlternative(fg, surfaces), estimated };
}

/** The labels of the buttons on what the button style puts under them. */
export const buttonContrast = (theme: Theme): ContrastReport => report(theme.colors.buttonText, buttonSurfaces(theme), theme.background.type === "image" && (theme.button.style === "soft" || theme.button.style === "outline"));

/** The texts of the page on its background. */
export const textContrast = (theme: Theme): ContrastReport => report(theme.colors.text, backgroundSamples(theme), theme.background.type === "image" && !theme.background.sheet);

/** The theme with that one text made readable. When no colour can do it, the background moves as well. */
export function repaired(theme: Theme, what: "text" | "button"): Theme {
  const { suggestion } = what === "text" ? textContrast(theme) : buttonContrast(theme);
  if (!suggestion) return readableTheme(theme);
  return { ...theme, colors: { ...theme.colors, [what === "text" ? "text" : "buttonText"]: suggestion } };
}

export interface Issue {
  /** "error": something on the page will not work. "warning": it works, but not for everybody. "info": good to know. */
  level: "error" | "warning" | "info";
  message: string;
  blockId?: string;
  /** Which part of the workspace settles it. */
  where: "blocks" | "style" | "page";
}

/** Letters on the page that its bundled fonts do not have, one sentence for each font. */
export function strangeLetters(doc: PageDoc): string[] {
  const { heading, body } = doc.theme.fonts;
  const words = wordsOf(renderPage(doc, { mode: "export", noScript: true, assetUrl: () => "", fontUrl: () => "", vcardHref: () => "" }).body);
  return [...new Set([heading, body])].flatMap((id) => {
    const font = getFont(id);
    const { missing } = lettersFor(font, (id === heading ? words.heading : "") + (id === body ? words.text : ""));
    return font.file && missing.length ? t("{font} does not have the letters {letters}. They appear in a typeface of the visitor's device.", { font: font.label, letters: missing.slice(0, 6).join(" ") + (missing.length > 6 ? " …" : "") }) : [];
  });
}

/** Where the links of the examples lead: to example.com and its like, to an email address there, or to an account called "example". */
const SAMPLE = /^https?:\/\/(?:[^/?#]*\.)?example\.|^mailto:[^?]*@(?:[^?]*\.)?example\.|^https?:\/\/[^/?#]+\/(?:in\/|artist\/)?@?example\/?(?:[?#]|$)/;

export function reviewDoc(doc: PageDoc): Issue[] {
  const issues: Issue[] = [];
  const add = (level: Issue["level"], where: Issue["where"], message: string, blockId?: string) => issues.push({ level, where, message, blockId });

  const about = (name: string, what: string) => t("{name}: {what}", { name, what });
  const links = pageLinks(doc);
  for (const link of links) {
    if (link.problem) add("error", "blocks", link.url.trim() ? about(link.label, link.problem) : link.problem, link.blockId);
    else if (link.twin !== null) add("info", "blocks", t("{first} and {second} lead to the same address.", { first: link.twin, second: link.label }), link.blockId);
    else if (link.hint) add("info", "blocks", about(link.label, link.hint), link.blockId);
  }
  const samples = links.filter((link) => !link.problem && SAMPLE.test(safeUrl(link.url)));
  if (samples.length) add("warning", "blocks", plural(samples.length, "{count} link still has a made-up address from an example.", "{count} links still have made-up addresses from an example."), samples[0].blockId);

  const button = buttonContrast(doc.theme);
  if (!button.pass) add("warning", "style", t("Button text is hard to read (contrast {ratio}:1, 4.5:1 is recommended).", { ratio: button.ratio.toFixed(1) }));
  const text = textContrast(doc.theme);
  if (!text.pass) add("warning", "style", t("Page text is hard to read on the background (contrast {ratio}:1).", { ratio: text.ratio.toFixed(1) }));

  for (const one of underTexts(doc)) {
    if (bodyColours(one).some((colour) => contrast(doc.theme.colors.text, colour) < READABLE)) add("warning", "style", t("A sticker behind a text makes it hard to read. Give the sticker another colour or move it away."), one.on);
  }

  for (const message of strangeLetters(doc)) add("info", "style", message);

  const now = Date.now();
  for (const b of doc.blocks) {
    if (!b.visible) continue;
    const name = "title" in b && b.title.trim() ? b.title.trim() : t("Untitled");
    if (b.type === "image" && b.assetId && !b.alt.trim()) add("warning", "blocks", t("An image has no description for screen readers."), b.id);
    if (b.type === "image" && !b.assetId) add("info", "blocks", t("An image block is empty and will be left out."), b.id);
    if (b.type === "grid" && !b.items.some((one) => one.assetId)) add("info", "blocks", t("An image grid is empty and will be left out."), b.id);
    if (b.type === "grid" && b.items.some((one) => one.assetId && !one.alt.trim())) add("warning", "blocks", t("Some grid images have no description for screen readers."), b.id);
    if (b.type === "vcard" && ![b.firstName, b.lastName, b.org].some((one) => one.trim())) add("error", "blocks", t("The save-contact button needs at least a name or a company."), b.id);
    if (b.type === "vcard" && b.phone.trim() && !readPhone(b.phone).numbers.length) add("warning", "blocks", t("The phone number on the contact card is not valid and is left out."), b.id);
    if (b.type === "vcard" && b.email.trim() && !cardEmail(b)) add("warning", "blocks", t("The email address on the contact card is not valid and is left out."), b.id);
    if (b.type === "faq" && b.items.some((one) => !one.q.trim() && one.a.trim())) add("warning", "blocks", t("An answer without a question is left out of the page."), b.id);
    if (b.type === "countdown" && Date.parse(b.target) < now) add("info", "blocks", t('The countdown "{name}" is over and shows its last words.', { name }), b.id);
    if (b.type !== "link") continue;
    const { from, until } = b.schedule;
    if (from && until && Date.parse(until) <= Date.parse(from)) add("error", "blocks", t('Link "{name}" ends before it starts.', { name }), b.id);
    else if (until && Date.parse(until) <= now) add("info", "blocks", t('Link "{name}" has ended and is left out of the export.', { name }), b.id);
    else if (from && Date.parse(from) > now) add("info", "blocks", t('Link "{name}" appears by itself on its date. Until then its address can be found in the source of the page.', { name }), b.id);
    if (b.leading === "thumb" && !b.thumbId) add("info", "blocks", t('Link "{name}" is set to show a thumbnail but has none.', { name }), b.id);
  }

  const { settings } = doc;
  if (!doc.profile.name.trim() && !settings.title.trim()) add("warning", "page", t("The page has no title. Add a display name or a page title."));
  if (!pageDescription(doc)) add("info", "page", t("Add a description so search engines and link previews have something to show."));
  if (!settings.url.trim()) {
    add("info", "page", t("No page address set yet. Add it for a canonical link, share previews and the QR code."));
    if (settings.socialImageId) add("warning", "page", t("The social preview image needs the page address to work. Set it under “Page”."));
  } else {
    const checked = checkUrl(settings.url, { webOnly: true });
    if (!checked.ok) add("error", "page", about(t("Page address"), checked.message));
  }
  if (settings.campaign.on && !settings.campaign.source.trim()) add("warning", "page", t("Campaign tags are switched on, but the source is empty. Most statistics ignore tags without a source."));
  if (settings.noindex) add("info", "page", t("Search engines are asked to leave this page out."));
  const hidden = doc.blocks.filter((b) => !b.visible).length;
  if (hidden) add("info", "blocks", plural(hidden, "{count} hidden block is left out of the export.", "{count} hidden blocks are left out of the export."));

  const order = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => order[a.level] - order[b.level]);
}
