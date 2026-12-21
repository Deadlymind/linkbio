"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

const contents = [
  ["index.html", "the page, styles inside"],
  ["assets/", "your pictures"],
  ["fonts/", "bundled fonts + licences"],
  ["contact.vcf", '"save contact" card'],
  ["social.jpg", "link preview picture"],
  ["README.txt", "how to host it"],
];

export function ZipContents() {
  useLocale();
  return (
    <pre dir="ltr" className="min-w-0 overflow-x-auto rounded-xl bg-neutral-950 p-4 font-mono text-xs leading-relaxed text-neutral-200 [font-variant-ligatures:none]" aria-label={t("Contents of an exported ZIP")}>
      {"your-page-linkbio.zip"}
      {contents.map(([file, description], i) => (
        <span className="grid grid-cols-[18ch_minmax(0,1fr)]" key={file}>
          <span>{i + 1 === contents.length ? "└─ " : "├─ "}{file}</span>
          <bdi className="whitespace-pre-wrap [overflow-wrap:anywhere]">{t(description)}</bdi>
        </span>
      ))}
    </pre>
  );
}
