"use client";

import { useLocale } from "@/use-locale";
import { demoHtml } from "./demo-html";

// Hydrate with the exact server markup, including the shop's time-dependent
// countdown. Other languages can then render the same example locally.
export function DemoFrame({ example, label, initial }: { example: string; label: string; initial: string }) {
  const lang = useLocale();
  return (
    <iframe
      title={label}
      srcDoc={lang === "en" ? initial : demoHtml(example)}
      sandbox="allow-same-origin"
      loading="lazy"
      tabIndex={-1}
      scrolling="no"
      className="pointer-events-none block origin-top-left border-0"
      style={{ width: 360, height: 770, transform: "scale(0.65)" }}
    />
  );
}
