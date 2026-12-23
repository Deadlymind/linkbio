"use client";
import { type ReactNode, useEffect, useState } from "react";
import { locale, plural, t } from "@/i18n";
import { readableSize } from "@/kit";
import { exportSingle, reasonOf } from "@/lib/bio/export";
import { composition, type PartName, requests, shares } from "@/lib/bio/measure";
import type { PageDoc } from "@/lib/bio/types";
import { useLocale } from "@/use-locale";

export type Made = { of: PageDoc; html: string; bytes: number; asks: number; script: boolean; parts: ReturnType<typeof shares> };

const PART_NAMES: Record<PartName, string> = { fonts: "Fonts", pictures: "Pictures", stickers: "Stickers", text: "Text and styles", script: "Script" };
const PART_COLOURS: Record<PartName, string> = { fonts: "#3a0f2b", pictures: "#c2105f", stickers: "#ff8fc0", text: "#8fd3ff", script: "#a9c926" };

const Sign = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

/** The finished file, and what a look into it says. */
export async function makeFile(doc: PageDoc): Promise<Made> {
  const { html, bytes, rendered } = await exportSingle(doc);
  return { of: doc, html, bytes, asks: requests(html).length, script: Boolean(rendered.script), parts: shares(composition(html)) };
}

/** Keeps the finished file ready while the page changes. `failed` says why there is none. */
export function useMade(doc: PageDoc, wait = 500): { made: Made | null; failed: string } {
  const [made, setMade] = useState<Made | null>(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      makeFile(doc).then(
        (next) => {
          if (!current) return;
          setMade(next);
          setFailed("");
        },
        (error) => {
          if (!current) return;
          // Not the weight of an earlier page beside a page that cannot be made.
          setMade(null);
          setFailed(reasonOf(error));
        },
      );
    }, wait);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [doc, wait]);
  return { made, failed };
}

/** The finished file, described like the label in a jumper. Every number is read from the file itself. */
export function CareLabel({ made, failed, className = "" }: { made: Made | null; failed: string; className?: string }) {
  useLocale();
  return (
    <div className={`care-label ${className}`}>
      <p className="care-name" translate="no">
        index.html
      </p>
      <p className="care-size" aria-live="polite">
        {made ? t("{size}, in one piece", { size: readableSize(made.bytes) }) : failed || t("Weighing the file…")}
      </p>
      <div className="care-bar" aria-hidden="true">
        {made?.parts.map(({ part, percent }) => <span key={part} style={{ flexGrow: percent, background: PART_COLOURS[part] }} />)}
      </div>
      <ul className="care-parts">
        {(made?.parts ?? []).map(({ part, percent }) => (
          <li key={part}>
            <i style={{ background: PART_COLOURS[part] }} aria-hidden="true" />
            <b>{new Intl.NumberFormat(locale(), { style: "percent" }).format(percent / 100)}</b> {t(PART_NAMES[part])}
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
  );
}
