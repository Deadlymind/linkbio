"use client";

import { useRef, useState } from "react";
import { Crop, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ACCEPT, loadImage } from "@/lib/bio/images";
import type { AvatarShape, PageDoc } from "@/lib/bio/types";
import { cn } from "@/lib/utils";
import { AvatarCropper } from "./avatar-cropper";
import { Segmented, SliderField, SwitchField, TextField } from "./fields";
import type { DocStore } from "./use-doc";

const SHAPE_CLASS: Record<AvatarShape, string> = {
  circle: "rounded-full",
  rounded: "rounded-[26%]",
  square: "rounded-[4px]",
  blob: "[border-radius:42%_58%_55%_45%/48%_42%_58%_52%]",
};

export function ProfileEditor({ doc, store }: { doc: PageDoc; store: DocStore }) {
  const p = doc.profile;
  const input = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState<{ image: HTMLImageElement; name: string } | null>(null);
  const avatar = p.avatarId ? doc.assets[p.avatarId] : null;

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Choose an image file (PNG, JPEG, WebP, GIF or SVG).");
    if (file.size > 25 * 1024 * 1024) return toast.error("This image is larger than 25 MB. Choose a smaller one.");
    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      if (!image.naturalWidth) throw new Error("no size");
      setCropping({ image, name: file.name });
    } catch {
      URL.revokeObjectURL(url);
      toast.error("This file could not be read as an image.");
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  async function recrop() {
    if (!avatar) return;
    try {
      setCropping({ image: await loadImage(avatar.dataUrl), name: avatar.name });
    } catch {
      toast.error("The picture could not be opened.");
    }
  }

  const closeCropper = () => {
    if (cropping?.image.src.startsWith("blob:")) URL.revokeObjectURL(cropping.image.src);
    setCropping(null);
  };

  return (
    <section aria-labelledby="profile-heading" className="rounded-xl border bg-card p-3">
      <h2 id="profile-heading" className="mb-3 font-sans text-sm font-semibold">
        Profile
      </h2>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className={cn("bg-checker grid size-16 shrink-0 place-items-center overflow-hidden border", SHAPE_CLASS[p.avatarShape])}>
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local data URL
              <img src={avatar.dataUrl} alt="" className="size-full object-cover" />
            ) : (
              <ImagePlus className="size-5 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={input} type="file" accept={ACCEPT} className="sr-only" aria-label="Choose a profile picture" onChange={(e) => void pick(e.target.files?.[0])} />
            <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
              <ImagePlus /> {avatar ? "Replace picture" : "Add picture"}
            </Button>
            {avatar ? (
              <>
                <Button type="button" variant="ghost" size="sm" onClick={() => void recrop()}>
                  <Crop /> Crop
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => store.setProfile({ avatarId: null })}>
                  <Trash2 /> Remove
                </Button>
              </>
            ) : null}
          </div>
        </div>
        {avatar ? (
          <>
            <Segmented
              label="Picture shape"
              value={p.avatarShape}
              onChange={(avatarShape) => store.setProfile({ avatarShape })}
              options={[
                { value: "circle", label: "Circle" },
                { value: "rounded", label: "Rounded" },
                { value: "square", label: "Square" },
                { value: "blob", label: "Blob" },
              ]}
            />
            <div className="grid grid-cols-2 items-end gap-3">
              <SliderField label="Picture size" value={p.avatarSize} min={56} max={160} step={4} unit=" px" onChange={(avatarSize) => store.setProfile({ avatarSize }, "avatar-size")} />
              <div className="pb-1.5">
                <SwitchField label="Accent ring" checked={p.avatarRing} onChange={(avatarRing) => store.setProfile({ avatarRing })} />
              </div>
            </div>
          </>
        ) : null}
        <TextField label="Display name" value={p.name} maxLength={80} onChange={(name) => store.setProfile({ name }, "name")} />
        <TextField label="Handle or tagline" value={p.handle} maxLength={60} placeholder="@yourname" onChange={(handle) => store.setProfile({ handle }, "handle")} />
        <TextField label="Short bio" multiline rows={3} value={p.bio} maxLength={400} onChange={(bio) => store.setProfile({ bio }, "bio")} />
        <SwitchField
          label="Verified-style badge"
          hint="A small check mark next to the name. It is decoration, not proof of anything, so use it honestly."
          checked={p.verified}
          onChange={(verified) => store.setProfile({ verified })}
        />
      </div>
      {cropping ? (
        <AvatarCropper
          image={cropping.image}
          name={cropping.name}
          shape={p.avatarShape}
          onCancel={closeCropper}
          onApply={(asset) => {
            store.withAsset(asset, (d, id) => ({ ...d, profile: { ...d.profile, avatarId: id } }));
            closeCropper();
          }}
        />
      ) : null}
    </section>
  );
}
