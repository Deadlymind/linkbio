"use client";
/** The fields of the workspace. Each one can be typed into key by key, and says what is wrong in words. */
import { Check, ImagePlus, Trash2 } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { t } from "@/i18n";
import { closeFlyout, Flyout } from "@/components/site/flyout";
import { toast } from "@/kit";
import { cleanHex, isHex } from "@/lib/bio/color";
import { FONTS, fontStack, getFont } from "@/lib/bio/fonts";
import { ICON_GROUPS, iconSvg } from "@/lib/bio/icons";
import { ACCEPT, fileToAsset, ImageError, type ImageRole } from "@/lib/bio/images";
import { suggestUrl } from "@/lib/bio/links";
import type { Asset } from "@/lib/bio/types";
import { checkUrl } from "@/lib/bio/url";

type Common = { label: string; hint?: ReactNode; error?: ReactNode };

/** Label, field and what there is to say about it. */
function Row({ id, label, hint, error, side, children }: Common & { id: string; side?: ReactNode; children: ReactNode }) {
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        {side}
      </div>
      {children}
      {error || hint ? (
        <p id={`${id}-note`} className={`note ${error ? "note-bad" : ""}`}>
          {error || hint}
        </p>
      ) : null}
    </div>
  );
}
const noted = (id: string, { hint, error }: Pick<Common, "hint" | "error">) => (error || hint ? `${id}-note` : undefined);

type TextProps = Common & {
  value: string;
  onChange: (value: string) => void;
  max?: number;
  /** More than one line. */
  rows?: number;
  placeholder?: string;
  dir?: "ltr" | "rtl" | "auto";
  mode?: "text" | "email" | "tel" | "url";
  onBlur?: () => void;
};

export function TextField({ label, value, onChange, max = 120, rows, placeholder, hint, error, dir = "auto", mode, onBlur }: TextProps) {
  const id = useId();
  const common = {
    id,
    className: "input",
    value,
    maxLength: max,
    placeholder,
    dir,
    inputMode: mode,
    autoComplete: "off",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": noted(id, { hint, error }),
    onBlur,
  } as const;
  return (
    <Row id={id} label={label} hint={hint} error={error} side={value.length > max * 0.8 ? <span className="field-count">{`${value.length} / ${max}`}</span> : null}>
      {rows ? <textarea {...common} rows={rows} onChange={(event) => onChange(event.target.value)} /> : <input {...common} type="text" onChange={(event) => onChange(event.target.value)} />}
    </Row>
  );
}

type LinkProps = Common & { value: string; onChange: (value: string) => void; web?: boolean; placeholder?: string; labelHidden?: boolean };

/** An address. It is checked while somebody types, and complains only once they have stopped. */
export function LinkField({ label, value, onChange, web = false, hint, placeholder = "https://example.com", labelHidden = false }: LinkProps) {
  const id = useId();
  const [writing, setWriting] = useState(false);
  const checked = value.trim() ? checkUrl(value, { webOnly: web }) : null;
  const better = checked && !checked.ok ? suggestUrl(value) : null;
  // Half an address is no mistake yet. A kind of address that is not allowed is one from the colon on.
  const early = writing && value.trim().length < 12 && !better && checked && !checked.ok && checked.reason !== "scheme";
  const wrong = checked && !checked.ok && !early ? checked.message : "";
  const note = wrong || (checked?.ok && checked.note ? t(checked.note) : "") || hint;
  return (
    <div className="field">
      <div className={labelHidden ? "unseen" : "field-head"}>
        <label htmlFor={id}>{label}</label>
      </div>
      <input
        id={id}
        className="input"
        type="text"
        inputMode="url"
        dir="ltr"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={2000}
        value={value}
        placeholder={placeholder}
        aria-invalid={wrong ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        onFocus={() => setWriting(true)}
        onBlur={() => setWriting(false)}
        onChange={(event) => onChange(event.target.value)}
      />
      {note ? (
        <p id={`${id}-note`} className={`note ${wrong ? "note-bad" : ""}`}>
          {note}
        </p>
      ) : null}
      {better ? (
        <button type="button" className="text-button field-better" onClick={() => onChange(better)}>
          <Check size={18} aria-hidden="true" />
          <span>
            {t("Use {address}", { address: better })}
          </span>
        </button>
      ) : null}
    </div>
  );
}

/** A colour, picked or typed. Three digits count too, but only once somebody leaves the field: they may be the first three of six. */
export function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const hashed = (text: string) => (text.startsWith("#") ? text : `#${text}`);
  return (
    <div className="field colour">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
      </div>
      <div className="colour-in">
        <span className="colour-chip" style={{ background: value }}>
          <input type="color" value={cleanHex(value, "#000000")} aria-label={t("{name}, colour picker", { name: t(label) })} onChange={(event) => onChange(event.target.value)} />
        </span>
        <input
          id={id}
          className="input"
          type="text"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          maxLength={7}
          value={typed ?? value}
          aria-invalid={typed !== null && !isHex(hashed(typed)) ? true : undefined}
          onChange={(event) => {
            const text = event.target.value.trim();
            if (/^#?[0-9a-f]{6}$/i.test(text)) {
              setTyped(null);
              onChange(cleanHex(hashed(text), value));
            } else setTyped(text);
          }}
          onBlur={() => {
            if (typed && isHex(hashed(typed))) onChange(cleanHex(hashed(typed), value));
            setTyped(null);
          }}
        />
      </div>
    </div>
  );
}

type SliderProps = { label: string; value: number; onChange: (value: number) => void; min: number; max: number; step?: number; unit?: string };

/** A slider with the number next to it. */
export function SliderField({ label, value, onChange, min, max, step = 1, unit }: SliderProps) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div className="field slider">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
      </div>
      <div className="slider-in">
        <input id={id} type="range" min={min} max={max} step={step} value={value} style={{ "--at": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(event) => onChange(Number(event.target.value))} />
        <span className="slider-number" dir="ltr">
          <input
            className="input"
            type="text"
            inputMode={step % 1 || min < 0 ? "text" : "numeric"}
            value={typed ?? String(value)}
            aria-label={t("{name}, number", { name: t(label) })}
            onChange={(event) => {
              const text = event.target.value;
              const number = Number(text.replace(",", "."));
              setTyped(text);
              if (text.trim() && Number.isFinite(number) && number >= min && number <= max) onChange(number);
            }}
            onBlur={() => {
              const number = Number((typed ?? "").replace(",", "."));
              if (typed?.trim() && Number.isFinite(number)) onChange(Math.max(min, Math.min(max, number)));
              setTyped(null);
            }}
            onKeyDown={(event) => {
              const by = event.key === "ArrowUp" ? step : event.key === "ArrowDown" ? -step : 0;
              if (!by) return;
              event.preventDefault();
              setTyped(null);
              onChange(Math.max(min, Math.min(max, Math.round((value + by) * 100) / 100)));
            }}
          />
          {unit ? <span aria-hidden="true">{unit}</span> : null}
        </span>
      </div>
    </div>
  );
}

export type Option<T extends string> = { value: T; name: string; draw?: ReactNode };

/** One of a few. They lie side by side, so that all of them can be seen. */
export function Choice<T extends string>({ label, value, onChange, options, className = "" }: { label: string; value: T; onChange: (value: T) => void; options: readonly Option<T>[]; className?: string }) {
  const name = useId();
  return (
    <fieldset className={`choices ${options.some((one) => one.draw) ? "has-pictures" : ""} ${className}`}>
      <legend className="legend">{label}</legend>
      <div className="choices-in">
        {options.map((one) => (
          <label key={one.value}>
            <input type="radio" className="unseen" name={name} checked={one.value === value} onChange={() => onChange(one.value)} />
            {one.draw}
            <span>{one.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Switch({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (checked: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div className="switch">
      <div>
        <label htmlFor={id}>{label}</label>
        {hint ? (
          <p id={`${id}-note`} className="note">
            {hint}
          </p>
        ) : null}
      </div>
      <input id={id} type="checkbox" role="switch" checked={checked} aria-describedby={hint ? `${id}-note` : undefined} onChange={(event) => onChange(event.target.checked)} />
    </div>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, hint, own = false }: { label: string; value: T; onChange: (value: T) => void; options: readonly { value: T; name: string }[]; hint?: ReactNode; /** The names are names, not texts of the app. */ own?: boolean }) {
  const id = useId();
  return (
    <Row id={id} label={label} hint={hint}>
      <select id={id} className="input" value={value} translate={own ? "no" : undefined} aria-describedby={noted(id, { hint })} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((one) => (
          <option key={one.value} value={one.value}>
            {one.name}
          </option>
        ))}
      </select>
    </Row>
  );
}

/** A moment as the field for date and time writes it, in the time zone of this device. */
function local(iso: string): string {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "";
  const two = (number: number) => String(number).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** Date and time. While a year is typed it is 2, 20 and 202 for a moment: only a plausible one is taken over. */
export function DateField({ label, value, onChange, hint, error, clear }: Common & { value: string; onChange: (iso: string) => void; clear?: boolean }) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <Row
      id={id}
      label={label}
      hint={hint}
      error={error}
      side={
        clear && value ? (
          <button type="button" className="text-button field-clear" onClick={() => onChange("")}>
            Clear
          </button>
        ) : null
      }
    >
      <input
        id={id}
        className="input"
        type="datetime-local"
        value={typed ?? local(value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={noted(id, { hint, error })}
        onChange={(event) => {
          const text = event.target.value;
          setTyped(text);
          const date = new Date(text);
          if (!text) {
            if (clear && !event.target.validity.badInput) onChange("");
          } else if (!Number.isNaN(date.getTime()) && date.getFullYear() >= 1970) onChange(date.toISOString());
        }}
        onBlur={() => setTyped(null)}
      />
    </Row>
  );
}

/** Says why a picture did not make it onto the page. */
export const noPicture = (error: unknown, name: string) => toast.error(t(error instanceof ImageError ? error.message : "This image could not be added."), { description: name });

/** Reads pictures from a file field. Says which ones could not be read, and why. */
export async function readPictures(files: readonly File[], role: ImageRole): Promise<Asset[]> {
  const assets: Asset[] = [];
  for (const file of files) {
    try {
      assets.push(await fileToAsset(file, role));
    } catch (error) {
      noPicture(error, file.name);
    }
  }
  return assets;
}

/** A button that asks for pictures. */
export function PictureButton({ children, multiple = false, onFiles, className = "btn btn-small", disabled }: { children: ReactNode; multiple?: boolean; onFiles: (files: File[]) => void; className?: string; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => input.current?.click()}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={ACCEPT}
        multiple={multiple}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          // The same file can then be picked twice in a row.
          event.currentTarget.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}

/** One picture: put in, replaced or taken out. */
export function PictureField({ label, asset, role, onPick, onClear, hint, wide = false }: Common & { asset: Asset | null | undefined; role: ImageRole; onPick: (asset: Asset) => void; onClear: () => void; wide?: boolean }) {
  const [busy, setBusy] = useState(false);
  const read = async (files: File[]) => {
    setBusy(true);
    const [picture] = await readPictures(files.slice(0, 1), role);
    setBusy(false);
    if (picture) onPick(picture);
  };
  return (
    <div className="field" role="group" aria-label={t(label)}>
      <span className="legend">{label}</span>
      <div className="picture-in">
        <span className={`picture-is ${wide ? "is-wide" : ""}`}>
          {asset ? (
            // eslint-disable-next-line @next/next/no-img-element -- a picture from this device
            <img src={asset.dataUrl} alt="" />
          ) : (
            <ImagePlus size={22} aria-hidden="true" />
          )}
        </span>
        <PictureButton onFiles={(files) => void read(files)} disabled={busy}>
          {busy ? "Reading…" : asset ? "Replace" : "Choose image"}
        </PictureButton>
        {asset ? (
          <button type="button" className="icon-button" onClick={onClear} aria-label={t("Remove {name}", { name: t(label) })} title={t("Remove")}>
            <Trash2 size={20} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {hint ? <p className="note">{hint}</p> : null}
    </div>
  );
}

const spoken = (icon: string) => t(icon.replace(/-/g, " "));

export function IconField({ value, onChange }: { value: string; onChange: (icon: string) => void }) {
  return (
    <div className="field">
      <span className="legend">Icon</span>
      <Flyout
        className="input pick"
        sheetClass="icons"
        label={t("{name}: {what}", { name: t("Icon"), what: spoken(value) })}
        title={t("Icon")}
        button={
          <>
            <span className="glyph" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg(value, { size: 21 }) }} />
            {spoken(value)}
          </>
        }
      >
        {ICON_GROUPS.map((group) => (
          <section key={group.label}>
            <h3>{group.label}</h3>
            <div>
              {group.icons.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  aria-label={spoken(icon)}
                  title={spoken(icon)}
                  aria-pressed={icon === value}
                  onClick={(event) => {
                    onChange(icon);
                    closeFlyout(event.currentTarget);
                  }}
                  dangerouslySetInnerHTML={{ __html: iconSvg(icon, { size: 21 }) }}
                />
              ))}
            </div>
          </section>
        ))}
      </Flyout>
    </div>
  );
}

const FONT_GROUPS = [
  { name: "Sans-serif", kinds: ["sans"] },
  { name: "Serif", kinds: ["serif"] },
  { name: "Display and handwriting", kinds: ["display", "hand"] },
  { name: "Monospace", kinds: ["mono"] },
] as const;

/** Typefaces, each written in itself. They are loaded when the list opens. */
export function FontField({ label, value, onChange }: { label: string; value: string; onChange: (font: string) => void }) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const name = useId();
  const font = getFont(value);
  useEffect(() => {
    const sheet = list.current?.closest<HTMLElement>("[popover]");
    if (!sheet) return;
    const toggled = (event: Event) => setOpen((event as ToggleEvent).newState === "open");
    sheet.addEventListener("beforetoggle", toggled);
    return () => sheet.removeEventListener("beforetoggle", toggled);
  }, []);
  return (
    <div className="field">
      <span className="legend">{label}</span>
      <Flyout
        className="input pick"
        sheetClass="fonts"
        label={t("{name}: {what}", { name: t(label), what: font.file ? font.label : t(font.label) })}
        title={t(label)}
        button={
          <span translate={font.file ? "no" : undefined} style={{ fontFamily: fontStack(font), fontWeight: font.bold }}>
            {font.label}
          </span>
        }
      >
        <div ref={list}>
          {open
            ? FONT_GROUPS.map((group) => (
                <fieldset key={group.name}>
                  <legend>{group.name}</legend>
                  {FONTS.filter((one) => (group.kinds as readonly string[]).includes(one.kind)).map((one) => (
                    <label key={one.id} className="choice">
                      <input type="radio" className="unseen" name={name} checked={one.id === value} onChange={() => onChange(one.id)} />
                      <span translate={one.file ? "no" : undefined} style={{ fontFamily: fontStack(one), fontWeight: one.bold }}>
                        {one.label}
                      </span>
                    </label>
                  ))}
                </fieldset>
              ))
            : null}
        </div>
      </Flyout>
    </div>
  );
}
