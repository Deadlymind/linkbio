import { useMemo } from "react";
import { type Art as Drawing, getArt, stickerSvg, type StickerLook } from "@/lib/bio/stickers";

type Props = StickerLook & { art: string | Drawing; className?: string };

/** One sticker of the set as a picture. It says nothing by itself: its name stands next to it. */
export function Art({ art, className = "", colour, second, text, bare, font }: Props) {
  const html = useMemo(() => {
    const drawing = typeof art === "string" ? getArt(art) : art;
    return drawing ? stickerSvg(drawing, { colour, second, text, bare, font }) : "";
  }, [art, colour, second, text, bare, font]);
  return <span className={`art ${className}`} aria-hidden="true" translate="no" dangerouslySetInnerHTML={{ __html: html }} />;
}
