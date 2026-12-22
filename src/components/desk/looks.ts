"use client";
/** Remix, and the strip of looks a page has had. The strip is kept on this device, apart from the pages. */
import { useEffect, useRef, useState } from "react";
import { readKey, writeKey } from "@/kit";
import { lookOf, sameAs, wearLook } from "@/lib/bio/edit";
import { normalizeDoc } from "@/lib/bio/normalize";
import { type Locks, type Look, surprise } from "@/lib/bio/remix";
import { AVATAR_SHAPES, type PageDoc } from "@/lib/bio/types";
import { LOOKS } from "@/lib/kept";
import type { Desk } from "./store";

const MOST = 16;

/** What is stored may come from another version. It goes through the same gate as a stored page. */
function readLooks(stored: unknown): Look[] {
  if (!Array.isArray(stored)) return [];
  return stored.slice(0, MOST).flatMap((one: Partial<Look> | null) => {
    if (!one || typeof one !== "object" || !one.theme) return [];
    const { theme } = normalizeDoc({ profile: {}, blocks: [], theme: one.theme });
    // The picture of a background belongs to a page. Whether this page has it is seen when the look is put on.
    const imageId = typeof one.theme.background?.imageId === "string" ? one.theme.background.imageId : null;
    const type = one.theme.background?.type === "image" && imageId ? "image" : theme.background.type;
    return [{ theme: { ...theme, background: { ...theme.background, type, imageId } }, avatarShape: AVATAR_SHAPES.find((shape) => shape === one.avatarShape) ?? "circle" }];
  });
}

export function useLooks({ doc, set }: Pick<Desk, "doc" | "set">) {
  const [looks, setLooks] = useState<Look[]>([]);
  const [locks, setLocks] = useState<Locks>({});
  const read = useRef(false);

  useEffect(() => {
    let active = true;
    readKey<unknown>(LOOKS).then(
      (stored) => {
        if (!active) return;
        read.current = true;
        const earlier = readLooks(stored);
        if (earlier.length) setLooks((now) => [...now, ...earlier.filter((one) => !now.some((other) => sameAs(one, other)))].slice(0, MOST));
      },
      () => {
        read.current = true;
      },
    );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    // Nothing is written before the earlier ones have been read.
    if (read.current && looks.length) writeKey(LOOKS, looks).catch(() => undefined);
  }, [looks]);

  const put = (look: Look) => set((now) => wearLook(now, look));
  return {
    looks,
    locks,
    setLocks,
    put,
    remix: () => {
      const now = lookOf(doc);
      const next = surprise(Math.floor(Math.random() * 2 ** 31), now, locks);
      put(next);
      // The look before the first press belongs in the strip too: it may be the one somebody wants back.
      setLooks((list) => [next, ...(list.some((one) => sameAs(one, now)) ? list : [now, ...list])].slice(0, MOST));
    },
  };
}
export type Looks = ReturnType<typeof useLooks>;

/** Whether a look is the one the page wears. */
export const wears = (doc: PageDoc, look: Look): boolean => sameAs(lookOf(doc), look);
