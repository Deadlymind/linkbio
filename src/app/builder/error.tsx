"use client";
import { Art } from "@/components/page/art";
import { SiteHeader, SkipLink } from "@/components/site/site-header";
import { t } from "@/i18n";
import { fileName, save, toast } from "@/kit";
import { storedAsIs } from "@/lib/bio/storage";
import { useOnce } from "@/lib/hooks";
import "@/styles/text.css";

/** The builder stopped over something. The page that did it is still stored, and must stay within reach. */
export default function BuilderError({ reset }: { reset: () => void }) {
  const { busy, once } = useOnce(() => toast.error(t("This page could not be opened.")));
  const take = () =>
    once(async () => {
      const stored = await storedAsIs();
      if (!stored) throw new Error("nothing is stored");
      save(new Blob([stored.text], { type: "application/json" }), fileName(stored.name, "linkbio.json", "page"));
    });
  return (
    <>
      <SkipLink />
      <SiteHeader />
      <main id="main" className="lost">
        <Art art="plane" className="lost-art" />
        <h1>The builder got stuck</h1>
        <p>Something on this page stopped it. The page is still saved in this browser, and you can take it with you as a file.</p>
        <div>
          <button type="button" className="btn btn-main" onClick={reset}>
            Try again
          </button>
          <button type="button" className="btn" aria-disabled={busy} onClick={() => void take()}>
            Download a backup
          </button>
          <a href="/builder/?new=1" className="btn">
            Start a new page
          </a>
        </div>
      </main>
    </>
  );
}
