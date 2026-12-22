import { plural, t } from "@/i18n";
import { DEFAULT_CAMPAIGN } from "./campaign";
import { starterDoc } from "./starter";
import { cloneTheme, DEFAULT_THEME } from "./themes";
import { DOC_VERSION } from "./types";
import type { Block, BlockType, PageDoc, PageSettings, Profile } from "./types";

export function uid(prefix = ""): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return prefix + Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 12);
}

export const DEFAULT_PROFILE: Profile = {
  avatarId: null,
  avatarShape: "circle",
  avatarSize: 96,
  avatarRing: true,
  name: "",
  handle: "",
  bio: "",
  verified: false,
};

export const DEFAULT_SETTINGS: PageSettings = {
  title: "",
  description: "",
  url: "",
  faviconId: null,
  socialImageId: null,
  lang: "en",
  dir: "ltr",
  noindex: false,
  footer: "",
  campaign: DEFAULT_CAMPAIGN,
};

export const BLOCK_INFO: Record<BlockType, { label: string; hint: string; icon: string }> = {
  link: { label: "Link button", hint: "A button that opens a link", icon: "link" },
  header: { label: "Section header", hint: "A small heading between groups", icon: "hash" },
  text: { label: "Text", hint: "A paragraph or a short note", icon: "file-text" },
  image: { label: "Image", hint: "One picture, optionally linked", icon: "image" },
  grid: { label: "Image grid", hint: "Two or three pictures per row", icon: "palette" },
  divider: { label: "Divider", hint: "A line, dots, a wave or space", icon: "audio-lines" },
  social: { label: "Social icons", hint: "A row of round icon links", icon: "share" },
  video: { label: "Video", hint: "Loads only when clicked", icon: "circle-play" },
  contact: { label: "Contact button", hint: "Email, phone or a messaging link", icon: "mail" },
  vcard: { label: "Save contact", hint: "Downloads a vCard for the address book", icon: "contact" },
  countdown: { label: "Countdown", hint: "Counts down to a date", icon: "timer" },
  faq: { label: "FAQ", hint: "Questions that open on click", icon: "circle-help" },
};

export const BLOCK_ORDER: BlockType[] = ["link", "header", "text", "image", "grid", "divider", "social", "video", "contact", "vcard", "countdown", "faq"];

export function createBlock(type: BlockType): Block {
  const base = { id: uid("b"), visible: true };
  switch (type) {
    case "link":
      return { ...base, type, title: "New link", subtitle: "", url: "", leading: "none", icon: "link", thumbId: null, highlight: false, animation: "none", newTab: false, schedule: { from: "", until: "" } };
    case "header":
      return { ...base, type, text: "Section" };
    case "text":
      return { ...base, type, text: "Write something here.", align: "center", card: false };
    case "image":
      return { ...base, type, assetId: null, alt: "", caption: "", url: "", ratio: "auto" };
    case "grid":
      return { ...base, type, columns: 2, items: [] };
    case "divider":
      return { ...base, type, style: "line" };
    case "social":
      return { ...base, type, style: "plain", size: "md", items: [{ id: uid("s"), platform: "instagram", url: "" }, { id: uid("s"), platform: "youtube", url: "" }, { id: uid("s"), platform: "email", url: "" }] };
    case "video":
      return { ...base, type, url: "", title: "Watch the video", posterId: null };
    case "contact":
      return { ...base, type, kind: "email", value: "", label: "Email me", message: "" };
    case "vcard":
      return { ...base, type, label: "Save my contact", firstName: "", lastName: "", org: "", role: "", phone: "", email: "", website: "", address: "", note: "" };
    case "countdown": {
      const target = new Date(Date.now() + 14 * 86400000);
      target.setMinutes(0, 0, 0);
      return { ...base, type, title: "Launching in", target: target.toISOString(), doneText: "It's here!" };
    }
    case "faq":
      return { ...base, type, title: "", items: [{ id: uid("q"), q: "A question people ask", a: "A short, helpful answer." }] };
  }
}

export function createDoc(name = "Untitled page"): PageDoc {
  const now = Date.now();
  return starterDoc({
    version: DOC_VERSION,
    id: uid("p"),
    name,
    createdAt: now,
    updatedAt: now,
    profile: { ...DEFAULT_PROFILE, name: "Your name", handle: "@yourname", bio: "A line or two about who you are and what people will find here." },
    blocks: [
      { ...createBlock("link"), title: "My website", url: "https://example.com" } as Block,
      { ...createBlock("link"), title: "Latest project", url: "https://example.com/project" } as Block,
      createBlock("social"),
    ],
    stickers: [],
    theme: cloneTheme(DEFAULT_THEME),
    settings: { ...DEFAULT_SETTINGS },
    assets: {},
  });
}

/** A short label for a block in the editor's list. */
export function blockSummary(block: Block): string {
  switch (block.type) {
    case "link":
      return block.title || t("Untitled link");
    case "header":
      return block.text || t("Section header");
    case "text":
      return block.text.replace(/\s+/g, " ").slice(0, 60) || t("Text");
    case "image":
      return block.alt || block.caption || t("Image");
    case "grid":
      return plural(block.items.length, "{count} image", "{count} images");
    case "divider":
      return block.style === "space" ? t("Space") : t(`Divider (${block.style})`);
    case "social":
      return plural(block.items.length, "{count} icon", "{count} icons");
    case "video":
      return block.title || t("Video");
    case "contact":
      return block.label || t("Contact");
    case "vcard":
      return block.label || t("Save contact");
    case "countdown":
      return block.title || t("Countdown");
    case "faq":
      return block.title || plural(block.items.length, "{count} question", "{count} questions");
  }
}
