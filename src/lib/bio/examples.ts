import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from "./defaults";
import { starterDoc } from "./starter";
import { svgAsset } from "./images";
import { normalizeDoc } from "./normalize";
import { cloneTheme, getPreset } from "./themes";
import { DOC_VERSION } from "./types";
import type { Asset, Block, PageDoc, Theme } from "./types";

/**
 * Starter pages. Every person, business, product and address in them is made up, the links
 * point at example.com, and the artwork is drawn right here as SVG.
 */

export interface Example {
  id: string;
  name: string;
  kind: string;
  blurb: string;
  build: () => PageDoc;
}

const svg = (w: number, h: number, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${inner}</svg>`;

const grad = (id: string, a: string, b: string, vertical = false) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;

/** A friendly faceless portrait. */
function portrait(a: string, b: string, skin: string, hair: string, top: string, hairPath: string): string {
  return svg(
    240,
    240,
    grad("g", a, b) +
      `<rect width="240" height="240" fill="url(#g)"/>` +
      `<path d="M38 240c6-52 36-78 82-78s76 26 82 78z" fill="${top}"/>` +
      `<rect x="104" y="138" width="32" height="34" rx="14" fill="${skin}"/>` +
      `<ellipse cx="120" cy="104" rx="42" ry="48" fill="${skin}"/>` +
      `<path d="${hairPath}" fill="${hair}"/>`,
  );
}

const HAIR_LONG = "M72 118c-10-52 14-84 50-84s60 30 48 86c-4-30-14-46-26-54-18 12-48 16-62 12-6 10-8 24-10 40z";
const HAIR_CURLY = "M70 108c-14-12-8-34 6-40 0-18 18-30 34-24 12-12 36-8 42 8 16 2 26 20 18 34 6 10 2 22-6 26-2-22-10-36-22-44-20 8-42 8-56 4-8 8-12 20-16 36z";

/** A soft landscape for photo tiles. */
function scene(sky1: string, sky2: string, sun: string, far: string, near: string, sunX = 150): string {
  return svg(
    400,
    400,
    grad("s", sky1, sky2, true) +
      `<rect width="400" height="400" fill="url(#s)"/>` +
      `<circle cx="${sunX}" cy="170" r="54" fill="${sun}"/>` +
      `<path d="M0 270c60-50 110-60 170-20s120 30 230-30v180H0z" fill="${far}"/>` +
      `<path d="M0 330c80-40 150-30 220 0s120 10 180-20v90H0z" fill="${near}"/>`,
  );
}

/** A ceramics tile: a pot on a shelf. */
function pot(bg: string, body: string, band: string, shape: 0 | 1 | 2): string {
  const shapes = [
    `<path d="M150 120h100c-6 34 44 70 44 130 0 50-40 80-94 80s-94-30-94-80c0-60 50-96 44-130z" fill="${body}"/><path d="M112 232h176v22H112z" fill="${band}"/>`,
    `<path d="M130 150h140l-22 170a12 12 0 0 1-12 10h-72a12 12 0 0 1-12-10z" fill="${body}"/><path d="M134 186h132l-3 22H137z" fill="${band}"/><path d="M270 180c44 0 44 70 0 76" fill="none" stroke="${body}" stroke-width="16" stroke-linecap="round"/>`,
    `<ellipse cx="200" cy="270" rx="120" ry="56" fill="${body}"/><ellipse cx="200" cy="250" rx="120" ry="36" fill="${band}"/><ellipse cx="200" cy="250" rx="96" ry="24" fill="${bg}" opacity=".55"/>`,
  ];
  return svg(400, 400, `<rect width="400" height="400" fill="${bg}"/><rect y="328" width="400" height="72" fill="#000" opacity=".08"/>${shapes[shape]}`);
}

/** A record sleeve with concentric rings. */
function sleeve(a: string, b: string, ring: string): string {
  let rings = "";
  for (let r = 40; r <= 280; r += 40) rings += `<circle cx="300" cy="100" r="${r}" fill="none" stroke="${ring}" stroke-width="10" opacity="${(0.9 - r / 400).toFixed(2)}"/>`;
  return svg(400, 400, grad("v", a, b) + `<rect width="400" height="400" fill="url(#v)"/>${rings}`);
}

/** A plate of food seen from above. */
function plate(cloth: string, food1: string, food2: string): string {
  return svg(
    800,
    450,
    `<rect width="800" height="450" fill="${cloth}"/>` +
      `<circle cx="400" cy="225" r="170" fill="#fbf6ea"/><circle cx="400" cy="225" r="128" fill="#f1e8d2"/>` +
      `<path d="M320 230c0-50 40-80 86-76s78 40 70 84-44 62-88 58-68-26-68-66z" fill="${food1}"/>` +
      `<circle cx="372" cy="210" r="16" fill="${food2}"/><circle cx="426" cy="246" r="14" fill="${food2}"/><circle cx="420" cy="196" r="10" fill="#4f7a3a"/><circle cx="384" cy="256" r="9" fill="#4f7a3a"/>` +
      `<rect x="640" y="90" width="12" height="270" rx="6" fill="#c9c2b2"/><rect x="140" y="90" width="12" height="270" rx="6" fill="#c9c2b2"/><path d="M128 90v70a18 18 0 0 0 36 0V90" fill="none" stroke="#c9c2b2" stroke-width="8"/>`,
  );
}

interface Draft {
  name: string;
  theme: string;
  themeTweak?: (t: Theme) => void;
  profile: Partial<PageDoc["profile"]>;
  settings?: Partial<PageDoc["settings"]>;
  assets: Asset[];
  /** Loosely typed on purpose: `normalizeDoc` checks and completes every block. */
  blocks: Record<string, unknown>[];
}

function build(id: string, d: Draft): PageDoc {
  const theme = cloneTheme(getPreset(d.theme)!.theme);
  d.themeTweak?.(theme);
  const now = Date.now();
  let n = 0;
  const withIds = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(withIds);
    if (value && typeof value === "object") {
      const o = value as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(o)) out[k] = k === "items" ? (o[k] as unknown[]).map((it) => ({ id: `${id}i${++n}`, ...(it as object) })) : o[k];
      return out;
    }
    return value;
  };
  return starterDoc(normalizeDoc({
    version: DOC_VERSION,
    id,
    name: d.name,
    createdAt: now,
    updatedAt: now,
    profile: { ...DEFAULT_PROFILE, ...d.profile },
    blocks: d.blocks.map((b, i) => ({ id: `${id}b${i + 1}`, visible: true, ...(withIds(b) as object) })),
    theme,
    settings: { ...DEFAULT_SETTINGS, ...d.settings },
    assets: Object.fromEntries(d.assets.map((a) => [a.id, a])),
  }), true);
}

const link = (title: string, url: string, extra: Partial<Extract<Block, { type: "link" }>> = {}) => ({
  type: "link" as const,
  title,
  subtitle: "",
  url,
  leading: "none" as const,
  icon: "link",
  thumbId: null,
  highlight: false,
  animation: "none" as const,
  newTab: false,
  schedule: { from: "", until: "" },
  ...extra,
});

const inDays = (days: number, hour = 18) => {
  const d = new Date(Date.now() + days * 86400000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const EXAMPLES: Example[] = [
  {
    id: "creator",
    name: "Creator",
    kind: "Travel and photo creator",
    blurb: "Highlighted new video, photo grid, newsletter and social icons",
    build: () =>
      build("ex-creator", {
        name: "Mira Solano (creator)",
        theme: "sorbet",
        profile: { name: "Mira Solano", handle: "@mirasolano", bio: "Slow travel, film cameras and far too much coffee.\nNew video every other Friday.", avatarId: "cr-av", verified: true },
        settings: { title: "Mira Solano · links", description: "Videos, presets and the newsletter from travel photographer Mira Solano.", footer: "© Mira Solano" },
        assets: [
          svgAsset("cr-av", portrait("#ffb86b", "#ff5d8f", "#f2c9a5", "#4a2536", "#ffffff", HAIR_LONG), 240, 240, "mira-portrait"),
          svgAsset("cr-1", scene("#ffd9a0", "#ff8f8f", "#fff3c4", "#b3546e", "#5b2a4a"), 400, 400, "lisbon-dusk"),
          svgAsset("cr-2", scene("#a8e0ff", "#f6f1c8", "#ffffff", "#5aa58f", "#2f6b5e", 270), 400, 400, "coast-morning"),
          svgAsset("cr-3", scene("#2b2350", "#c2548a", "#ffd27d", "#3a2a5c", "#1c1532", 200), 400, 400, "desert-night"),
        ],
        blocks: [
          link("New video: 48 hours in Lisbon", "https://example.com/videos/lisbon", { highlight: true, animation: "pulse", leading: "icon", icon: "circle-play", subtitle: "Out now · 14 minutes" }),
          link("Film presets, volume 3", "https://example.com/shop/presets", { leading: "icon", icon: "shopping-bag" }),
          link("The Friday postcard (newsletter)", "https://example.com/newsletter", { leading: "icon", icon: "mail-open" }),
          { type: "header", text: "Latest frames" },
          {
            type: "grid",
            columns: 3,
            items: [
              { assetId: "cr-1", alt: "Pink dusk over rooftops", url: "https://example.com/photos/lisbon" },
              { assetId: "cr-2", alt: "A green coastline in morning light", url: "https://example.com/photos/coast" },
              { assetId: "cr-3", alt: "A desert under a purple night sky", url: "https://example.com/photos/desert" },
            ],
          },
          { type: "video", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", title: "Watch the channel trailer", posterId: "cr-1" },
          {
            type: "social",
            style: "filled",
            size: "md",
            items: [
              { platform: "instagram", url: "https://instagram.com/example" },
              { platform: "youtube", url: "https://youtube.com/@example" },
              { platform: "tiktok", url: "https://tiktok.com/@example" },
              { platform: "email", url: "hello@example.com" },
            ],
          },
        ],
      }),
  },
  {
    id: "shop",
    name: "Shop",
    kind: "Small ceramics studio",
    blurb: "Collection button, drop countdown, product grid and shipping FAQ",
    build: () =>
      build("ex-shop", {
        name: "Kiln & Clay (shop)",
        theme: "terracotta",
        profile: { name: "Kiln & Clay", handle: "Small-batch ceramics", bio: "Mugs, bowls and vases thrown by hand in a two-person studio.", avatarId: "sh-av", avatarShape: "rounded" },
        settings: { title: "Kiln & Clay · handmade ceramics", description: "Shop small-batch mugs, bowls and vases from the Kiln & Clay studio." },
        assets: [
          svgAsset("sh-av", pot("#a8431c", "#fff4e8", "#f0c9a0", 0), 400, 400, "kiln-and-clay-mark"),
          svgAsset("sh-1", pot("#ecd3b4", "#a8431c", "#43200f", 1), 400, 400, "speckled-mug"),
          svgAsset("sh-2", pot("#d9e2d0", "#5d7a5a", "#f3ecd8", 0), 400, 400, "sage-vase"),
          svgAsset("sh-3", pot("#f3dfc9", "#43200f", "#d98a4e", 2), 400, 400, "serving-bowl"),
          svgAsset("sh-4", pot("#e3c9c0", "#c2664a", "#fff4e8", 1), 400, 400, "blush-mug"),
        ],
        blocks: [
          link("Shop the autumn collection", "https://example.com/collections/autumn", { highlight: true, leading: "icon", icon: "shopping-bag" }),
          { type: "countdown", title: "Next kiln drop", target: inDays(9), doneText: "The drop is live!" },
          {
            type: "grid",
            columns: 2,
            items: [
              { assetId: "sh-1", alt: "Speckled clay mug", url: "https://example.com/products/speckled-mug" },
              { assetId: "sh-2", alt: "Sage green vase", url: "https://example.com/products/sage-vase" },
              { assetId: "sh-3", alt: "Wide serving bowl", url: "https://example.com/products/serving-bowl" },
              { assetId: "sh-4", alt: "Blush pink mug", url: "https://example.com/products/blush-mug" },
            ],
          },
          link("Gift cards", "https://example.com/gift-cards", { leading: "icon", icon: "gift" }),
          link("How to care for your pieces", "https://example.com/care", { leading: "icon", icon: "book-open" }),
          {
            type: "faq",
            title: "Good to know",
            items: [
              { q: "How long does delivery take?", a: "Orders are packed within two working days. Delivery usually takes three to five days after that." },
              { q: "Are the pieces dishwasher safe?", a: "Yes. Everything is glazed and fired for everyday use, including the dishwasher and microwave." },
              { q: "Something arrived broken. What now?", a: "Send a photo within a week of delivery and a replacement goes out free of charge." },
            ],
          },
          { type: "contact", kind: "email", value: "studio@example.com", label: "Email the studio", message: "A question about my order" },
          { type: "social", style: "plain", size: "md", items: [{ platform: "instagram", url: "https://instagram.com/example" }, { platform: "pinterest", url: "https://pinterest.com/example" }] },
        ],
      }),
  },
  {
    id: "musician",
    name: "Musician",
    kind: "Indie band",
    blurb: "New single, tour dates as buttons, video and booking contact",
    build: () =>
      build("ex-musician", {
        name: "Nova Harbor (musician)",
        theme: "midnight",
        profile: { name: "Nova Harbor", handle: "Dream pop from the north coast", bio: "New single “Tidewater” is out now.", avatarId: "mu-av", avatarShape: "blob" },
        settings: { title: "Nova Harbor · music and tour dates", description: "Listen to Tidewater, the new single from Nova Harbor, and find tour dates." },
        assets: [
          svgAsset("mu-av", sleeve("#3b2f8f", "#0d1326", "#9aa8ff"), 400, 400, "tidewater-cover"),
          svgAsset("mu-1", sleeve("#1b1140", "#6a3fa0", "#ffd1f0"), 400, 400, "live-session"),
        ],
        blocks: [
          link("Listen: Tidewater", "https://example.com/tidewater", { highlight: true, animation: "glow", leading: "thumb", thumbId: "mu-av", subtitle: "New single · all platforms" }),
          link("Vinyl and merch", "https://example.com/store", { leading: "icon", icon: "disc" }),
          { type: "header", text: "On tour" },
          link("Rotterdam · The Annex", "https://example.com/tickets/rotterdam", { leading: "icon", icon: "ticket", subtitle: "12 March · doors 19:30" }),
          link("Hamburg · Kleiner Saal", "https://example.com/tickets/hamburg", { leading: "icon", icon: "ticket", subtitle: "14 March · doors 20:00" }),
          link("Copenhagen · Loft 9", "https://example.com/tickets/copenhagen", { leading: "icon", icon: "ticket", subtitle: "17 March · few tickets left" }),
          { type: "video", url: "https://vimeo.com/76979871", title: "Tidewater (live session)", posterId: "mu-1" },
          { type: "contact", kind: "email", value: "booking@example.com", label: "Booking and press", message: "Booking request" },
          {
            type: "social",
            style: "outline",
            size: "md",
            items: [
              { platform: "spotify", url: "https://open.spotify.com/artist/example" },
              { platform: "apple-music", url: "https://music.apple.com/artist/example" },
              { platform: "bandcamp", url: "https://example.bandcamp.com" },
              { platform: "instagram", url: "https://instagram.com/example" },
            ],
          },
        ],
      }),
  },
  {
    id: "freelancer",
    name: "Freelancer",
    kind: "Independent brand designer",
    blurb: "Intro card, portfolio, call booking, vCard and client FAQ",
    build: () =>
      build("ex-freelancer", {
        name: "Dara Whitfield (freelancer)",
        theme: "ink",
        themeTweak: (t) => {
          t.colors.accent = "#2747d8";
          t.fonts.heading = "space-grotesk";
        },
        profile: { name: "Dara Whitfield", handle: "Brand designer for small teams", bio: "Identities, packaging and websites that feel like you.", avatarId: "fr-av", avatarShape: "circle" },
        settings: { title: "Dara Whitfield · brand designer", description: "Portfolio, availability and contact details for brand designer Dara Whitfield." },
        assets: [svgAsset("fr-av", portrait("#dfe6ff", "#9fb0ff", "#c99272", "#1c1c1c", "#2747d8", HAIR_CURLY), 240, 240, "dara-portrait")],
        blocks: [
          { type: "text", text: "Booking projects from May. I take on two clients at a time, so every project gets my full attention.", align: "center", card: true },
          link("Book a 20-minute intro call", "https://example.com/call", { highlight: true, leading: "icon", icon: "calendar" }),
          link("Portfolio", "https://example.com/work", { leading: "icon", icon: "palette" }),
          link("Services and pricing (PDF)", "https://example.com/services.pdf", { leading: "icon", icon: "file-text" }),
          { type: "vcard", label: "Save my contact", firstName: "Dara", lastName: "Whitfield", org: "Whitfield Studio", role: "Brand designer", phone: "+1 555 0142", email: "dara@example.com", website: "https://example.com", address: "", note: "Brand identities, packaging and websites." },
          { type: "contact", kind: "email", value: "dara@example.com", label: "Email me", message: "Project enquiry" },
          {
            type: "faq",
            title: "Before you write",
            items: [
              { q: "What does a typical project cost?", a: "Most identity projects land between 4,000 and 9,000. You get a fixed quote after the intro call." },
              { q: "How long does it take?", a: "Four to six weeks for an identity, eight to ten with a website." },
              { q: "Do you work with agencies?", a: "Yes, as a white-label partner for a few studios each year." },
            ],
          },
          { type: "social", style: "plain", size: "md", items: [{ platform: "linkedin", url: "https://linkedin.com/in/example" }, { platform: "dribbble", url: "https://dribbble.com/example" }, { platform: "instagram", url: "https://instagram.com/example" }] },
        ],
      }),
  },
  {
    id: "restaurant",
    name: "Restaurant",
    kind: "Neighbourhood trattoria",
    blurb: "Menu and booking buttons, opening hours, call and directions",
    build: () =>
      build("ex-restaurant", {
        name: "Olivo Trattoria (restaurant)",
        theme: "moss",
        profile: { name: "Olivo Trattoria", handle: "Handmade pasta · wood oven", bio: "A small kitchen on Marrow Lane.\nOpen Tuesday to Sunday.", avatarId: "re-av", avatarShape: "circle" },
        settings: { title: "Olivo Trattoria · menu and bookings", description: "See the menu, book a table or find directions to Olivo Trattoria." },
        assets: [
          svgAsset(
            "re-av",
            svg(240, 240, `<rect width="240" height="240" fill="#f2ecd9"/><path d="M60 180c40-20 80-70 120-120" fill="none" stroke="#1f3a2c" stroke-width="8" stroke-linecap="round"/><ellipse cx="96" cy="118" rx="28" ry="13" transform="rotate(-38 96 118)" fill="#5d7a3a"/><ellipse cx="150" cy="118" rx="28" ry="13" transform="rotate(28 150 118)" fill="#5d7a3a"/><ellipse cx="124" cy="84" rx="26" ry="12" transform="rotate(-50 124 84)" fill="#7f9a4a"/><circle cx="112" cy="152" r="15" fill="#1f3a2c"/><circle cx="168" cy="84" r="12" fill="#1f3a2c"/>`),
            240,
            240,
            "olivo-mark",
          ),
          svgAsset("re-1", plate("#2c4a3a", "#d9a441", "#b23a2a"), 800, 450, "pasta-plate"),
        ],
        blocks: [
          link("Book a table", "https://example.com/book", { highlight: true, leading: "icon", icon: "calendar" }),
          link("See the menu", "https://example.com/menu", { leading: "icon", icon: "utensils" }),
          { type: "image", assetId: "re-1", alt: "A plate of pasta with tomatoes and basil on a green tablecloth", caption: "This week: pappardelle with slow-cooked ragù", url: "", ratio: "wide" },
          { type: "text", text: "Tuesday to Friday · 17:00 to 23:00\nSaturday and Sunday · 12:00 to 23:00\nMonday · closed", align: "center", card: true },
          { type: "contact", kind: "phone", value: "+1 555 0177", label: "Call us", message: "" },
          { type: "contact", kind: "whatsapp", value: "+1 555 0177", label: "Message us on WhatsApp", message: "Hello! I would like to book a table." },
          link("14 Marrow Lane · directions", "https://example.com/map", { leading: "icon", icon: "map-pin" }),
          { type: "divider", style: "dots" },
          { type: "social", style: "outline", size: "md", items: [{ platform: "instagram", url: "https://instagram.com/example" }, { platform: "facebook", url: "https://facebook.com/example" }] },
        ],
      }),
  },
];

export function getExample(id: string): Example | undefined {
  return EXAMPLES.find((e) => e.id === id);
}
