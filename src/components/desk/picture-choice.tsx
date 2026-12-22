"use client";
import { CircleUserRound, GalleryThumbnails, Image as ImageIcon, Images, Sticker as StickerIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { plural, t } from "@/i18n";
import { Window } from "./window";

export type PictureUse = "profile" | "sticker" | "block" | "background";

/** Pictures that were dropped or pasted onto the workspace. What they are for is asked, not guessed. */
export function PictureChoice({ files, onUse, onClose }: { files: File[]; onUse: (use: PictureUse) => void; onClose: () => void }) {
  const [address] = useState(() => URL.createObjectURL(files[0]));
  const many = files.length > 1;
  useEffect(() => () => URL.revokeObjectURL(address), [address]);
  const uses = [
    { use: "sticker", name: many ? t("As stickers") : t("As a sticker"), Icon: StickerIcon },
    { use: "block", name: many ? t("As a grid of pictures") : t("As a picture between the blocks"), Icon: many ? Images : ImageIcon },
    ...(many
      ? []
      : ([
          { use: "profile", name: t("As the profile picture"), Icon: CircleUserRound },
          { use: "background", name: t("As the background"), Icon: GalleryThumbnails },
        ] as const)),
  ] as const;
  return (
    <Window title={many ? plural(files.length, "Where should {count} picture go?", "Where should {count} pictures go?") : t("Where should the picture go?")} onClose={onClose} className="window-small">
      <div className="choose">
        {/* eslint-disable-next-line @next/next/no-img-element -- a picture from this device */}
        <img src={address} alt="" />
        <ul>
          {uses.map(({ use, name, Icon }) => (
            <li key={use}>
              <button type="button" className="choice" onClick={() => onUse(use)}>
                <Icon size={24} aria-hidden="true" />
                {name}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="note window-note">Moving pictures become still ones. Location and other notes inside the file are left out.</p>
    </Window>
  );
}
