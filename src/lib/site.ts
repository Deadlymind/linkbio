export const siteConfig = {
  name: "LinkBio",
  tagline: "Free link-in-bio page builder you host yourself",
  description:
    "Build a link-in-bio page in your browser and export it as one self-contained HTML file. Twelve themes, drag-and-drop blocks, QR code, no account, no tracking, no monthly fee. Host it anywhere.",
  /** Set NEXT_PUBLIC_SITE_URL at build time to your production URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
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
  ],
};

export const navLinks = [
  { href: "/#features", label: "Features" },
  { href: "/#examples", label: "Examples" },
  { href: "/faq/", label: "FAQ" },
  { href: "/privacy/", label: "Privacy" },
];
