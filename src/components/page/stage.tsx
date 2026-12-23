"use client";
import { type KeyboardEvent as Pressed, type PointerEvent as Pointed, type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { blockSummary } from "@/lib/bio/defaults";
import { getArt } from "@/lib/bio/stickers";
import type { PageDoc, Sticker } from "@/lib/bio/types";
import { useLocale } from "@/use-locale";
import { frameHtml, paint, paintTime, renderPreview } from "./frame";
import { type Box, boxOf, gapAt, offsetFrom, partOf, type Spot, spotAt, stickerOf } from "./place";
import type { Addresses } from "./urls";

/** "start" begins something that can be undone in one step, "go" carries it on, "once" is a step of its own. */
export type Phase = "start" | "go" | "once";
export type StickerChange = Partial<Omit<Sticker, "id">>;

export interface StageHandle {
  /** The place on the page below a point of the window, or null when the point is not over the page. */
  spot: (x: number, y: number) => Spot | null;
  gap: (x: number, y: number) => { before: string | null } | null;
  /** Shows where something that is being carried would land. */
  hover: (what: "sticker" | "block" | "theme" | null, x?: number, y?: number) => boolean;
  /** A place that is in view, for stickers that arrive without a pointer. */
  middle: (nth: number) => Spot | null;
  /** The gap between two blocks in the middle of what is in view. */
  between: () => { before: string | null } | null;
  focusSticker: (id: string) => void;
  reveal: (id: string) => void;
  replay: () => void;
}

type Props = {
  ref?: Ref<StageHandle>;
  doc: PageDoc;
  addresses: Addresses;
  /** What the frame is called for people who do not see it. */
  title: string;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  picked?: string | null;
  onPick?: (id: string | null) => void;
  onSticker?: (id: string, change: StickerChange, phase: Phase) => void;
  onRemove?: (id: string) => void;
};

type Grab = { id: string; corner: boolean; moved: boolean; dx: number; dy: number; x: number; y: number; before: Sticker; far: number; angle: number };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
/** Signs a page is made of. What is empty around them belongs to a sticker behind it. */
const CONTENT = "a,h1,h2,p,img,summary,details,figure,time,svg";

export const stickerName = (one: Pick<Sticker, "art" | "text">): string => {
  const art = one.art ? getArt(one.art) : undefined;
  if (!art) return t("Your picture");
  return art.word ? t("{name} with “{word}”", { name: t(art.name), word: one.text.trim() || art.word.text }) : t(art.name);
};

/** Lines of text, pictures and icons, in the page's own pixels. A sticker that arrives by itself stays off them. */
function signsOf(document: Document): Box[] {
  const left = document.defaultView?.scrollX ?? 0;
  const top = document.defaultView?.scrollY ?? 0;
  const range = document.createRange();
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const boxes: DOMRect[] = [];
  while (texts.nextNode()) {
    if (!texts.currentNode.textContent?.trim() || texts.currentNode.parentElement?.closest("[data-st],style,script")) continue;
    range.selectNodeContents(texts.currentNode);
    boxes.push(...range.getClientRects());
  }
  for (const one of document.querySelectorAll("img,svg")) if (!one.closest("[data-st]")) boxes.push(one.getBoundingClientRect());
  return boxes.map((box) => ({ left: box.left + left, top: box.top + top, width: box.width, height: box.height }));
}

/** How much of a square around a point is covered by these boxes, from 0 to 1 and above where they lie on each other. */
const covered = (boxes: Box[], x: number, y: number, half: number): number =>
  boxes.reduce((sum, box) => sum + Math.max(0, Math.min(x + half, box.left + box.width) - Math.max(x - half, box.left)) * Math.max(0, Math.min(y + half, box.top + box.height) - Math.max(y - half, box.top)), 0) / (4 * half * half);

/** The page in its frame, and above it handles for the stickers. Its size comes from the CSS around it: --w, --h and --scale. */
export function Stage({ ref, doc, addresses, title, selected = null, onSelect, picked = null, onPick, onSticker, onRemove }: Props) {
  useLocale();
  const frame = useRef<HTMLIFrameElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const grab = useRef<Grab | null>(null);
  /** Where a press beside the stickers began. */
  const beside = useRef<{ x: number; y: number } | null>(null);
  /** Places given to stickers that are not drawn yet. */
  const given = useRef<{ x: number; y: number }[]>([]);
  const [first] = useState(() => frameHtml(renderPreview(doc)));
  const [opened, setOpened] = useState(0);
  const [mark, setMark] = useState<{ line: Box | null; over: boolean }>({ line: null, over: false });
  /** A sticker behind the texts that the pointer is over right now. Its handle takes the pointer only then. */
  const [hot, setHot] = useState<string | null>(null);
  const page = useMemo(() => renderPreview(doc, addresses.of), [doc, addresses]);

  const inside = useCallback((): Document | null => {
    const found = frame.current?.contentDocument;
    return found?.body && found.head.querySelector("style") ? found : null;
  }, []);

  /** Puts the handles over their stickers. */
  const arrange = useCallback(() => {
    const document = inside();
    const above = layer.current;
    if (!document || !above) return;
    above.style.transform = `translate(${-(document.defaultView?.scrollX ?? 0)}px, ${-(document.defaultView?.scrollY ?? 0)}px)`;
    for (const handle of above.querySelectorAll<HTMLElement>("[data-over]")) {
      const sticker = stickerOf(document, handle.dataset.over ?? "");
      handle.hidden = !sticker;
      if (!sticker) continue;
      const { left, top, width, height } = boxOf(sticker);
      const x = left + width / 2;
      handle.style.left = `${x}px`;
      handle.style.top = `${top + height / 2}px`;
      // The knob for size and turn sits at the corner that is not cut off by the edge of the phone.
      const turn = (Number.parseFloat(handle.style.rotate) || 0) * (Math.PI / 180);
      const reach = Math.SQRT1_2 * handle.offsetWidth;
      const corner = [1, 3, 5, 7].find((eighth) => {
        const at = x + reach * Math.cos(turn + (eighth * Math.PI) / 4);
        return at > 15 && at < document.documentElement.clientWidth - 15;
      });
      handle.dataset.knob = String(corner ?? 1);
    }
  }, [inside]);

  /** The part of the page that can be seen right now. A tray or a sheet in front of the phone takes its share. */
  const seen = useCallback((): { document: Document; width: number; top: number; height: number } | null => {
    const document = inside();
    const element = frame.current;
    if (!document || !element) return null;
    const box = element.getBoundingClientRect();
    const scale = box.width / element.clientWidth || 1;
    const cover = window.document.querySelector("[data-cover]")?.getBoundingClientRect();
    const floor = cover?.height ? Math.min(window.innerHeight, cover.top) : window.innerHeight;
    const above = Math.max(0, -box.top / scale);
    const height = Math.min(element.clientHeight, (floor - box.top) / scale) - above;
    // Out of sight altogether: then the whole screen of the phone counts.
    const some = height > 120 ? { above, height } : { above: 0, height: element.clientHeight };
    return { document, width: element.clientWidth, top: (document.defaultView?.scrollY ?? 0) + some.above, height: some.height };
  }, [inside]);

  const latest = useRef({ onSelect, onPick, doc, picked, arrange });
  useEffect(() => {
    latest.current = { onSelect, onPick, doc, picked, arrange };
  });

  // The frame may have been there before this script was.
  useEffect(() => {
    if (!inside()) return;
    const id = requestAnimationFrame(() => setOpened((count) => count + 1));
    return () => cancelAnimationFrame(id);
  }, [inside]);

  useLayoutEffect(() => {
    const document = inside();
    if (!document || !opened) return;
    given.current = [];
    paint(document, page);
    for (const part of document.querySelectorAll(".blk--sel")) if (part.getAttribute("data-id") !== selected) part.classList.remove("blk--sel");
    if (selected) partOf(document, selected)?.classList.add("blk--sel");
    arrange();
  }, [page, selected, opened, inside, arrange]);

  /**
   * The sticker at a point of the frame, the one on top first. One behind the texts counts only where nothing else is.
   * A finger may miss a small sticker by a little.
   */
  const stickerAt = useCallback(
    (x: number, y: number, finger: boolean, behind = false): string | null => {
      const document = inside();
      const element = frame.current;
      if (!document || !element) return null;
      const around = finger ? 22 / (element.getBoundingClientRect().width / element.clientWidth || 1) : 0;
      const sizes = new Map(latest.current.doc.stickers.map((one) => [one.id, one]));
      const near = [...document.querySelectorAll("[data-st]")].flatMap((element) => {
        const one = sizes.get(element.getAttribute("data-st") ?? "");
        if (!one) return [];
        const box = element.getBoundingClientRect();
        return [{ id: one.id, back: one.behind, reach: one.size * 0.46, far: Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2) }];
      });
      const front = behind ? [] : near.filter((one) => !one.back);
      const found = front.findLast(({ far, reach }) => far < reach) ?? front.filter(({ far }) => far < around).sort((a, b) => a.far - b.far)[0];
      if (found) return found.id;
      const hit = document.elementFromPoint(x, y);
      if (!hit || hit.closest(CONTENT)) return null;
      return near.findLast(({ back, far, reach }) => back && far < reach)?.id ?? null;
    },
    [inside],
  );

  useEffect(() => {
    const document = inside();
    const view = document?.defaultView;
    if (!document || !view || !opened) return;
    const click = (event: MouseEvent) => {
      const target = event.target as Element;
      // Links work in the finished page. Here a press means the block.
      if (target.closest("a")) event.preventDefault();
      // With a mouse a sticker in front takes the press itself, before it gets here.
      const sticker = latest.current.onPick ? stickerAt(event.clientX, event.clientY, (event as PointerEvent).pointerType === "touch") : null;
      if (sticker) {
        latest.current.onPick?.(sticker);
        return;
      }
      latest.current.onPick?.(null);
      latest.current.onSelect?.(target.closest("[data-id]")?.getAttribute("data-id") ?? null);
    };
    const move = (event: PointerEvent) => {
      if (latest.current.onPick && event.pointerType === "mouse") setHot(stickerAt(event.clientX, event.clientY, false, true));
    };
    // The frame has a keyboard of its own. The app's keys should work there too.
    const key = (event: KeyboardEvent) => {
      const { key: pressed, code, ctrlKey, metaKey, shiftKey, altKey, repeat } = event;
      if (pressed === "Tab" || ((pressed === "Enter" || pressed === " ") && (event.target as Element).closest("a,summary"))) return;
      const passed = new KeyboardEvent("keydown", { key: pressed, code, ctrlKey, metaKey, shiftKey, altKey, repeat, bubbles: true, cancelable: true });
      if (!window.document.body.dispatchEvent(passed)) event.preventDefault();
    };
    const again = () => latest.current.arrange();
    const sizes = new ResizeObserver(again);
    sizes.observe(document.body);
    document.addEventListener("click", click);
    document.addEventListener("pointermove", move);
    document.addEventListener("keydown", key);
    document.addEventListener("load", again, true);
    view.addEventListener("scroll", again, { passive: true });
    view.addEventListener("resize", again);
    void document.fonts.ready.then(again);
    // A date counts down here too.
    const clock = setInterval(() => {
      if (document.querySelector("[data-cd]")) paintTime(document);
    }, 1000);
    return () => {
      sizes.disconnect();
      document.removeEventListener("click", click);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("keydown", key);
      document.removeEventListener("load", again, true);
      view.removeEventListener("scroll", again);
      view.removeEventListener("resize", again);
      clearInterval(clock);
    };
  }, [opened, inside, stickerAt]);

  /** A point of the window in the pixels of the page. */
  const point = useCallback(
    (x: number, y: number) => {
      const document = inside();
      const element = frame.current;
      if (!document || !element) return null;
      const seen = element.getBoundingClientRect();
      const scale = seen.width / element.clientWidth || 1;
      const view = document.defaultView;
      return {
        document,
        scale,
        x: (x - seen.left) / scale + (view?.scrollX ?? 0),
        y: (y - seen.top) / scale + (view?.scrollY ?? 0),
        over: x >= seen.left && x <= seen.right && y >= seen.top && y <= seen.bottom && y >= 0 && y <= window.innerHeight,
        edge: y - seen.top < 56 * scale ? -1 : seen.bottom - y < 56 * scale ? 1 : 0,
      };
    },
    [inside],
  );

  useImperativeHandle(
    ref,
    () => ({
      spot: (x, y) => {
        const at = point(x, y);
        return at?.over ? spotAt(at.document, at.x, at.y) : null;
      },
      gap: (x, y) => {
        const at = point(x, y);
        return at?.over ? { before: gapAt(at.document, at.y).before } : null;
      },
      hover: (what, x = 0, y = 0) => {
        const at = what ? point(x, y) : null;
        if (at?.over && at.edge) at.document.defaultView?.scrollBy(0, at.edge * 9);
        const next = { over: Boolean(at?.over), line: at?.over && what === "block" ? gapAt(at.document, at.y).line : null };
        setMark((now) => (now.over === next.over && now.line?.top === next.line?.top ? now : next));
        return next.over;
      },
      middle: (nth) => {
        const view = seen();
        if (!view) return null;
        // Down both sides, where a sticker covers little: no text if that is possible, and none of the stickers that are there.
        const there = [...given.current, ...[...view.document.querySelectorAll("[data-st]")].map(boxOf).map((box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 }))];
        const signs = signsOf(view.document);
        const sides = nth % 2 ? [46, view.width - 46] : [view.width - 46, 46];
        let best = { x: sides[0], y: view.top + view.height / 2, cost: Infinity };
        for (let down = 0.1; down < 0.91; down += 0.04) {
          for (const x of sides) {
            const y = view.top + view.height * down;
            const room = Math.min(104, ...there.map((one) => Math.hypot(one.x - x, one.y - y)));
            const cost = covered(signs, x, y, 42) * 4 + (1 - room / 104) * 3 + Math.abs(down - 0.42) / 2;
            if (cost < best.cost) best = { x, y, cost };
          }
        }
        given.current.push(best);
        return spotAt(view.document, best.x, best.y);
      },
      between: () => {
        const view = seen();
        return view && { before: gapAt(view.document, view.top + view.height / 2).before };
      },
      focusSticker: (id) => {
        latest.current.arrange();
        layer.current?.querySelector<HTMLElement>(`[data-over="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
      },
      reveal: (id) => {
        const document = inside();
        const part = document && partOf(document, id);
        const view = document?.defaultView;
        if (!part || !view) return;
        const { top, height } = part.getBoundingClientRect();
        if (top < 20 || top + height > view.innerHeight - 20) view.scrollTo({ top: view.scrollY + top - Math.max(40, (view.innerHeight - height) / 3), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      },
      replay: () => {
        const document = inside();
        if (!document) return;
        document.defaultView?.scrollTo(0, 0);
        document.body.classList.remove("is-set");
        document.body.classList.add("is-static");
        void document.body.offsetHeight;
        document.body.classList.remove("is-static");
      },
    }),
    [point, inside, seen],
  );

  const take = (event: Pointed<HTMLButtonElement>, one: Sticker) => {
    // A finger on a sticker may want to scroll. A tap picks the sticker, and then a finger can carry it.
    if (event.button !== 0 || (event.pointerType !== "mouse" && picked !== one.id)) return;
    const at = point(event.clientX, event.clientY);
    const sticker = at && stickerOf(at.document, one.id);
    if (!at || !sticker) return;
    const around = boxOf(sticker);
    const x = around.left + around.width / 2;
    const y = around.top + around.height / 2;
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = { id: one.id, corner: Boolean((event.target as Element).closest(".held-corner")), moved: false, dx: x - at.x, dy: y - at.y, x: event.clientX, y: event.clientY, before: one, far: Math.hypot(at.x - x, at.y - y), angle: Math.atan2(at.y - y, at.x - x) };
    onPick?.(one.id);
  };

  const drag = (event: Pointed<HTMLButtonElement>) => {
    const held = grab.current;
    if (!held) {
      // Over a text again: the handle of a sticker behind it lets go.
      const at = hot && picked !== hot ? point(event.clientX, event.clientY) : null;
      const view = at?.document.defaultView;
      if (at && at.document.elementFromPoint(at.x - (view?.scrollX ?? 0), at.y - (view?.scrollY ?? 0))?.closest(CONTENT)) setHot(null);
      return;
    }
    if (!held.moved && Math.hypot(event.clientX - held.x, event.clientY - held.y) < 4) return;
    const at = point(event.clientX, event.clientY);
    if (!at) return;
    const phase: Phase = held.moved ? "go" : "start";
    held.moved = true;
    const view = at.document.defaultView;
    if (held.corner) {
      const sticker = stickerOf(at.document, held.id);
      if (!sticker) return;
      const around = boxOf(sticker);
      const cx = around.left + around.width / 2;
      const cy = around.top + around.height / 2;
      const size = clamp(Math.round((held.before.size * Math.hypot(at.x - cx, at.y - cy)) / Math.max(8, held.far)), 24, 480);
      let turn = Math.round(held.before.turn + ((Math.atan2(at.y - cy, at.x - cx) - held.angle) * 180) / Math.PI);
      turn = ((((turn + 180) % 360) + 360) % 360) - 180;
      // It settles on straight and on every 45 degrees when it comes close.
      const straight = Math.round(turn / 45) * 45;
      onSticker?.(held.id, { size, turn: Math.abs(turn - straight) < 4 ? straight : turn }, phase);
      return;
    }
    if (at.edge && view) view.scrollBy(0, at.edge * 9);
    const cx = clamp(at.x + held.dx, 0, frame.current?.clientWidth ?? 390);
    const cy = clamp(at.y + held.dy, 8, Math.max(at.document.documentElement.scrollHeight - 8, 8));
    const next = offsetFrom(at.document, held.before, cx, cy);
    if (next) onSticker?.(held.id, next, phase);
  };

  const drop = (event: Pointed<HTMLButtonElement>) => {
    const held = grab.current;
    grab.current = null;
    if (!held?.moved || held.corner) return;
    const at = point(event.clientX, event.clientY);
    if (!at) return;
    const spot = spotAt(at.document, clamp(at.x + held.dx, 0, frame.current?.clientWidth ?? 390), clamp(at.y + held.dy, 8, Math.max(at.document.documentElement.scrollHeight - 8, 8)));
    if (spot) onSticker?.(held.id, spot, "go");
  };

  const press = (event: Pressed<HTMLButtonElement>, one: Sticker) => {
    if (event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? 16 : event.altKey ? 1 : 4;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    const document = inside();
    if (move && document) {
      event.preventDefault();
      const sticker = stickerOf(document, one.id);
      if (!sticker) return;
      const around = boxOf(sticker);
      const x = clamp(around.left + around.width / 2 + move[0], 0, frame.current?.clientWidth ?? 390);
      const y = clamp(around.top + around.height / 2 + move[1], 8, Math.max(document.documentElement.scrollHeight - 8, 8));
      const spot = spotAt(document, x, y);
      if (spot) onSticker?.(one.id, spot, "once");
      const view = document.defaultView;
      if (view && (y < view.scrollY + 30 || y > view.scrollY + view.innerHeight - 30)) view.scrollTo(0, y - view.innerHeight / 2);
      return;
    }
    const change: StickerChange | null =
      event.key === "+" || event.key === "="
        ? { size: clamp(one.size + 6, 24, 480) }
        : event.key === "-" || event.key === "_"
          ? { size: clamp(one.size - 6, 24, 480) }
          : event.key === "r" || event.key === "R"
            ? { turn: ((((one.turn + (event.shiftKey ? -15 : 15) + 180) % 360) + 360) % 360) - 180 }
            : event.key === "b" || event.key === "B"
              ? { behind: !one.behind }
              : null;
    if (change) {
      event.preventDefault();
      onSticker?.(one.id, change, "once");
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      onRemove?.(one.id);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onPick?.(null);
      event.currentTarget.blur();
    }
  };

  /** Somebody who walks through the stickers with the keyboard wants to see where they are. */
  const seek = (id: string) => {
    const document = inside();
    const box = document && stickerOf(document, id)?.getBoundingClientRect();
    const view = document?.defaultView;
    if (!box || !view || (box.top >= 8 && box.bottom <= view.innerHeight - 8)) return;
    view.scrollBy({ top: box.top - (view.innerHeight - box.height) / 2, behavior: "instant" });
  };

  const partName = (id: string) => {
    const block = doc.blocks.find((one) => one.id === id);
    return block ? blockSummary(block) : t("the profile");
  };
  const shown = new Set(["profile", ...doc.blocks.filter((block) => block.visible).map((block) => block.id)]);

  return (
    <div
      className={`stage ${mark.over ? "is-over" : ""}`}
      data-preview=""
      onPointerDown={({ target, pointerType, clientX: x, clientY: y }) => {
        const handle = (target as Element).closest(".held");
        beside.current = handle && (pointerType === "mouse" || handle.classList.contains("is-picked")) ? null : { x, y };
      }}
      onPointerUp={({ pointerType, clientX, clientY }) => {
        // On a phone the page on the home page takes no presses itself, so that a finger can scroll past it.
        const at = beside.current && Math.hypot(clientX - beside.current.x, clientY - beside.current.y) < 10 ? point(clientX, clientY) : null;
        const view = at?.document.defaultView;
        if (at) onPick?.(stickerAt(at.x - (view?.scrollX ?? 0), at.y - (view?.scrollY ?? 0), pointerType === "touch"));
        beside.current = null;
      }}
      onPointerCancel={() => {
        beside.current = null;
      }}
    >
      <div className="stage-in">
        <iframe ref={frame} title={title} sandbox="allow-same-origin" srcDoc={first} onLoad={() => setOpened((count) => count + 1)} />
        {onSticker ? (
          <div ref={layer} className="stage-layer">
            {doc.stickers
              .filter((one) => shown.has(one.on))
              .map((one) => (
                <button
                  key={one.id}
                  type="button"
                  hidden
                  data-over={one.id}
                  className={`held ${picked === one.id ? "is-picked" : ""} ${one.behind && picked !== one.id && hot !== one.id ? "is-behind" : ""}`}
                  aria-label={t("{sticker}, on {part}", { sticker: stickerName(one), part: partName(one.on) })}
                  aria-pressed={picked === one.id}
                  style={{ width: one.size, height: one.size, rotate: `${one.turn}deg` }}
                  onPointerDown={(event) => take(event, one)}
                  onPointerMove={drag}
                  onPointerUp={drop}
                  onPointerCancel={() => {
                    // The browser took the finger away and says no place. The sticker stays where it was seen last.
                    grab.current = null;
                  }}
                  // Without a pointer, from the software of somebody who does not see the page.
                  onClick={() => onPick?.(one.id)}
                  onKeyDown={(event) => press(event, one)}
                  onFocus={(event) => {
                    onPick?.(one.id);
                    if (event.currentTarget.matches(":focus-visible")) seek(one.id);
                  }}
                  onWheel={(event) => inside()?.defaultView?.scrollBy(0, event.deltaY)}
                >
                  {picked === one.id ? <span className="held-corner" /> : null}
                </button>
              ))}
            {mark.line ? <span className="stage-line" style={{ left: mark.line.left, top: mark.line.top, width: mark.line.width }} /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
