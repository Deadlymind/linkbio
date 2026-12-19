/** The document model for one link-in-bio page. Everything here is plain JSON. */

export const DOC_VERSION = 1;

/** An image kept inside the document as a base64 data URL. */
export interface Asset {
  id: string;
  mime: "image/png" | "image/jpeg" | "image/webp" | "image/gif" | "image/svg+xml";
  dataUrl: string;
  width: number;
  height: number;
  name: string;
}

export type AvatarShape = "circle" | "rounded" | "square" | "blob";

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

export interface Background {
  type: "color" | "gradient" | "image";
  color: string;
  gradient: { kind: "linear" | "radial"; angle: number; from: string; via: string | null; to: string };
  imageId: string | null;
  overlay: string;
  /** 0 to 100. */
  overlayOpacity: number;
  /** Pixels of blur on the background image. */
  blur: number;
}

export type ButtonStyle = "fill" | "outline" | "soft" | "shadow";
export type ButtonShape = "pill" | "rounded" | "square";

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
  fonts: { heading: string; body: string; size: "sm" | "md" | "lg" };
  spacing: { gap: number; width: number; padding: number };
  animation: { entrance: "none" | "fade" | "rise" | "pop"; hover: "none" | "lift" | "grow" | "tilt" };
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
}

export interface PageDoc {
  version: number;
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  profile: Profile;
  blocks: Block[];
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
