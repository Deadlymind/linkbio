"use client";
import { BringToFront, Check, Minus, Plus, RotateCw, SendToBack, Trash2 } from "lucide-react";
import { t } from "@/i18n";
import type { Sticker } from "@/lib/bio/types";
import { useLocale } from "@/use-locale";
import type { StickerChange } from "./stage";

const turned = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;

/** What can be done to the sticker that is picked, for hands that have no corner handle or keyboard. */
export function StickerBar({ one, onChange, onRemove, onDone, className = "" }: { one: Sticker; onChange: (change: StickerChange) => void; onRemove: () => void; onDone: () => void; className?: string }) {
  useLocale();
  const actions = [
    { name: t("Smaller"), Icon: Minus, run: () => onChange({ size: Math.max(24, Math.round(one.size * 0.85)) }), off: one.size <= 24 },
    { name: t("Larger"), Icon: Plus, run: () => onChange({ size: Math.min(480, Math.round(one.size * 1.18)) }), off: one.size >= 480 },
    { name: t("Turn"), Icon: RotateCw, run: () => onChange({ turn: turned(one.turn + 15) }), off: false },
    one.behind ? { name: t("Bring in front of the texts"), Icon: BringToFront, run: () => onChange({ behind: false }), off: false } : { name: t("Put behind the texts"), Icon: SendToBack, run: () => onChange({ behind: true }), off: false },
    { name: t("Peel off"), Icon: Trash2, run: onRemove, off: false },
    { name: t("Done"), Icon: Check, run: onDone, off: false },
  ];
  return (
    <div className={`sticker-bar ${className}`} role="group" aria-label={t("The picked sticker")}>
      {actions.map(({ name, Icon, run, off }) => (
        <button key={name} type="button" className="icon-button" onClick={run} disabled={off} aria-label={name} title={name}>
          <Icon size={20} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
