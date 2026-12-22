"use client";
/** What can be done with the stickers on a page, for the home page and the workspace alike. */
import { type RefObject, useCallback, useRef, useState } from "react";
import { t } from "@/i18n";
import { type History, toast } from "@/kit";
import { addSticker, changeSticker, hasRoom, removeSticker } from "@/lib/bio/edit";
import type { PageDoc, Sticker } from "@/lib/bio/types";
import type { Point } from "./carry";
import type { Spot } from "./place";
import { type Phase, type StageHandle, type StickerChange, stickerName } from "./stage";

type Options = Pick<History<PageDoc>, "set" | "amend"> & { doc: PageDoc; stage: RefObject<StageHandle | null> };

export function useStickers({ doc, set, amend, stage }: Options) {
  const [picked, setPicked] = useState<string | null>(null);
  /** For people who do not see the page: what has just happened. */
  const [said, say] = useState("");
  const count = useRef(0);
  const one = picked ? doc.stickers.find((sticker) => sticker.id === picked) : undefined;

  const change = useCallback(
    (id: string, to: StickerChange, phase: Phase = "once") => {
      if (phase === "go") amend((now) => changeSticker(now, id, to));
      else set((now) => changeSticker(now, id, to), phase === "once" ? `sticker ${id}` : undefined);
    },
    [set, amend],
  );

  const peel = useCallback(
    (id: string) => {
      set((now) => removeSticker(now, id));
      setPicked(null);
      say(t("The sticker is off."));
    },
    [set],
  );

  /** Puts a sticker where it was let go, or somewhere in view. `also` makes ready what it needs on the page. */
  const stick = (make: (spot: Spot, count: number) => Sticker, at: Point | null, byKey: boolean, also: (doc: PageDoc) => PageDoc = (now) => now): boolean => {
    const spot = at ? stage.current?.spot(at.x, at.y) : stage.current?.middle(count.current);
    if (!spot) return false;
    if (!hasRoom(doc)) {
      toast(t("The page is full: it holds 60 stickers. Peel one off first."));
      return false;
    }
    const fresh = make(spot, count.current);
    count.current += 1;
    set((now) => addSticker(also(now), fresh));
    setPicked(fresh.id);
    say(t("{sticker} is on the page. Arrow keys move it, plus and minus change its size, R turns it, Delete peels it off.", { sticker: stickerName(fresh) }));
    if (byKey) requestAnimationFrame(() => requestAnimationFrame(() => stage.current?.focusSticker(fresh.id)));
    return true;
  };

  return { picked, one, pick: setPicked, change, peel, stick, said, say };
}
export type Stickers = ReturnType<typeof useStickers>;
