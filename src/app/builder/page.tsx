import type { Metadata } from "next";
import { Workspace } from "@/components/desk/workspace";
import { PageFonts } from "@/components/page/page-fonts";
import { SiteHeader, SkipLink } from "@/components/site/site-header";
import "@/styles/parts.css";
import "@/styles/desk.css";

export const metadata: Metadata = {
  title: "Page builder",
  description:
    "Build a link-in-bio page with links, pictures, social icons, videos, countdowns and stickers. Remix its look at a press, preview it on phone, tablet and desktop, and export it as one HTML file. Free and private.",
  alternates: { canonical: "/builder/" },
};

export default function BuilderPage() {
  return (
    <>
      <PageFonts />
      <SkipLink />
      <SiteHeader />
      <main id="main" className="desk-main">
        <Workspace />
      </main>
    </>
  );
}
