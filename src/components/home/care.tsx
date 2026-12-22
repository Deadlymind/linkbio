"use client";
import { Download } from "lucide-react";
import { type ReactNode, useDeferredValue, useEffect, useState } from "react";
import { plural, t } from "@/i18n";
import { readableSize, save, toast } from "@/kit";
import { exportSingle } from "@/lib/bio/export";
import { composition, type PartName, requests, shares } from "@/lib/bio/measure";
import type { PageDoc } from "@/lib/bio/types";
import { useLocale } from "@/use-locale";

type Made = { of: PageDoc; html: string; bytes: number; asks: number; parts: ReturnType<typeof shares> };

const PART_NAMES: Record<PartName, string> = { fonts: "Fonts", pictures: "Pictures", stickers: "Stickers", text: "Text and styles", script: "Script" };
const PART_COLOURS: Record<PartName, string> = { fonts: "#3a0f2b", pictures: "#c2105f", stickers: "#ff8fc0", text: "#8fd3ff", script: "#a9c926" };

const Sign = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

async function make(doc: PageDoc): Promise<Made> {
  const { html, bytes } = await exportSingle(doc);
  return { of: doc, html, bytes, asks: requests(html).length, parts: shares(composition(html)) };
}

/** The finished file, described like the label in a jumper. Every number is read from the file itself. */
export function Care({ doc, go }: { doc: PageDoc; go: ReactNode }) {
  useLocale();
  const late = useDeferredValue(doc);
  const [made, setMade] = useState<Made | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    const wait = setTimeout(() => {
      make(late).then(
        (next) => {
          if (!current) return;
          setMade(next);
          setFailed(false);
        },
        () => {
          if (current) setFailed(true);
        },
      );
    }, 500);
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [late]);

  const download = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { html } = made?.of === doc ? made : await make(doc);
      save(new Blob([html], { type: "text/html" }), "index.html");
    } catch {
      toast.error(t("The file could not be made."), { description: t("One of its fonts did not load. Check the connection and try again.") });
    } finally {
      setBusy(false);
    }
  };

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
      <div className="care-label">
        <p className="care-name" translate="no">
          index.html
        </p>
        <p className="care-size" aria-live="polite">
          {made ? t("{size}, in one piece", { size: readableSize(made.bytes) }) : failed ? t("Could not be weighed: a font did not load.") : t("Weighing the file…")}
        </p>
        <div className="care-bar" aria-hidden="true">
          {made?.parts.map(({ part, percent }) => <span key={part} style={{ flexGrow: percent, background: PART_COLOURS[part] }} />)}
        </div>
        <ul className="care-parts">
          {(made?.parts ?? []).map(({ part, percent }) => (
            <li key={part}>
              <i style={{ background: PART_COLOURS[part] }} aria-hidden="true" />
              <b>{t("{count} %", { count: percent })}</b> {t(PART_NAMES[part])}
            </li>
          ))}
        </ul>
        <ul className="care-signs">
          <li>
            <Sign>
              <path d="M7 17l4 23h26l4-23M7 17c4 4 7 4 11 0s7-4 11 0 8 4 12 0" />
              <path d="M24 30v-9" />
            </Sign>
            <span>Edit by hand if you like. It is plain HTML.</span>
          </li>
          <li>
            <Sign>
              <circle cx="24" cy="24" r="15" />
              <path d="M9 9l30 30M39 9L9 39" />
            </Sign>
            <span>No trackers and no cookies</span>
          </li>
          <li>
            <Sign>
              <path d="M24 8l18 31H6z" />
              <path d="M10 10l28 30M38 10L10 40" />
            </Sign>
            <span>{made ? plural(made.asks, "{count} request to other servers", "{count} requests to other servers") : t("Counting requests to other servers…")}</span>
          </li>
          <li>
            <Sign>
              <rect x="7" y="7" width="34" height="34" rx="3" />
              <circle cx="24" cy="24" r="11" />
            </Sign>
            <span>Opens without a connection, straight from a folder</span>
          </li>
        </ul>
      </div>
    </section>
  );
}
