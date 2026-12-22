import Link from "next/link";
import { Art } from "@/components/page/art";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader, SkipLink } from "@/components/site/site-header";
import "@/styles/parts.css";
import "@/styles/text.css";

export const metadata = {
  title: { absolute: "Page not found · LinkBio" },
  robots: { index: false },
};

export default function NotFound() {
  return (
    <>
      <SkipLink />
      <SiteHeader />
      <main id="main" className="lost">
        <Art art="plane" className="lost-art" />
        <h1>This page could not be found</h1>
        <p>The link may be broken, or the page may have moved.</p>
        <div>
          <Link href="/builder/" className="btn btn-main">
            Open the builder
          </Link>
          <Link href="/" className="btn">
            Home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
