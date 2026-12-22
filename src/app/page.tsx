import { Home } from "@/components/home/home";
import { PageFonts } from "@/components/page/page-fonts";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader, SkipLink } from "@/components/site/site-header";
import "@/styles/parts.css";
import "@/styles/home.css";

export default function HomePage() {
  return (
    <>
      <PageFonts />
      <SkipLink />
      <SiteHeader />
      <main id="main">
        <Home />
      </main>
      <SiteFooter />
    </>
  );
}
