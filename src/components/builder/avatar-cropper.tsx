"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { encodeImage } from "@/lib/bio/images";
import type { Asset, AvatarShape } from "@/lib/bio/types";
import { cn } from "@/lib/utils";

/** Largest crop area. On a narrow phone it shrinks so that it fits the dialog with its ring. */
const MAX_VIEW = 264;
const viewSize = () => (typeof window === "undefined" ? MAX_VIEW : Math.max(160, Math.min(MAX_VIEW, window.innerWidth - 72)));

const SHAPE_CLASS: Record<AvatarShape, string> = {
  circle: "rounded-full",
  rounded: "rounded-[26%]",
  square: "rounded-[4px]",
  blob: "[border-radius:42%_58%_55%_45%/48%_42%_58%_52%]",
};

/**
 * Square crop with pan and zoom. Drag the picture (or use the arrow keys) and the slider, then
 * the visible square is redrawn at 512 pixels and saved into the page.
 */
export function AvatarCropper({ image, name, shape, onCancel, onApply }: {
  image: HTMLImageElement;
  name: string;
  shape: AvatarShape;
  onCancel: () => void;
  onApply: (asset: Asset) => void;
}) {
  const iw = image.naturalWidth;
  const ih = image.naturalHeight;
  // Measured once, when the dialog opens: the dialog is 2rem narrower than the screen and has 1rem of padding.
  const [view] = useState(viewSize);
  const base = view / Math.min(iw, ih);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: (view - iw * base) / 2, y: (view - ih * base) / 2 });
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  const clamp = (x: number, y: number, z: number) => {
    const w = iw * base * z;
    const h = ih * base * z;
    return { x: Math.min(0, Math.max(view - w, x)), y: Math.min(0, Math.max(view - h, y)) };
  };

  const changeZoom = (next: number) => {
    // Keep the centre of the view fixed while zooming.
    const k = next / zoom;
    const cx = view / 2;
    setPos((p) => clamp(cx - (cx - p.x) * k, cx - (cx - p.y) * k, next));
    setZoom(next);
  };

  const apply = () => {
    const s = base * zoom;
    const side = view / s;
    const out = Math.min(512, Math.round(side));
    onApply(encodeImage(image, "avatar", name, { x: -pos.x / s, y: -pos.y / s, w: side, h: side }, { w: Math.max(96, out), h: Math.max(96, out) }));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Crop your picture</DialogTitle>
          <DialogDescription>Drag to move, use the slider to zoom. The picture stays on this device.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4">
          <div
            role="group"
            tabIndex={0}
            aria-label="Crop area. Use the arrow keys to move the picture."
            className={cn("bg-checker relative touch-none overflow-hidden ring-2 ring-brand ring-offset-2 ring-offset-background outline-none focus-visible:ring-4", SHAPE_CLASS[shape])}
            style={{ width: view, height: view, cursor: "grab" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              setPos(clamp(d.x + e.clientX - d.px, d.y + e.clientY - d.py, zoom));
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 24 : 8;
              const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
              const m = move[e.key];
              if (!m) return;
              e.preventDefault();
              setPos((p) => clamp(p.x + m[0], p.y + m[1], zoom));
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL */}
            <img
              src={image.src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute top-0 left-0 max-w-none select-none"
              style={{ width: iw * base * zoom, height: ih * base * zoom, transform: `translate(${pos.x}px, ${pos.y}px)` }}
            />
          </div>
          <div className="flex w-full items-center gap-3">
            <span className="text-xs text-muted-foreground">Zoom</span>
            <Slider aria-label="Zoom" min={1} max={4} step={0.01} value={[zoom]} onValueChange={([v]) => changeZoom(v)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={apply}>Use picture</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
