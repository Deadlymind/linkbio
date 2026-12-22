import type { Metadata } from "next";
import Link from "next/link";
import { Art } from "@/components/page/art";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader, SkipLink } from "@/components/site/site-header";
import { faqs } from "@/lib/faq";
import "@/styles/parts.css";
import "@/styles/text.css";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Answers about LinkBio, the free link-in-bio page builder: what the export contains, hosting, privacy, JavaScript, safe links, icons, contrast checks and right-to-left pages.",
  alternates: { canonical: "/faq/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

export default function FaqPage() {
  return (
    <>
      <SkipLink />
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main id="main" className="text-page">
        <div className="text-head">
          <h1>Frequently asked questions</h1>
          <Art art="eyes" className="text-sticker" />
          <p>The answer you need is not here? Open an example, take it apart and download it. That shows more than any answer.</p>
          <Link href="/builder/?example=creator" className="btn btn-main">
            Open an example
          </Link>
        </div>
        <div className="perforated">
          {faqs.map((f, i) => (
            <details key={f.q} open={i === 0}>
              <summary>
                <h2>{f.q}</h2>
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
