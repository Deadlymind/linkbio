"use client";
import { Dices, RotateCcw, Undo2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { t } from "@/i18n";
import { type Hand, Piece, StickerSheet, Wardrobe } from "@/components/page/cargo";
import { STICKERS } from "@/lib/bio/stickers";
import { useLocale } from "@/use-locale";
import { PIECES } from "./pieces";

/** The ones that show best what a page can wear. The workspace has them all. */
const SHEET = ["lemon", "cherries", "strawberry", "egg", "mug", "lolly", "mushroom", "daisy", "tulip", "cactus", "rainbow", "sun", "moon", "star", "bolt", "heart", "lips", "eyes", "smiley", "cat", "ghost", "cassette", "camera", "record", "plane", "arrow", "burst", "bubble", "blob", "clover"];
const ARTS = SHEET.flatMap((id) => STICKERS.find((one) => one.id === id) ?? []);

type Props = Hand & { wearing: string; onRemix: () => void; onBack: () => void; canUndo: boolean; again: boolean; go: ReactNode; bar: ReactNode };

const tabs = [
  { id: "stickers", name: "Stickers" },
  { id: "outfits", name: "Outfits" },
  { id: "blocks", name: "Blocks" },
] as const;

/** Everything that lies around the phone. On a small screen it is a tray at the bottom with three tabs. */
export function Table({ handle, held, wearing, onRemix, onBack, canUndo, again, go, bar }: Props) {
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
          <button type="button" className="icon-button" onClick={onBack} disabled={!canUndo && !again} aria-label={again ? t("Start again") : t("Undo")} title={again ? t("Start again") : canUndo ? t("Undo") : t("Nothing to undo yet")}>
            {again ? <RotateCcw size={22} aria-hidden="true" /> : <Undo2 size={22} aria-hidden="true" />}
          </button>
        </div>
      )}

      <section className={`table-stickers ${open === "stickers" ? "is-open" : ""}`} aria-labelledby="table-stickers">
        <h2 id="table-stickers" className="table-title">
          Stickers
        </h2>
        <StickerSheet arts={ARTS} handle={handle} held={held} />
        <p className="table-hint">Press one, or drag it onto the phone.</p>
      </section>

      <section className={`table-outfits ${open === "outfits" ? "is-open" : ""}`} aria-labelledby="table-outfits">
        <div className="table-row">
          <h2 id="table-outfits" className="table-title">
            Outfits
          </h2>
          <button type="button" className="btn btn-lime" onClick={onRemix}>
            <Dices size={20} aria-hidden="true" />
            Remix
          </button>
        </div>
        <Wardrobe handle={handle} held={held} wearing={wearing} />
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
