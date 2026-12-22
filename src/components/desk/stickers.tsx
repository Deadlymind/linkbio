"use client";
import { ArrowDownToLine, ArrowUpToLine, Check, Copy, ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Art } from "@/components/page/art";
import { type Hand, StickerSheet } from "@/components/page/cargo";
import { stickerName } from "@/components/page/stage";
import type { Stickers } from "@/components/page/stickers";
import { t } from "@/i18n";
import { uid } from "@/lib/bio/defaults";
import { addAsset, pictureSticker, restack } from "@/lib/bio/edit";
import { fontStack, getFont } from "@/lib/bio/fonts";
import { type ArtGroup, getArt, STICKERS, WORD_MAX } from "@/lib/bio/stickers";
import type { PageDoc, Sticker } from "@/lib/bio/types";
import { Choice, ColourField, PictureButton, readPictures, SliderField, Switch, TextField } from "./fields";
import type { Desk } from "./store";

const GROUPS: readonly { group: ArtGroup; name: string }[] = [
  { group: "pictures", name: "Pictures" },
  { group: "words", name: "Words" },
  { group: "shapes", name: "Shapes" },
];

/** What the picked sticker looks like, and where it lies. */
function Picked({ doc, one, desk, stickers }: { doc: PageDoc; one: Sticker; desk: Desk; stickers: Stickers }) {
  const art = one.art ? getArt(one.art) : undefined;
  const picture = one.assetId ? doc.assets[one.assetId] : null;
  const set = (change: Partial<Sticker>) => stickers.change(one.id, change);
  return (
    <section className="picked" aria-label={t("The picked sticker")}>
      <div className="picked-head">
        <span className="picked-art" style={{ fontFamily: fontStack(getFont(doc.theme.fonts.heading)) }}>
          {art ? (
            <Art art={art} colour={one.colour} second={one.second} text={one.text} bare={one.bare} />
          ) : picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- a picture from this device
            <img src={picture.dataUrl} alt="" />
          ) : null}
        </span>
        <h2 className="panel-title">{stickerName(one)}</h2>
        <div className="editor-tools">
          <button type="button" className="icon-button" title={t("Duplicate")} aria-label={t("Duplicate")} onClick={() => stickers.stick((spot, count) => ({ ...one, id: uid("st"), x: one.x + 18, y: one.y + 18 + (count % 3) * 6 }), null, false)}>
            <Copy size={20} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" title={t("Peel off")} aria-label={t("Peel off")} onClick={() => stickers.peel(one.id)}>
            <Trash2 size={20} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" title={t("Done")} aria-label={t("Done")} onClick={() => stickers.pick(null)}>
            <Check size={21} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="fields">
        {art?.word ? <TextField label="Word on the sticker" value={one.text} max={WORD_MAX} onChange={(text) => set({ text })} /> : null}
        {art ? (
          <div className="pair">
            <ColourField label="Colour" value={one.colour || art.colours[0]} onChange={(colour) => set({ colour })} />
            <ColourField label="Second colour" value={one.second || art.colours[1]} onChange={(second) => set({ second })} />
          </div>
        ) : null}
        <SliderField label="Size" value={one.size} min={24} max={480} unit="px" onChange={(size) => set({ size })} />
        <SliderField label="Turn" value={one.turn} min={-180} max={180} unit="°" onChange={(turn) => set({ turn })} />
        <Choice
          label="Place"
          value={one.behind ? "behind" : "front"}
          onChange={(place) => set({ behind: place === "behind" })}
          options={[
            { value: "front", name: "In front of the texts" },
            { value: "behind", name: "Behind the texts" },
          ]}
        />
        {art?.group === "shapes" ? null : <Switch label="White edge" checked={!one.bare} onChange={(edge) => set({ bare: !edge })} />}
        <Switch label="Mirrored" checked={one.flip} onChange={(flip) => set({ flip })} />
        <div className="stack-do">
          <button type="button" className="text-button" onClick={() => desk.set((now) => restack(now, one.id, true))}>
            <ArrowUpToLine size={18} aria-hidden="true" />
            On top of the others
          </button>
          <button type="button" className="text-button" onClick={() => desk.set((now) => restack(now, one.id, false))}>
            <ArrowDownToLine size={18} aria-hidden="true" />
            Below the others
          </button>
        </div>
      </div>
    </section>
  );
}

/** The sheets to take stickers from, and the settings of the one that is picked. */
export function StickersPanel({ desk, stickers, hand }: { desk: Desk; stickers: Stickers; hand: Hand }) {
  const { doc } = desk;
  const [busy, setBusy] = useState(false);
  const own = async (files: File[]) => {
    setBusy(true);
    const pictures = await readPictures(files, "sticker");
    setBusy(false);
    for (const picture of pictures) stickers.stick((spot) => pictureSticker(picture, spot), null, false, (now) => addAsset(now, picture));
  };
  return (
    <div className="panel-in">
      {stickers.one ? <Picked key={stickers.one.id} doc={doc} one={stickers.one} desk={desk} stickers={stickers} /> : null}
      <div className="sheets">
        <p className="note">Press one, or drag it onto the page.</p>
        {GROUPS.map(({ group, name }) => (
          <section key={group}>
            <h2 className="panel-title">{name}</h2>
            <StickerSheet {...hand} arts={STICKERS.filter((art) => art.group === group)} />
          </section>
        ))}
      </div>
      <PictureButton multiple className="btn btn-line" disabled={busy} onFiles={(files) => void own(files)}>
        <ImagePlus size={20} aria-hidden="true" />
        {busy ? "Reading…" : "Use a picture of your own"}
      </PictureButton>
    </div>
  );
}
