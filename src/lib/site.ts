export const siteConfig = {
  name: "LinkBio",
  tagline: "Free link-in-bio page builder you host yourself",
  description:
    "Dress up your link-in-bio page in the browser: stickers, twelve themes, a remix button and drag-and-drop blocks. Take it home as one self-contained HTML file. No account, no tracking, no monthly fee.",
  /** Set NEXT_PUBLIC_SITE_URL at build time to your production URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  source: "https://github.com/Deadlymind/linkbio",
  loadout: "https://deadlymind.com/loadout",
  keywords: [
    "link in bio",
    "link in bio page builder",
    "free link in bio",
    "self hosted link in bio",
    "bio link page generator",
    "static link page",
    "link page html export",
    "link in bio without account",
    "link in bio qr code",
    "link in bio stickers",
  ],
};

/** The pages in the header, and in the command palette. */
export const pages = [
  { href: "/builder/", title: "Builder" },
  { href: "/faq/", title: "FAQ" },
  { href: "/privacy/", title: "Privacy" },
];
