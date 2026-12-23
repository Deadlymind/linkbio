import type { Metadata, Viewport } from "next";
import { Rethink_Sans } from "next/font/google";
import localFont from "next/font/local";
import { Shell } from "@/components/site/shell";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { siteConfig } from "@/lib/site";
import { LanguageRuntime } from "./language";
import { HeadingFonts } from "@/components/page/page-fonts";
import "@/styles/base.css";
import "@/styles/site.css";

const rethink = Rethink_Sans({ variable: "--font-rethink", subsets: ["latin"], display: "swap" });
// Bagel Fat One is also a font for exported pages, so the app reads the same file. Google's version
// would add some hundred files of Korean syllables. What stands in for it is in HeadingFonts.
const bagel = localFont({ src: "../../public/fonts/bagel-fat-one.woff2", variable: "--font-bagel", weight: "400", display: "swap", adjustFontFallback: false });

const title = `${siteConfig.name} — ${siteConfig.tagline}`;
const card = { url: "/social/en.png", width: 1200, height: 630, alt: "LinkBio — free link-in-bio page builder you host yourself" };

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: title, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  applicationName: siteConfig.name,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
  openGraph: { type: "website", siteName: siteConfig.name, title, description: siteConfig.description, url: "/", images: [card] },
  twitter: { card: "summary_large_image", title, description: siteConfig.description, images: [card.url] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffc4dc" },
    { media: "(prefers-color-scheme: dark)", color: "#2a0b20" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${rethink.variable} ${bagel.variable}`}>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <HeadingFonts />
        <Shell>{children}</Shell>
        <LanguageRuntime />
      </body>
    </html>
  );
}
