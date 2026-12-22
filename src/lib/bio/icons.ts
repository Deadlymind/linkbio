/**
 * Icons that can be placed on a page.
 *
 * Every glyph comes from Lucide (https://lucide.dev, ISC licence) and is written into the page
 * as inline SVG. Lucide has no brand logos, and LinkBio ships none either: a social network is
 * represented by a generic glyph (a camera, a play button, a briefcase) plus its name as the
 * accessible label.
 */
import {
  AtSign, AudioLines, Baby, BadgeCheck, Bike, Bookmark, BookOpen, Briefcase, Brush, CalendarDays, Camera, Check,
  ChevronDown, CircleHelp, CirclePlay, Clapperboard, Clock, Cloud, CodeXml, Coffee, Contact, CreditCard, Croissant,
  Disc3, Dog, Download, Drum, Dumbbell, Earth, ExternalLink, FileText, Film, Flame, Flower2, Gamepad2, Ghost, Gift,
  Globe, GraduationCap, Guitar, Hammer, HandCoins, HandHeart, Handshake, Hash, Headphones, Heart, House, Image,
  Landmark, Languages, Leaf, Lightbulb, Link2, Mail, MailOpen, MapPin, Megaphone, MessageCircle, MessageSquareText,
  MessagesSquare, Mic, MicVocal, MonitorPlay, Mountain, Music, Newspaper, Package, Palette, PartyPopper, PawPrint,
  Pencil, PenLine, Percent, Phone, Piano, Pin, Plane, Play, Podcast, Popcorn, Radio, Rocket, Rss, Salad, Scale,
  Scissors, Send, Share2, Shirt, ShoppingBag, ShoppingCart, Smile, Soup, Sparkles, Star, Stethoscope, Store, Tag,
  Terminal, ThumbsUp, Ticket, Timer, Trophy, Truck, Tv, User, UserPlus, Users, Utensils, Video, Wallet, Wine,
  Wrench, Zap,
} from "lucide";

type IconNode = [tag: string, attrs: Record<string, string | number | undefined>][];

const NODES: Record<string, IconNode> = {
  globe: Globe, link: Link2, "external-link": ExternalLink, mail: Mail, "mail-open": MailOpen, phone: Phone,
  "message-circle": MessageCircle, "message-square": MessageSquareText, messages: MessagesSquare, send: Send,
  "at-sign": AtSign, hash: Hash, megaphone: Megaphone, share: Share2, rss: Rss, camera: Camera, image: Image,
  play: Play, "circle-play": CirclePlay, video: Video, film: Film, clapperboard: Clapperboard, tv: Tv,
  "monitor-play": MonitorPlay, music: Music, "audio-lines": AudioLines, headphones: Headphones, mic: Mic,
  "mic-vocal": MicVocal, podcast: Podcast, radio: Radio, disc: Disc3, guitar: Guitar, piano: Piano, drum: Drum,
  ticket: Ticket, gamepad: Gamepad2, ghost: Ghost, "shopping-bag": ShoppingBag, "shopping-cart": ShoppingCart,
  store: Store, tag: Tag, percent: Percent, gift: Gift, package: Package, truck: Truck, "credit-card": CreditCard,
  wallet: Wallet, "hand-coins": HandCoins, "hand-heart": HandHeart, heart: Heart, star: Star, sparkles: Sparkles,
  zap: Zap, flame: Flame, rocket: Rocket, trophy: Trophy, "party-popper": PartyPopper, lightbulb: Lightbulb,
  coffee: Coffee, utensils: Utensils, soup: Soup, salad: Salad, croissant: Croissant, wine: Wine, popcorn: Popcorn,
  calendar: CalendarDays, clock: Clock, timer: Timer, "map-pin": MapPin, pin: Pin, house: House, landmark: Landmark,
  plane: Plane, mountain: Mountain, bike: Bike, dumbbell: Dumbbell, leaf: Leaf, flower: Flower2, dog: Dog,
  "paw-print": PawPrint, baby: Baby, smile: Smile, "book-open": BookOpen, bookmark: Bookmark, newspaper: Newspaper,
  "pen-line": PenLine, pencil: Pencil, "file-text": FileText, download: Download, "graduation-cap": GraduationCap,
  languages: Languages, code: CodeXml, terminal: Terminal, briefcase: Briefcase, handshake: Handshake,
  palette: Palette, brush: Brush, scissors: Scissors, shirt: Shirt, wrench: Wrench, hammer: Hammer,
  stethoscope: Stethoscope, scale: Scale, user: User, users: Users, "user-plus": UserPlus, contact: Contact,
  cloud: Cloud, earth: Earth, "thumbs-up": ThumbsUp, "circle-help": CircleHelp,
  // Used by the renderer itself.
  "badge-check": BadgeCheck, "chevron-down": ChevronDown, check: Check,
};

/** Icons offered in the picker, grouped. */
export const ICON_GROUPS: { label: string; icons: string[] }[] = [
  { label: "Web and contact", icons: ["globe", "link", "external-link", "mail", "mail-open", "phone", "message-circle", "message-square", "messages", "send", "at-sign", "hash", "megaphone", "share", "rss", "contact", "user", "users", "user-plus"] },
  { label: "Media", icons: ["camera", "image", "play", "circle-play", "video", "film", "clapperboard", "tv", "monitor-play", "music", "audio-lines", "headphones", "mic", "mic-vocal", "podcast", "radio", "disc", "guitar", "piano", "drum", "ticket", "gamepad", "ghost"] },
  { label: "Shop and money", icons: ["shopping-bag", "shopping-cart", "store", "tag", "percent", "gift", "package", "truck", "credit-card", "wallet", "hand-coins", "hand-heart"] },
  { label: "Food and places", icons: ["coffee", "utensils", "soup", "salad", "croissant", "wine", "popcorn", "calendar", "clock", "timer", "map-pin", "pin", "house", "landmark", "plane", "mountain"] },
  { label: "Work and study", icons: ["briefcase", "handshake", "code", "terminal", "palette", "brush", "pen-line", "pencil", "file-text", "download", "book-open", "bookmark", "newspaper", "graduation-cap", "languages", "scissors", "shirt", "wrench", "hammer", "stethoscope", "scale"] },
  { label: "Life", icons: ["heart", "star", "sparkles", "zap", "flame", "rocket", "trophy", "party-popper", "lightbulb", "smile", "bike", "dumbbell", "leaf", "flower", "dog", "paw-print", "baby", "cloud", "earth", "thumbs-up", "circle-help"] },
];

export function isIcon(name: unknown): name is string {
  return typeof name === "string" && Object.prototype.hasOwnProperty.call(NODES, name);
}

const escAttr = (v: string | number) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The inner shapes of an icon, as an SVG string. */
function shapes(name: string): string {
  const node = NODES[isIcon(name) ? name : "link"];
  return node
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .filter(([k, v]) => v !== undefined && k !== "key")
        .map(([k, v]) => ` ${k}="${escAttr(v as string | number)}"`)
        .join("");
      return `<${tag}${a}/>`;
    })
    .join("");
}

/** A complete inline `<svg>` for the icon. It is decorative: the label comes from nearby text. */
export function iconSvg(name: string, opts: { size?: number; className?: string; stroke?: number } = {}): string {
  const size = opts.size ?? 20;
  const cls = opts.className ? ` class="${escAttr(opts.className)}"` : "";
  return `<svg${cls} xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${opts.stroke ?? 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shapes(name)}</svg>`;
}

export interface Platform {
  id: string;
  label: string;
  icon: string;
  /** Host names that identify the platform when a link is pasted. */
  hosts: string[];
  placeholder: string;
}

/** Social destinations. The glyphs are generic on purpose: no brand marks are bundled. */
export const PLATFORMS: Platform[] = [
  { id: "instagram", label: "Instagram", icon: "camera", hosts: ["instagram.com"], placeholder: "https://instagram.com/yourname" },
  { id: "tiktok", label: "TikTok", icon: "clapperboard", hosts: ["tiktok.com"], placeholder: "https://tiktok.com/@yourname" },
  { id: "youtube", label: "YouTube", icon: "circle-play", hosts: ["youtube.com", "youtu.be"], placeholder: "https://youtube.com/@yourname" },
  { id: "x", label: "X", icon: "message-square", hosts: ["x.com", "twitter.com"], placeholder: "https://x.com/yourname" },
  { id: "threads", label: "Threads", icon: "at-sign", hosts: ["threads.net", "threads.com"], placeholder: "https://threads.net/@yourname" },
  { id: "bluesky", label: "Bluesky", icon: "cloud", hosts: ["bsky.app"], placeholder: "https://bsky.app/profile/yourname" },
  { id: "mastodon", label: "Mastodon", icon: "earth", hosts: ["mastodon.social"], placeholder: "https://mastodon.social/@yourname" },
  { id: "facebook", label: "Facebook", icon: "thumbs-up", hosts: ["facebook.com", "fb.com"], placeholder: "https://facebook.com/yourpage" },
  { id: "linkedin", label: "LinkedIn", icon: "briefcase", hosts: ["linkedin.com"], placeholder: "https://linkedin.com/in/yourname" },
  { id: "github", label: "GitHub", icon: "code", hosts: ["github.com"], placeholder: "https://github.com/yourname" },
  { id: "twitch", label: "Twitch", icon: "monitor-play", hosts: ["twitch.tv"], placeholder: "https://twitch.tv/yourname" },
  { id: "discord", label: "Discord", icon: "gamepad", hosts: ["discord.gg", "discord.com"], placeholder: "https://discord.gg/invite" },
  { id: "spotify", label: "Spotify", icon: "headphones", hosts: ["spotify.com", "open.spotify.com"], placeholder: "https://open.spotify.com/artist/…" },
  { id: "apple-music", label: "Apple Music", icon: "music", hosts: ["music.apple.com"], placeholder: "https://music.apple.com/…" },
  { id: "soundcloud", label: "SoundCloud", icon: "audio-lines", hosts: ["soundcloud.com"], placeholder: "https://soundcloud.com/yourname" },
  { id: "bandcamp", label: "Bandcamp", icon: "disc", hosts: ["bandcamp.com"], placeholder: "https://yourname.bandcamp.com" },
  { id: "pinterest", label: "Pinterest", icon: "pin", hosts: ["pinterest.com", "pin.it"], placeholder: "https://pinterest.com/yourname" },
  { id: "snapchat", label: "Snapchat", icon: "ghost", hosts: ["snapchat.com"], placeholder: "https://snapchat.com/add/yourname" },
  { id: "whatsapp", label: "WhatsApp", icon: "message-circle", hosts: ["wa.me", "whatsapp.com"], placeholder: "https://wa.me/15551234567" },
  { id: "telegram", label: "Telegram", icon: "send", hosts: ["t.me", "telegram.me"], placeholder: "https://t.me/yourname" },
  { id: "patreon", label: "Patreon", icon: "hand-heart", hosts: ["patreon.com"], placeholder: "https://patreon.com/yourname" },
  { id: "tips", label: "Tip jar", icon: "coffee", hosts: ["ko-fi.com", "buymeacoffee.com"], placeholder: "https://ko-fi.com/yourname" },
  { id: "dribbble", label: "Dribbble", icon: "palette", hosts: ["dribbble.com"], placeholder: "https://dribbble.com/yourname" },
  { id: "behance", label: "Behance", icon: "brush", hosts: ["behance.net"], placeholder: "https://behance.net/yourname" },
  { id: "medium", label: "Medium", icon: "pen-line", hosts: ["medium.com"], placeholder: "https://medium.com/@yourname" },
  { id: "substack", label: "Substack", icon: "newspaper", hosts: ["substack.com"], placeholder: "https://yourname.substack.com" },
  { id: "podcast", label: "Podcast", icon: "podcast", hosts: ["podcasts.apple.com"], placeholder: "https://example.com/podcast" },
  { id: "shop", label: "Shop", icon: "shopping-bag", hosts: ["etsy.com"], placeholder: "https://example.com/shop" },
  { id: "email", label: "Email", icon: "mail", hosts: [], placeholder: "you@example.com" },
  { id: "phone", label: "Phone", icon: "phone", hosts: [], placeholder: "+1 555 123 4567" },
  { id: "maps", label: "Location", icon: "map-pin", hosts: ["maps.app.goo.gl", "maps.apple.com"], placeholder: "https://maps.example.com/…" },
  { id: "rss", label: "RSS feed", icon: "rss", hosts: [], placeholder: "https://example.com/feed.xml" },
  { id: "website", label: "Website", icon: "globe", hosts: [], placeholder: "https://example.com" },
];

const PLATFORM_BY_ID = new Map(PLATFORMS.map((p) => [p.id, p]));

export function getPlatform(id: string): Platform {
  return PLATFORM_BY_ID.get(id) ?? PLATFORM_BY_ID.get("website")!;
}

export function isPlatform(id: unknown): id is string {
  return typeof id === "string" && PLATFORM_BY_ID.has(id);
}

/** Guesses the platform from a pasted link, so the right glyph and label appear by themselves. */
export function detectPlatform(href: string): string | null {
  if (/^mailto:/i.test(href)) return "email";
  if (/^(tel|sms):/i.test(href)) return "phone";
  let host: string;
  try {
    host = new URL(href).hostname.replace(/^(www|m|mobile)\./, "");
  } catch {
    return null;
  }
  for (const p of PLATFORMS) {
    if (p.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return p.id;
  }
  return null;
}
