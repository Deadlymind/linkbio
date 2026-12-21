import { getExample } from "@/lib/bio/examples";
import { renderPage } from "@/lib/bio/render";

export function demoHtml(example: string): string {
  const ex = getExample(example);
  if (!ex) return "";
  return renderPage(ex.build(), {
    mode: "export",
    assetUrl: (a) => a.dataUrl,
    fontUrl: (f) => `/fonts/${f.file}`,
    vcardHref: () => "#",
    noScript: true,
  }).html;
}
