"use client";
import { type CSSProperties, type KeyboardEvent as Pressed, type PointerEvent as Pointed, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { AVATAR_OUTLINE } from "@/lib/bio/css";
import { encodeImage, ImageError, loadImage } from "@/lib/bio/images";
import type { Asset, AvatarShape } from "@/lib/bio/types";
import { noPicture, SliderField } from "./fields";
import { Window } from "./window";

export interface Cropping {
  image: HTMLImageElement;
  name: string;
}

const MOST = 25 * 1024 * 1024;

/** Opens a picture for cropping: a file, or the one that is on the page already. */
export async function cropping(source: File | Asset): Promise<Cropping> {
  if (!(source instanceof File)) return { image: await loadImage(source.dataUrl), name: source.name };
  if (source.size > MOST) throw new ImageError("This image is larger than 25 MB. Choose a smaller one.");
  const address = URL.createObjectURL(source);
  try {
    const image = await loadImage(address);
    // An SVG without a size has nothing to crop.
    if (!image.naturalWidth) throw new ImageError("This image has no size. Try saving it as PNG first.");
    return { image, name: source.name };
  } catch (error) {
    URL.revokeObjectURL(address);
    throw error;
  }
}

type View = { zoom: number; x: number; y: number };
const CLOSEST = 5;

/** Cuts a square out of a picture. Drag it, pinch it, turn the wheel, or use the arrow keys and the slider. */
export function Crop({ source, shape, onApply, onClose }: { source: Cropping; shape: AvatarShape; onApply: (asset: Asset) => void; onClose: () => void }) {
  const { image, name } = source;
  const [side] = useState(() => Math.min(320, window.innerWidth - 72));
  const { naturalWidth: width, naturalHeight: height } = image;
  const base = side / Math.min(width, height);
  const [view, setView] = useState<View>({ zoom: 1, x: (side - width * base) / 2, y: (side - height * base) / 2 });
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const area = useRef<HTMLDivElement>(null);

  useEffect(
    () => () => {
      if (image.src.startsWith("blob:")) URL.revokeObjectURL(image.src);
    },
    [image],
  );

  /** The picture always fills the square. */
  const hold = ({ zoom, x, y }: View): View => ({ zoom, x: Math.min(0, Math.max(side - width * base * zoom, x)), y: Math.min(0, Math.max(side - height * base * zoom, y)) });
  const move = (dx: number, dy: number) => setView((now) => hold({ ...now, x: now.x + dx, y: now.y + dy }));
  /** Zooms around a point of the square, which stays where it is. */
  const zoomTo = (next: (zoom: number) => number, cx = side / 2, cy = side / 2) =>
    setView((now) => {
      const zoom = Math.max(1, Math.min(CLOSEST, next(now.zoom)));
      const by = zoom / now.zoom;
      return hold({ zoom, x: cx - (cx - now.x) * by, y: cy - (cy - now.y) * by });
    });

  const latest = useRef(zoomTo);
  useEffect(() => {
    latest.current = zoomTo;
  });
  useEffect(() => {
    const element = area.current;
    if (!element) return;
    // React listens to the wheel passively, and then the page behind would scroll along.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = element.getBoundingClientRect();
      latest.current((zoom) => zoom * Math.exp(-event.deltaY / 400), event.clientX - box.left, event.clientY - box.top);
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);

  const drag = (event: Pointed) => {
    const before = fingers.current.get(event.pointerId);
    if (!before) return;
    const now = { x: event.clientX, y: event.clientY };
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, now);
    if (!other) {
      move(now.x - before.x, now.y - before.y);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const by = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
    zoomTo((zoom) => zoom * by, (now.x + other.x) / 2 - box.left, (now.y + other.y) / 2 - box.top);
  };
  const lift = (event: Pointed) => {
    fingers.current.delete(event.pointerId);
  };
  const press = (event: Pressed) => {
    const step = event.shiftKey ? 24 : 8;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (by) move(by[0], by[1]);
    else if (event.key === "+" || event.key === "=") zoomTo((zoom) => zoom * 1.1);
    else if (event.key === "-") zoomTo((zoom) => zoom / 1.1);
    else return;
    event.preventDefault();
  };

  const apply = () => {
    const scale = base * view.zoom;
    const cut = side / scale;
    const out = Math.max(96, Math.min(512, Math.round(cut)));
    try {
      onApply(encodeImage(image, "avatar", name, { x: -view.x / scale, y: -view.y / scale, w: cut, h: cut }, { w: out, h: out }));
    } catch (error) {
      noPicture(error, name);
    }
  };

  return (
    <Window title={t("Crop your picture")} onClose={onClose} className="window-small">
      <div className="crop">
        <div
          ref={area}
          role="group"
          tabIndex={0}
          aria-label={t("Crop area. Use the arrow keys to move the picture.")}
          className="crop-area"
          style={{ width: side, height: side }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          }}
          onPointerMove={drag}
          onPointerUp={lift}
          onPointerCancel={lift}
          onKeyDown={press}
        >
          {["crop-dim", "crop-lit"].map((layer) => (
            <div key={layer} className={layer} style={layer === "crop-lit" ? (AVATAR_OUTLINE[shape] as CSSProperties) : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture from this device */}
              <img src={image.src} alt="" draggable={false} style={{ width: width * base * view.zoom, height: height * base * view.zoom, transform: `translate(${view.x}px, ${view.y}px)` }} />
            </div>
          ))}
        </div>
        <SliderField label="Zoom" value={Math.round(view.zoom * 100)} min={100} max={CLOSEST * 100} unit="%" onChange={(percent) => zoomTo(() => percent / 100)} />
      </div>
      <div className="window-foot">
        <p className="note">Drag to move it. The picture stays on this device.</p>
        <button type="button" className="btn btn-main" onClick={apply}>
          Use picture
        </button>
      </div>
    </Window>
  );
}
