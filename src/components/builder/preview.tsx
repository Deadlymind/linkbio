"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/use-locale";
import { renderPage } from "@/lib/bio/render";
import type { Rendered } from "@/lib/bio/render";
import { runTick } from "@/lib/bio/runtime";
import type { Asset, PageDoc } from "@/lib/bio/types";
import { cn } from "@/lib/utils";

export type Device = "phone" | "tablet" | "desktop";

export const DEVICES: Record<Device, { w: number; h: number; label: string }> = {
  phone: { w: 390, h: 780, label: "Phone" },
  tablet: { w: 768, h: 1024, label: "Tablet" },
  desktop: { w: 1280, h: 800, label: "Desktop" },
};

/**
 * The preview is an iframe that runs no scripts (`sandbox` without `allow-scripts`). The page
 * markup comes from the same renderer as the export; this component only swaps the stylesheet
 * and the body in place, so typing never reloads the frame or loses the scroll position.
 */
const SKELETON = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style id="lb"></style></head><body class="is-static"></body></html>`;

const BEZEL = 10;

function dataUrlToBlobUrl(asset: Asset): string {
  const comma = asset.dataUrl.indexOf(",");
  const bin = atob(asset.dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: asset.mime }));
}

/** Writes a rendered page into the preview document without reloading it. */
function paint(d: Document, rendered: Rendered, replaceBody: boolean, playEntrance: boolean, selectedId: string | null): void {
  d.documentElement.lang = rendered.lang;
  d.documentElement.dir = rendered.dir;
  const style = d.getElementById("lb");
  if (style && style.textContent !== rendered.css) style.textContent = rendered.css;
  if (replaceBody) {
    d.body.classList.toggle("is-static", !playEntrance);
    d.body.innerHTML = rendered.body;
  }
  runTick(d);
  d.querySelectorAll(".blk--sel").forEach((el) => el.classList.remove("blk--sel"));
  if (selectedId) {
    const el = Array.from(d.querySelectorAll("[data-id]")).find((n) => n.getAttribute("data-id") === selectedId);
    el?.classList.add("blk--sel");
  }
}

export function Preview({ doc, device, selectedId, onSelect, replay }: {
  doc: PageDoc;
  device: Device;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Change this number to play the entrance animation once. */
  replay: number;
}) {
  const lang = useLocale();
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const urls = useRef(new Map<string, string>());
  const lastBody = useRef("");
  const lastReplay = useRef(replay);
  const select = useRef(onSelect);

  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);

  // Fit the device into the space that is available.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Clicks inside the preview never follow links; they pick the block to edit instead.
  useEffect(() => {
    if (!loaded) return;
    const d = frame.current?.contentDocument;
    if (!d) return;
    const onClick = (e: Event) => {
      const target = e.target as Element | null;
      if (!target || typeof target.closest !== "function") return;
      if (target.closest("a")) e.preventDefault();
      const holder = target.closest("[data-id]");
      const id = holder?.getAttribute("data-id");
      if (id) select.current(id);
    };
    d.addEventListener("click", onClick, true);
    const timer = window.setInterval(() => runTick(d), 1000);
    return () => {
      d.removeEventListener("click", onClick, true);
      window.clearInterval(timer);
    };
  }, [loaded]);

  // Paint the document into the frame.
  useEffect(() => {
    if (!loaded) return;
    const d = frame.current?.contentDocument;
    if (!d || !d.body) return;
    const cache = urls.current;
    const rendered = renderPage(doc, {
      mode: "preview",
      assetUrl: (a) => {
        const key = `${a.id}:${a.dataUrl.length}`;
        let url = cache.get(key);
        if (!url) {
          url = dataUrlToBlobUrl(a);
          cache.set(key, url);
        }
        return url;
      },
      fontUrl: (f) => `/fonts/${f.file}`,
      vcardHref: () => "#",
    });
    const playEntrance = replay !== lastReplay.current;
    lastReplay.current = replay;
    paint(d, rendered, rendered.body !== lastBody.current || playEntrance, playEntrance, selectedId);
    lastBody.current = rendered.body;
  }, [doc, loaded, selectedId, replay, lang]);

  // Bring the selected block into view inside the frame.
  useEffect(() => {
    if (!loaded || !selectedId) return;
    const d = frame.current?.contentDocument;
    const el = d && Array.from(d.querySelectorAll("[data-id]")).find((n) => n.getAttribute("data-id") === selectedId);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId, loaded]);

  useEffect(() => {
    const cache = urls.current;
    return () => {
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const size = DEVICES[device];
  const outerW = size.w + BEZEL * 2;
  const outerH = size.h + BEZEL * 2;
  const pad = 24;
  const scale = box.w && box.h ? Math.min(1, (box.w - pad * 2) / outerW, (box.h - pad * 2) / outerH) : 0;

  return (
    <div ref={stage} dir="ltr" className="bg-dots relative min-h-0 flex-1 overflow-hidden">
      <div
        className={cn("absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-opacity", scale ? "opacity-100" : "opacity-0")}
        style={{ width: outerW * scale, height: outerH * scale }}
      >
        <div
          className={cn("origin-top-left overflow-hidden bg-neutral-900 shadow-2xl ring-1 ring-black/10", device === "phone" ? "rounded-[2.6rem]" : device === "tablet" ? "rounded-[1.6rem]" : "rounded-xl")}
          style={{ width: outerW, height: outerH, padding: BEZEL, transform: `scale(${scale})` }}
        >
          <iframe
            ref={frame}
            title="Page preview"
            sandbox="allow-same-origin"
            srcDoc={SKELETON}
            onLoad={() => setLoaded(true)}
            className={cn("block size-full border-0 bg-white", device === "phone" ? "rounded-[2rem]" : device === "tablet" ? "rounded-[1rem]" : "rounded-md")}
          />
        </div>
      </div>
    </div>
  );
}
