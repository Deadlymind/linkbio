"use client";

import { useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AlertCircle, Check, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cleanHex, isHex } from "@/lib/bio/color";
import { ICON_GROUPS, iconSvg } from "@/lib/bio/icons";
import { ACCEPT, fileToAsset, ImageError } from "@/lib/bio/images";
import type { ImageRole } from "@/lib/bio/images";
import type { Asset } from "@/lib/bio/types";
import { checkUrl } from "@/lib/bio/url";
import { cn } from "@/lib/utils";

/** One of the bundled page icons, drawn from the same SVG the export uses. */
export function PageIcon({ name, size = 16, className }: { name: string; size?: number; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-grid shrink-0 place-items-center", className)} dangerouslySetInnerHTML={{ __html: iconSvg(name, { size }) }} />;
}

export function Field({ label, htmlFor, hint, error, children, className, action }: { label: ReactNode; htmlFor?: string; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
          {label}
        </Label>
        {action}
      </div>
      {children}
      {error ? (
        <p className="flex items-start gap-1 text-xs text-destructive" role="alert">
          <AlertCircle className="mt-0.5 size-3 shrink-0" /> {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, userPlaceholder, multiline, rows = 3, maxLength, hint, error, type = "text", dir, inputMode, autoComplete = "off" }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  userPlaceholder?: boolean;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  hint?: ReactNode;
  error?: ReactNode;
  type?: string;
  dir?: "ltr" | "rtl" | "auto";
  inputMode?: "text" | "email" | "tel" | "url" | "numeric";
  autoComplete?: string;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} action={maxLength && value.length > maxLength * 0.8 ? <span className="tabular text-[11px] text-muted-foreground">{value.length}/{maxLength}</span> : undefined}>
      {multiline ? (
        <Textarea id={id} value={value} rows={rows} maxLength={maxLength} placeholder={placeholder} translate={userPlaceholder ? "no" : undefined} dir={dir ?? "auto"} onChange={(e) => onChange(e.target.value)} className="min-h-0 resize-y" aria-invalid={error ? true : undefined} />
      ) : (
        <Input id={id} type={type} value={value} maxLength={maxLength} placeholder={placeholder} translate={userPlaceholder ? "no" : undefined} dir={dir ?? "auto"} inputMode={inputMode} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} />
      )}
    </Field>
  );
}

/** A link input that checks the address as you type and explains what is wrong. */
export function UrlField({ label, value, onChange, placeholder = "https://example.com", webOnly, optional, hint }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  webOnly?: boolean;
  optional?: boolean;
  hint?: ReactNode;
}) {
  const id = useId();
  const empty = !value.trim();
  const result = empty ? null : checkUrl(value, { webOnly });
  const error = result && !result.ok ? result.message : undefined;
  return (
    <Field
      label={label}
      htmlFor={id}
      error={error}
      hint={
        result?.ok ? (
          <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <Check className="size-3 shrink-0" /> <span className="truncate">{result.note ?? "Looks good."}</span>
          </span>
        ) : empty && !optional ? (
          (hint ?? "Paste or type a link.")
        ) : (
          hint
        )
      }
    >
      <Input id={id} type="text" inputMode="url" dir="ltr" autoComplete="off" spellCheck={false} autoCapitalize="none" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} />
    </Field>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex items-center gap-2">
        <label className="relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-input shadow-xs focus-within:ring-3 focus-within:ring-ring/50" style={{ backgroundColor: value }}>
          <span className="sr-only">{label} colour picker</span>
          <input type="color" value={cleanHex(value, "#000000")} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
        <Input
          id={id}
          value={shown}
          spellCheck={false}
          dir="ltr"
          maxLength={7}
          className="font-mono text-xs uppercase"
          aria-invalid={draft !== null && !isHex(draft) ? true : undefined}
          onChange={(e) => {
            const v = e.target.value.trim();
            const withHash = v.startsWith("#") ? v : `#${v}`;
            // Only a full six-digit colour is applied while typing. A three-digit one (#1a2) is also valid,
            // but applying it mid-word refilled the box to #11AA22 and blocked the rest of the typing.
            if (/^#[0-9a-f]{6}$/i.test(withHash)) {
              setDraft(null);
              onChange(cleanHex(withHash, value));
            } else setDraft(v);
          }}
          onBlur={() => {
            if (draft !== null) {
              const withHash = draft.startsWith("#") ? draft : `#${draft}`;
              if (isHex(withHash)) onChange(cleanHex(withHash, value));
            }
            setDraft(null);
          }}
        />
      </div>
    </Field>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[]; hint?: ReactNode }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function SwitchField({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (checked: boolean) => void; hint?: ReactNode }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} className="mt-0.5 mr-1" />
    </div>
  );
}

export function SliderField({ label, value, onChange, min, max, step = 1, unit = "" }: { label: string; value: number; onChange: (value: number) => void; min: number; max: number; step?: number; unit?: string }) {
  return (
    <Field label={label} action={<span className="tabular text-xs text-muted-foreground">{value}{unit}</span>}>
      <Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} className="py-2" />
    </Field>
  );
}

/** A row of mutually exclusive choices. */
export function Segmented<T extends string>({ label, value, onChange, options, columns }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: ReactNode; title?: string }[]; columns?: number }) {
  return (
    <Field label={label}>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        spacing={1}
        value={value}
        aria-label={label}
        onValueChange={(v) => v && onChange(v as T)}
        className={cn("w-full", columns ? "grid" : "flex-wrap")}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      >
        {options.map((o) => (
          <ToggleGroupItem key={o.value} value={o.value} title={o.title} className={cn("data-[state=on]:border-brand data-[state=on]:bg-brand-soft data-[state=on]:text-foreground", "h-auto min-h-8 min-w-0 whitespace-normal py-1 [overflow-wrap:anywhere]", columns ? "w-full" : "flex-1")}>
            {o.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  );
}

/** Converts between an ISO timestamp and the value of a `datetime-local` input. */
function toLocalInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${String(d.getFullYear()).padStart(4, "0")}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function DateTimeField({ label, value, onChange, hint, error, clearable }: { label: string; value: string; onChange: (iso: string) => void; hint?: ReactNode; error?: ReactNode; clearable?: boolean }) {
  const id = useId();
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      action={
        clearable && value ? (
          <button type="button" className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => onChange("")}>
            Clear
          </button>
        ) : undefined
      }
    >
      <Input
        id={id}
        type="datetime-local"
        value={toLocalInput(value)}
        onChange={(e) => {
          const v = e.target.value;
          if (!v) return onChange("");
          const d = new Date(v);
          if (!Number.isNaN(d.getTime())) onChange(d.toISOString());
        }}
      />
    </Field>
  );
}

/** Upload, replace or remove one picture. The file is processed locally and stored in the page. */
export function ImageField({ label, asset, role, onPick, onClear, hint, shape = "rounded" }: {
  label: string;
  asset: Asset | null | undefined;
  role: ImageRole;
  onPick: (asset: Asset) => void;
  onClear?: () => void;
  hint?: ReactNode;
  shape?: "rounded" | "wide";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  async function handle(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      onPick(await fileToAsset(file, role));
    } catch (e) {
      toast.error(e instanceof ImageError ? e.message : "This image could not be added.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="flex items-center gap-3">
        <div className={cn("bg-checker grid shrink-0 place-items-center overflow-hidden rounded-lg border", shape === "wide" ? "h-14 w-24" : "size-14")}>
          {asset ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local data URL, not a remote image
            <img src={asset.dataUrl} alt="" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-5 text-muted-foreground" aria-hidden="true" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={input} id={id} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => void handle(e.target.files?.[0])} />
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Reading…" : asset ? "Replace" : "Choose image"}
          </Button>
          {asset && onClear ? (
            <Button type="button" variant="ghost" size="sm" onClick={onClear}>
              <Trash2 /> Remove
            </Button>
          ) : null}
        </div>
      </div>
    </Field>
  );
}

export function IconPicker({ label = "Icon", value, onChange }: { label?: string; value: string; onChange: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Field label={label}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="w-full justify-start gap-2">
            <PageIcon name={value} /> <span className="truncate">{value.replace(/-/g, " ")}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="max-h-80 w-72 overflow-y-auto p-3">
          {ICON_GROUPS.map((group) => (
            <div key={group.label} className="mb-3 last:mb-0">
              <p className="mb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{group.label}</p>
              <div className="grid grid-cols-7 gap-1">
                {group.icons.map((name) => (
                  <button
                    key={name}
                    type="button"
                    title={name.replace(/-/g, " ")}
                    aria-label={name.replace(/-/g, " ")}
                    aria-pressed={name === value}
                    onClick={() => {
                      onChange(name);
                      setOpen(false);
                    }}
                    className={cn("grid size-8 place-items-center rounded-md hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", name === value && "bg-brand-soft text-brand")}
                  >
                    <PageIcon name={name} size={18} />
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="mt-2 border-t pt-2 text-[11px] text-muted-foreground">Icons by Lucide (ISC licence).</p>
        </PopoverContent>
      </Popover>
    </Field>
  );
}
