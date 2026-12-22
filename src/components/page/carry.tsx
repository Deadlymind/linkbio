"use client";
import { type MouseEvent as Clicked, type PointerEvent as Pointed, type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { calm } from "@/lib/hooks";
import type { StageHandle } from "./stage";

export type Point = { x: number; y: number };
export type Load = "sticker" | "block" | "theme";

type Options<T> = {
  stage: RefObject<StageHandle | null>;
  /** What it is, so that the page can show where it would land. */
  load: (cargo: T) => Load;
  /** What is seen in the hand. */
  draw: (cargo: T) => ReactNode;
  /** It was let go over the page, or pressed without being carried: then there is no point. */
  onDrop: (cargo: T, at: Point | null, byKey: boolean) => void;
};

type Trip<T> = { cargo: T; id: number; from: Point; home: Point; away: boolean; touch: boolean };

/**
 * Carrying something from a sheet to the page with a mouse, a pen or a finger. The same button can
 * also simply be pressed, so nobody has to drag. On touch screens a sheet can still be scrolled:
 * CSS says in which direction (touch-action), and the browser then takes the pointer away from here.
 */
export function useCarry<T>(options: Options<T>) {
  const [held, setHeld] = useState<T | null>(null);
  const trip = useRef<Trip<T> | null>(null);
  const dragged = useRef(false);
  const hand = useRef<HTMLDivElement>(null);
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  const place = ({ x, y }: Point) => {
    if (hand.current) hand.current.style.transform = `translate(${x}px, ${y}px)`;
  };

  const release = useCallback((home: Point | null) => {
    latest.current.stage.current?.hover(null);
    trip.current = null;
    const element = hand.current;
    // Let go beside the page: it goes back to its place on the sheet.
    if (home && element && !calm()) {
      element.style.transition = "transform .2s ease-in, opacity .2s";
      element.style.transform = `translate(${home.x}px, ${home.y}px) scale(.8)`;
      setTimeout(() => setHeld(null), 200);
    } else setHeld(null);
  }, []);

  useEffect(() => {
    if (held === null) return;
    const stop = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !trip.current) return;
      event.preventDefault();
      event.stopPropagation();
      release(trip.current.home);
    };
    window.addEventListener("keydown", stop, true);
    return () => window.removeEventListener("keydown", stop, true);
  }, [held, release]);

  const handle = (cargo: T) => ({
    onPointerDown: (event: Pointed<HTMLElement>) => {
      dragged.current = false;
      if (event.button !== 0 || !event.isPrimary) return;
      const box = event.currentTarget.getBoundingClientRect();
      // From here on every move is told to this button, also when a quick hand has long left it.
      event.currentTarget.setPointerCapture(event.pointerId);
      trip.current = { cargo, id: event.pointerId, from: { x: event.clientX, y: event.clientY }, home: { x: box.left + box.width / 2, y: box.top + box.height / 2 }, away: false, touch: event.pointerType === "touch" };
    },
    onPointerMove: (event: Pointed<HTMLElement>) => {
      const now = trip.current;
      if (!now || now.id !== event.pointerId) return;
      const point = { x: event.clientX, y: event.clientY };
      if (!now.away) {
        if (Math.hypot(point.x - now.from.x, point.y - now.from.y) < (now.touch ? 10 : 5)) return;
        now.away = true;
        dragged.current = true;
        setHeld(cargo);
      }
      place(point);
      latest.current.stage.current?.hover(latest.current.load(cargo), point.x, point.y);
    },
    onPointerUp: (event: Pointed<HTMLElement>) => {
      const now = trip.current;
      if (!now || now.id !== event.pointerId) return;
      if (!now.away) {
        trip.current = null;
        return;
      }
      const point = { x: event.clientX, y: event.clientY };
      const over = latest.current.stage.current?.hover(latest.current.load(cargo), point.x, point.y) ?? false;
      release(over ? null : now.home);
      if (over) latest.current.onDrop(cargo, point, false);
    },
    onPointerCancel: () => {
      if (trip.current?.away) release(trip.current.home);
      else trip.current = null;
    },
    onClick: (event: Clicked<HTMLElement>) => {
      // The click that ends a drag is not a press.
      if (dragged.current) {
        dragged.current = false;
        return;
      }
      latest.current.onDrop(cargo, null, event.detail === 0);
    },
    onDragStart: (event: { preventDefault: () => void }) => event.preventDefault(),
  });

  /** Goes at the end of the page, outside of anything that is turned or cut off. */
  const ghost =
    held === null ? null : (
      <div
        ref={(element) => {
          hand.current = element;
          if (element && trip.current) place(trip.current.from);
        }}
        className="in-hand"
        aria-hidden="true"
      >
        <div>{options.draw(held)}</div>
      </div>
    );

  return { held, handle, ghost };
}
