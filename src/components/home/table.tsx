"use client";
import { Dices, Undo2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { t } from "@/i18n";
import { Art } from "@/components/page/art";
import { Outfit } from "@/components/page/outfit";
import type { useCarry } from "@/components/page/carry";
import { BLOCK_INFO } from "@/lib/bio/defaults";
import { iconSvg } from "@/lib/bio/icons";
import { STICKERS } from "@/lib/bio/stickers";
import { THEMES } from "@/lib/bio/themes";
import type { Block, BlockType } from "@/lib/bio/types";
import { useLocale } from "@/use-locale";
import { PIECES } from "./pieces";

export type Cargo = { load: "sticker"; art: string } | { load: "theme"; id: string } | { load: "block"; type: BlockType; make: () => Block };

/** The ones that show best what a page can wear. The workspace has them all. */
const SHEET = ["lemon", "cherries", "strawberry", "egg", "mug", "lolly", "mushroom", "daisy", "tulip", "cactus", "rainbow", "sun", "moon", "star", "bolt", "heart", "lips", "eyes", "smiley", "cat", "ghost", "cassette", "camera", "record", "plane", "arrow", "burst", "bubble", "blob", "clover"];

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

type Handle = ReturnType<typeof useCarry<Cargo>>["handle"];
type Props = { handle: Handle; held: Cargo | null; wearing: string; onRemix: () => void; onUndo: () => void; canUndo: boolean; go: ReactNode; bar: ReactNode };

const tabs = [
  { id: "stickers", name: "Stickers" },
  { id: "outfits", name: "Outfits" },
  { id: "blocks", name: "Blocks" },
] as const;

/** Everything that lies around the phone. On a small screen it is a tray at the bottom with three tabs. */
export function Table({ handle, held, wearing, onRemix, onUndo, canUndo, go, bar }: Props) {
  useLocale();
  const [open, setOpen] = useState<(typeof tabs)[number]["id"]>("stickers");
  return (
    <div className="tray" data-cover="">
      {bar ?? (
        <div className="tray-tabs">
          <div role="group" aria-label={t("What to put on the phone")}>
            {tabs.map(({ id, name }) => (
              <button key={id} type="button" aria-pressed={open === id} onClick={() => setOpen(id)}>
                {name}
              </button>
            ))}
          </div>
          <button type="button" className="icon-button" onClick={onRemix} aria-label={t("Remix")} title={t("Remix")}>
            <Dices size={22} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" onClick={onUndo} disabled={!canUndo} aria-label={t("Undo")} title={canUndo ? t("Undo") : t("Nothing to undo yet")}>
            <Undo2 size={22} aria-hidden="true" />
          </button>
        </div>
      )}

      <section className={`table-stickers ${open === "stickers" ? "is-open" : ""}`} aria-labelledby="table-stickers">
        <h2 id="table-stickers" className="table-title">
          Stickers
        </h2>
        <ul className="sheet">
          {SHEET.map((id) => {
            const art = STICKERS.find((one) => one.id === id);
            if (!art) return null;
            const away = held?.load === "sticker" && held.art === id;
            return (
              <li key={id}>
                <button type="button" className={away ? "is-away" : undefined} aria-label={t(art.name)} title={t(art.name)} {...handle({ load: "sticker", art: id })}>
                  <Art art={art} text={art.word ? t(art.word.text) : undefined} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`table-outfits ${open === "outfits" ? "is-open" : ""}`} aria-labelledby="table-outfits">
        <div className="table-row">
          <h2 id="table-outfits" className="table-title">
            Outfits
          </h2>
          <button type="button" className="btn btn-small" onClick={onRemix}>
            <Dices size={19} aria-hidden="true" />
            Remix
          </button>
        </div>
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
      </section>

      <section className={`table-blocks ${open === "blocks" ? "is-open" : ""}`} aria-labelledby="table-blocks">
        <h2 id="table-blocks" className="table-title">
          Blocks
        </h2>
        <ul className="pieces">
          {PIECES.map((piece) => (
            <li key={piece.type}>
              <button type="button" className={`piece ${held?.load === "block" && held.type === piece.type ? "is-away" : ""}`} {...handle({ load: "block", ...piece })}>
                <Piece type={piece.type} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="tray-go">{go}</div>
    </div>
  );
}
