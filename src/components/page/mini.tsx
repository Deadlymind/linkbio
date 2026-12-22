"use client";
import { useEffect, useRef } from "react";
import type { Rendered } from "@/lib/bio/render";

const roots = new WeakMap<Element, ShadowRoot>();

type Props = {
  page: Rendered;
  /** How wide it is on the screen. The page itself is always laid out for a phone of 390 pixels. */
  width: number;
  height: number;
  className?: string;
};

/** A still copy of a page, small. It lives in a shadow root of its own, so its styles and the app's never meet. */
export function Mini({ page, width, height, className = "" }: Props) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let root = roots.get(element);
    if (!root) {
      root = element.attachShadow({ mode: "closed" });
      roots.set(element, root);
    }
    const scale = width / 390;
    root.innerHTML = `<style>${page.css}:host{display:block;overflow:hidden}.pg{width:390px;height:${Math.ceil(height / scale)}px;transform:scale(${scale});transform-origin:0 0}</style><div class="pg" lang="${page.lang}" dir="${page.dir}">${page.body}</div>`;
  }, [page, width, height]);
  return <div ref={host} className={`mini ${className}`} style={{ width, height, direction: "ltr" }} inert aria-hidden="true" translate="no" />;
}
