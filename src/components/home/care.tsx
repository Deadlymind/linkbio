"use client";
import { Download } from "lucide-react";
import { type ReactNode, useDeferredValue } from "react";
import { CareLabel, makeFile, useMade } from "@/components/page/care-label";
import { t } from "@/i18n";
import { save, toast } from "@/kit";
import type { PageDoc } from "@/lib/bio/types";
import { useOnce } from "@/lib/hooks";
import { useLocale } from "@/use-locale";

/** The file: what is in it, and what is not. */
export function Care({ doc, go }: { doc: PageDoc; go: ReactNode }) {
  useLocale();
  const { made, failed } = useMade(useDeferredValue(doc));
  const { busy, once } = useOnce(() => toast.error(t("The file could not be made."), { description: t("One of its fonts did not load. Check the connection and try again.") }));
  const download = () =>
    once(async () => {
      const { html } = made?.of === doc ? made : await makeFile(doc);
      save(new Blob([html], { type: "text/html" }), "index.html");
    });

  return (
    <section className="care-part" aria-labelledby="care-title" id="features">
      <div className="care-words">
        <h2 id="care-title">One file, and it is yours</h2>
        <p>The page leaves as a single HTML file with its fonts, pictures and stickers sewn in. Put it on any web space, send it to a friend, or keep it in a drawer. It does not need this site any more, and no other one.</p>
        <div className="care-do">
          {go}
          <button type="button" className="btn" onClick={() => void download()} aria-disabled={busy}>
            <Download size={20} aria-hidden="true" />
            Download this page
          </button>
        </div>
      </div>
      <CareLabel made={made} failed={failed} />
    </section>
  );
}
