/** The document model for one link-in-bio page. Everything here is plain JSON. */
import type { PatternKind } from "./patterns";

/**
 * Version 1 is what the classic design writes. It has no stickers, patterns, name size or campaign tags.
 * normalizeDoc opens it as it is and fills in values that leave the page looking the same.
 */
export const DOC_VERSION = 2;

/** An image kept inside the document as a base64 data URL. */
export interface Asset {
  id: string;
  mime: "image/png" | "image/jpeg" | "image/webp" | "image/gif" | "image/svg+xml";
  dataUrl: string;
  width: number;
  height: number;
  name: string;
}

export const AVATAR_SHAPES = ["circle", "rounded", "square", "blob", "arch", "flower", "burst"] as const;
export type AvatarShape = (typeof AVATAR_SHAPES)[number];

export interface Profile {
  avatarId: string | null;
  avatarShape: AvatarShape;
  /** Pixels on the page. */
  avatarSize: number;
  avatarRing: boolean;
  name: string;
  handle: string;
  bio: string;
  verified: boolean;
}

export type LinkAnimation = "none" | "pulse" | "wiggle" | "glow" | "bounce";
export type LinkLeading = "none" | "icon" | "thumb";

export interface BlockBase {
  id: string;
  visible: boolean;
}

export interface Schedule {
  /** ISO timestamps (UTC). Empty string means "no limit". */
  from: string;
  until: string;
}

export interface LinkBlock extends BlockBase {
  type: "link";
  title: string;
  subtitle: string;
  url: string;
  leading: LinkLeading;
  icon: string;
  thumbId: string | null;
  highlight: boolean;
  animation: LinkAnimation;
  newTab: boolean;
  schedule: Schedule;
}

export interface HeaderBlock extends BlockBase {
  type: "header";
  text: string;
}

export interface TextBlock extends BlockBase {
  type: "text";
  text: string;
  align: "start" | "center" | "end";
  card: boolean;
}

export interface ImageBlock extends BlockBase {
  type: "image";
  assetId: string | null;
  alt: string;
  caption: string;
  url: string;
  ratio: "auto" | "square" | "wide" | "tall";
}

export interface GridItem {
  id: string;
  assetId: string | null;
  alt: string;
  url: string;
}

export interface GridBlock extends BlockBase {
  type: "grid";
  columns: 2 | 3;
  items: GridItem[];
}

export interface DividerBlock extends BlockBase {
  type: "divider";
  style: "line" | "dots" | "wave" | "space";
}

export interface SocialItem {
  id: string;
  platform: string;
  url: string;
}

export interface SocialBlock extends BlockBase {
  type: "social";
  style: "plain" | "filled" | "outline";
  size: "sm" | "md" | "lg";
  items: SocialItem[];
}

export interface VideoBlock extends BlockBase {
  type: "video";
  url: string;
  title: string;
  posterId: string | null;
}

export type ContactKind = "email" | "phone" | "sms" | "whatsapp" | "telegram" | "link";

export interface ContactBlock extends BlockBase {
  type: "contact";
  kind: ContactKind;
  /** An address, a number, a user name or a URL, depending on `kind`. */
  value: string;
  label: string;
  /** Optional subject (email) or prefilled message (SMS, WhatsApp). */
  message: string;
}

export interface VCardBlock extends BlockBase {
  type: "vcard";
  label: string;
  firstName: string;
  lastName: string;
  org: string;
  role: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  note: string;
}

export interface CountdownBlock extends BlockBase {
  type: "countdown";
  title: string;
  /** ISO timestamp (UTC). */
  target: string;
  doneText: string;
}

export interface FaqItem {
  id: string;
  q: string;
  a: string;
}

export interface FaqBlock extends BlockBase {
  type: "faq";
  title: string;
  items: FaqItem[];
}

export type Block =
  | LinkBlock
  | HeaderBlock
  | TextBlock
  | ImageBlock
  | GridBlock
  | DividerBlock
  | SocialBlock
  | VideoBlock
  | ContactBlock
  | VCardBlock
  | CountdownBlock
  | FaqBlock;

export type BlockType = Block["type"];

/** Where on its part of the page a sticker is fixed: at the start, in the middle or at the end. */
export type Pin = 0 | 0.5 | 1;

export interface Sticker {
  id: string;
  /** A drawing from the set (stickers.ts), or null for the visitor's own picture. */
  art: string | null;
  assetId: string | null;
  /** The part of the page it sticks to and moves with: "profile" or the id of a block. */
  on: string;
  h: Pin;
  v: Pin;
  /** Pixels from the pin to the middle of the sticker. */
  x: number;
  y: number;
  size: number;
  /** Degrees. */
  turn: number;
  flip: boolean;
  /** Behind the texts and buttons instead of in front of them. */
  behind: boolean;
  /** Hex, or "" for the colours it was drawn in. */
  colour: string;
  second: string;
  /** The word on a word sticker. */
  text: string;
  /** Without the white edge. */
  bare: boolean;
}

export interface Background {
  type: "color" | "gradient" | "pattern" | "image";
  /** The plain colour, and the ground of a pattern. */
  color: string;
  pattern: { kind: PatternKind; ink: string; size: number };
  gradient: { kind: "linear" | "radial"; angle: number; from: string; via: string | null; to: string };
  imageId: string | null;
  overlay: string;
  /** 0 to 100. */
  overlayOpacity: number;
  /** Pixels of blur on the background image. */
  blur: number;
  /** A sheet in the plain colour between the background and the page, so that texts stand on something calm. */
  sheet: boolean;
}

export const BUTTON_STYLES = ["fill", "outline", "soft", "shadow", "sticker"] as const;
export type ButtonStyle = (typeof BUTTON_STYLES)[number];
export const BUTTON_SHAPES = ["pill", "rounded", "square", "leaf", "bubble", "wobble"] as const;
export type ButtonShape = (typeof BUTTON_SHAPES)[number];

export interface Theme {
  /** The preset this theme started from. Only informational. */
  preset: string;
  background: Background;
  colors: {
    text: string;
    accent: string;
    buttonBg: string;
    buttonText: string;
    /** Colour of the hard shadow in the "shadow" button style. */
    shadow: string;
  };
  button: { style: ButtonStyle; shape: ButtonShape };
  /** `scale` is the size of the name, in sizes of the running text. */
  fonts: { heading: string; body: string; size: "sm" | "md" | "lg"; scale: number };
  spacing: { gap: number; width: number; padding: number };
  animation: { entrance: "none" | "fade" | "rise" | "pop"; hover: "none" | "lift" | "grow" | "tilt" };
  /** The page comes from the classic design and keeps its small sizes and quiet cards until it gets another look. */
  classic?: true;
}

/** Tags on web links that tell the statistics of the linked site where a visitor came from. */
export interface Campaign {
  on: boolean;
  source: string;
  medium: string;
  name: string;
  /** Also say which button was pressed. */
  each: boolean;
}

export interface PageSettings {
  title: string;
  description: string;
  /** Where the page will live. Used for the canonical link, Open Graph and the QR code. */
  url: string;
  faviconId: string | null;
  socialImageId: string | null;
  lang: string;
  dir: "ltr" | "rtl";
  noindex: boolean;
  footer: string;
  campaign: Campaign;
}

export interface PageDoc {
  version: number;
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  profile: Profile;
  blocks: Block[];
  stickers: Sticker[];
  theme: Theme;
  settings: PageSettings;
  assets: Record<string, Asset>;
}

export interface DocMeta {
  id: string;
  name: string;
  updatedAt: number;
  blocks: number;
  accent: string;
}
