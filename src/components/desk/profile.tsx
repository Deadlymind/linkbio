"use client";
import { Crop as CropIcon, Trash2 } from "lucide-react";
import type { CSSProperties } from "react";
import { t } from "@/i18n";
import { AVATAR_OUTLINE } from "@/lib/bio/css";
import { AVATAR_SHAPES, type Asset, type AvatarShape, type Profile } from "@/lib/bio/types";
import { Choice, PictureButton, SliderField, Switch, TextField } from "./fields";
import type { Desk } from "./store";

const SHAPE_NAMES: Record<AvatarShape, string> = { circle: "Circle", rounded: "Rounded", square: "Square", blob: "Blob", arch: "Arch", flower: "Flower", burst: "Burst" };

/** The picture, the name and what stands below it. */
export function ProfileFields({ desk, onPicture }: { desk: Desk; onPicture: (source: File | Asset) => void }) {
  const { profile, assets } = desk.doc;
  const picture = profile.avatarId ? assets[profile.avatarId] : null;
  const set = (change: Partial<Profile>, label?: string) => desk.set((now) => ({ ...now, profile: { ...now.profile, ...change } }), label && `profile ${label}`);
  return (
    <div className="fields">
      <div className="field" role="group" aria-label={t("Profile picture")}>
        <span className="legend">Profile picture</span>
        <div className="picture-in">
          <span className="picture-is is-large" style={AVATAR_OUTLINE[profile.avatarShape] as CSSProperties}>
            {picture ? (
              // eslint-disable-next-line @next/next/no-img-element -- a picture from this device
              <img src={picture.dataUrl} alt="" />
            ) : null}
          </span>
          <div className="picture-do">
            <PictureButton onFiles={([file]) => onPicture(file)}>{picture ? "Replace picture" : "Add picture"}</PictureButton>
            {picture ? (
              <>
                <button type="button" className="icon-button" onClick={() => onPicture(picture)} aria-label={t("Crop")} title={t("Crop")}>
                  <CropIcon size={20} aria-hidden="true" />
                </button>
                <button type="button" className="icon-button" onClick={() => set({ avatarId: null })} aria-label={t("Remove picture")} title={t("Remove picture")}>
                  <Trash2 size={20} aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>
      {picture ? (
        <>
          <Choice
            label="Picture shape"
            className="shapes"
            value={profile.avatarShape}
            onChange={(avatarShape) => set({ avatarShape })}
            options={AVATAR_SHAPES.map((value) => ({ value, name: SHAPE_NAMES[value], draw: <i className="shape" style={AVATAR_OUTLINE[value] as CSSProperties} aria-hidden="true" /> }))}
          />
          <SliderField label="Picture size" value={profile.avatarSize} min={56} max={160} step={2} unit="px" onChange={(avatarSize) => set({ avatarSize }, "size")} />
          <Switch label="Ring around the picture" checked={profile.avatarRing} onChange={(avatarRing) => set({ avatarRing })} />
        </>
      ) : null}
      <TextField label="Display name" value={profile.name} max={80} onChange={(name) => set({ name }, "name")} />
      <TextField label="Handle or tagline" value={profile.handle} max={60} placeholder="@yourname" onChange={(handle) => set({ handle }, "handle")} />
      <TextField label="Short bio" rows={3} value={profile.bio} max={400} onChange={(bio) => set({ bio }, "bio")} />
      <Switch label="Verified-style badge" hint="A small check mark next to the name. It is decoration, not proof of anything, so use it honestly." checked={profile.verified} onChange={(verified) => set({ verified })} />
    </div>
  );
}
