import { getExample } from "@/lib/bio/examples";
import { renderPage } from "@/lib/bio/render";
import { cn } from "@/lib/utils";

/**
 * A real exported page inside a phone frame. It is rendered at build time by the same function
 * the builder uses, and shown in an iframe that runs no scripts and cannot be clicked.
 */
export function PhoneDemo({ example, className, label }: { example: string; className?: string; label: string }) {
  const ex = getExample(example);
  if (!ex) return null;
  const { html } = renderPage(ex.build(), {
    mode: "export",
    assetUrl: (a) => a.dataUrl,
    fontUrl: (f) => `/fonts/${f.file}`,
    vcardHref: () => "#",
    noScript: true,
  });
  return (
    <div className={cn("w-[250px] shrink-0 rounded-[2.2rem] bg-neutral-900 p-2 shadow-2xl ring-1 ring-black/10", className)} inert>
      <div className="h-[500px] overflow-hidden rounded-[1.7rem] bg-white">
        <iframe
          title={label}
          srcDoc={html}
          sandbox="allow-same-origin"
          loading="lazy"
          tabIndex={-1}
          scrolling="no"
          className="pointer-events-none block origin-top-left border-0"
          style={{ width: 360, height: 770, transform: "scale(0.65)" }}
        />
      </div>
    </div>
  );
}
