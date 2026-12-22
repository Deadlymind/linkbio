"use client";
import { t } from "@/i18n";
import { contrast } from "@/lib/bio/color";
import { BLOCK_INFO } from "@/lib/bio/defaults";
import { iconSvg } from "@/lib/bio/icons";
import type { Art as Drawing } from "@/lib/bio/stickers";
import { THEMES } from "@/lib/bio/themes";
import type { Block, BlockType } from "@/lib/bio/types";
import { Art } from "./art";
import type { useCarry } from "./carry";
import { Outfit } from "./outfit";
import { stickerName } from "./stage";

/** What lies next to the phone and can be put on the page. */
export type Cargo = { load: "sticker"; art: string } | { load: "theme"; id: string } | { load: "block"; type: BlockType; make: () => Block };
type Carry = ReturnType<typeof useCarry<Cargo>>;
export type Hand = Pick<Carry, "handle" | "held">;

export const Piece = ({ type }: { type: BlockType }) => (
  <>
    <span className="piece-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg(BLOCK_INFO[type].icon, { size: 20 }) }} />
    <span>{t(BLOCK_INFO[type].label)}</span>
  </>
);

/** What a cargo looks like in the hand. */
export function drawCargo(cargo: Cargo) {
  if (cargo.load === "sticker") return <Art art={cargo.art} />;
  if (cargo.load === "theme") {
    const theme = THEMES.find((one) => one.id === cargo.id)?.theme;
    return theme ? (
      <span className="in-hand-outfit">
        <Outfit theme={theme} />
      </span>
    ) : null;
  }
  return (
    <span className="piece">
      <Piece type={cargo.type} />
    </span>
  );
}

/** A shape has no white edge. Some are too dark for the sheet in the dark theme. */
const isDim = (art: Drawing) => art.group === "shapes" && contrast(art.colours[0], "#3f1732") < 2;

/** Stickers on their backing paper. One that is in the hand leaves its place empty. */
export function StickerSheet({ arts, handle, held }: Hand & { arts: readonly Drawing[] }) {
  return (
    <ul className="sheet">
      {arts.map((art) => {
        const text = art.word ? t(art.word.text) : "";
        const name = stickerName({ art: art.id, text });
        return (
          <li key={art.id}>
            <button type="button" className={held?.load === "sticker" && held.art === art.id ? "is-away" : undefined} aria-label={name} title={name} {...handle({ load: "sticker", art: art.id })}>
              <Art art={art} text={text || undefined} className={isDim(art) ? "is-dim" : ""} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The twelve outfits. */
export function Wardrobe({ handle, held, wearing }: Hand & { wearing: string }) {
  return (
    <ul className="wardrobe">
      {THEMES.map(({ id, name, theme }) => (
        <li key={id}>
          <button type="button" aria-pressed={wearing === id} className={held?.load === "theme" && held.id === id ? "is-away" : undefined} {...handle({ load: "theme", id })}>
            <Outfit theme={theme} />
            <span>{name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
