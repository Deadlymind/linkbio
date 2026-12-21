import { plural, t } from "@/i18n";
import { contrast, fixContrast } from "./color";
import { backgroundSamples, buttonSurfaces, linkProblems, pageDescription } from "./render";
import type { PageDoc, Theme } from "./types";
import { checkUrl } from "./url";

export interface ContrastReport {
  /** Lowest ratio found across everything the label can sit on. */
  ratio: number;
  /** AA for normal text needs 4.5. */
  pass: boolean;
  /** A colour that would pass, close to the current one. */
  suggestion: string;
  /** The surface that gave the lowest ratio. */
  against: string;
  /** True when the surface is a photo and the result is a worst-case estimate. */
  estimated: boolean;
}

function worst(fg: string, surfaces: string[]): { ratio: number; against: string } {
  let ratio = Infinity;
  let against = surfaces[0];
  for (const s of surfaces) {
    const r = contrast(fg, s);
    if (r < ratio) {
      ratio = r;
      against = s;
    }
  }
  return { ratio, against };
}

function suggest(fg: string, surfaces: string[]): string {
  let color = fg;
  // Fix against each surface in turn; two passes settle gradients with opposite ends.
  for (let pass = 0; pass < 2; pass++) for (const s of surfaces) color = fixContrast(color, s);
  return color;
}

/** Contrast of button labels against the button surface (which depends on the button style). */
export function buttonContrast(theme: Theme): ContrastReport {
  const surfaces = buttonSurfaces(theme);
  const { ratio, against } = worst(theme.colors.buttonText, surfaces);
  return {
    ratio,
    pass: ratio >= 4.5,
    suggestion: suggest(theme.colors.buttonText, surfaces),
    against,
    estimated: theme.background.type === "image" && theme.button.style !== "fill" && theme.button.style !== "shadow",
  };
}

/** Contrast of the page text against the background. */
export function textContrast(theme: Theme): ContrastReport {
  const surfaces = backgroundSamples(theme);
  const { ratio, against } = worst(theme.colors.text, surfaces);
  return { ratio, pass: ratio >= 4.5, suggestion: suggest(theme.colors.text, surfaces), against, estimated: theme.background.type === "image" };
}

export interface Issue {
  level: "error" | "warning" | "info";
  message: string;
  blockId?: string;
  /** Which editor tab fixes it. */
  where?: "content" | "design" | "settings";
}

/** Everything worth telling the user before they publish. */
export function reviewDoc(doc: PageDoc): Issue[] {
  const issues: Issue[] = [];
  for (const p of linkProblems(doc)) issues.push({ level: "error", message: p.message, blockId: p.blockId, where: "content" });

  const bc = buttonContrast(doc.theme);
  if (!bc.pass) issues.push({ level: "warning", message: t("Button text is hard to read (contrast {ratio}:1, 4.5:1 is recommended).", { ratio: bc.ratio.toFixed(1) }), where: "design" });
  const tc = textContrast(doc.theme);
  if (!tc.pass) issues.push({ level: "warning", message: t("Page text is hard to read on the background (contrast {ratio}:1).", { ratio: tc.ratio.toFixed(1) }), where: "design" });

  for (const b of doc.blocks) {
    if (!b.visible) continue;
    if (b.type === "image" && b.assetId && !b.alt.trim()) issues.push({ level: "warning", message: t("An image has no description for screen readers."), blockId: b.id, where: "content" });
    if (b.type === "image" && !b.assetId) issues.push({ level: "info", message: t("An image block is empty and will be left out."), blockId: b.id, where: "content" });
    if (b.type === "grid" && b.items.some((i) => i.assetId && !i.alt.trim())) issues.push({ level: "warning", message: t("Some grid images have no description for screen readers."), blockId: b.id, where: "content" });
    if (b.type === "vcard" && ![b.firstName, b.lastName, b.org].some((s) => s.trim())) issues.push({ level: "error", message: t("The save-contact button needs at least a name or a company."), blockId: b.id, where: "content" });
    if (b.type === "link" && b.schedule.from && b.schedule.until && Date.parse(b.schedule.until) <= Date.parse(b.schedule.from)) {
      issues.push({ level: "error", message: t('Link "{name}" ends before it starts.', { name: b.title || t("Untitled") }), blockId: b.id, where: "content" });
    }
    if (b.type === "link" && b.leading === "thumb" && !b.thumbId) issues.push({ level: "info", message: t('Link "{name}" is set to show a thumbnail but has none.', { name: b.title || t("Untitled") }), blockId: b.id, where: "content" });
  }

  if (!doc.profile.name.trim() && !doc.settings.title.trim()) issues.push({ level: "warning", message: t("The page has no title. Add a display name or a page title."), where: "settings" });
  if (!pageDescription(doc)) issues.push({ level: "info", message: t("Add a description so search engines and link previews have something to show."), where: "settings" });
  if (!doc.settings.url.trim()) {
    issues.push({ level: "info", message: t("No page address set yet. Add it for a canonical link, share previews and the QR code."), where: "settings" });
  } else {
    const r = checkUrl(doc.settings.url, { webOnly: true });
    if (!r.ok) issues.push({ level: "error", message: `${t("Page address")}: ${t(r.message)}`, where: "settings" });
  }
  if (doc.settings.socialImageId && !doc.settings.url.trim()) {
    issues.push({ level: "warning", message: t("The social preview image needs the page address to work. Set it in Settings."), where: "settings" });
  }
  const hidden = doc.blocks.filter((b) => !b.visible).length;
  if (hidden) issues.push({ level: "info", message: plural(hidden, "{count} hidden block is left out of the export.", "{count} hidden blocks are left out of the export."), where: "content" });
  return issues;
}
