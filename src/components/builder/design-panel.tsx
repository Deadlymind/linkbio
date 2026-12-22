"use client";

import { t as translate } from "@/i18n";
import { useLocale } from "@/use-locale";
import { Check, Play, TriangleAlert, Wand2 } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buttonContrast, textContrast } from "@/lib/bio/checks";
import type { ContrastReport } from "@/lib/bio/checks";
import { mix, readableOn, rgba } from "@/lib/bio/color";
import { FONTS, fontStack, getFont } from "@/lib/bio/fonts";
import { cloneTheme, THEMES } from "@/lib/bio/themes";
import type { Background, PageDoc, Theme } from "@/lib/bio/types";
import { cn } from "@/lib/utils";
import { ColorField, Field, ImageField, Segmented, SliderField, SwitchField } from "./fields";
import type { DocStore } from "./use-doc";

/** Makes the bundled fonts available to the font menus. Files load only when a menu shows them. */
const FONT_FACES = FONTS.filter((f) => f.file)
  .map((f) => `@font-face{font-family:"${f.family}";src:url("/fonts/${f.file}") format("woff2");font-weight:${f.weights};font-display:swap}`)
  .join("");

function backgroundCss(b: Background): string {
  if (b.type === "gradient") {
    const stops = [b.gradient.from, ...(b.gradient.via ? [b.gradient.via] : []), b.gradient.to].join(",");
    return b.gradient.kind === "radial" ? `radial-gradient(circle at 50% 0%,${stops})` : `linear-gradient(${b.gradient.angle}deg,${stops})`;
  }
  return b.color;
}

function buttonStyle(t: Theme): React.CSSProperties {
  const radius = t.button.shape === "pill" ? 999 : t.button.shape === "rounded" ? 5 : 1;
  if (t.button.style === "outline") return { borderRadius: radius, border: `1.5px solid ${t.colors.buttonBg}` };
  if (t.button.style === "soft") return { borderRadius: radius, background: rgba(t.colors.buttonBg, 0.22), border: `1px solid ${rgba(t.colors.buttonBg, 0.4)}` };
  if (t.button.style === "shadow") return { borderRadius: radius, background: t.colors.buttonBg, border: `1.5px solid ${t.colors.shadow}`, boxShadow: `2px 2px 0 ${t.colors.shadow}` };
  return { borderRadius: radius, background: t.colors.buttonBg };
}

/** A thumbnail of a theme, drawn from its real values. */
export function ThemeSwatch({ theme, className }: { theme: Theme; className?: string }) {
  const b = buttonStyle(theme);
  return (
    <span aria-hidden="true" className={cn("flex aspect-[4/5] w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-lg px-3", className)} style={{ background: backgroundCss(theme.background) }}>
      <span className="size-4 rounded-full" style={{ background: theme.colors.accent, boxShadow: `0 0 0 1.5px ${mix(theme.colors.accent, theme.colors.text, 0.4)}` }} />
      <span className="h-1 w-8 rounded-full" style={{ background: theme.colors.text }} />
      <span className="mt-0.5 h-2.5 w-full" style={b} />
      <span className="h-2.5 w-full" style={b} />
      <span className="h-2.5 w-full" style={{ ...b, background: theme.colors.accent, borderColor: theme.button.style === "shadow" ? theme.colors.shadow : theme.colors.accent }} />
    </span>
  );
}

function ContrastCard({ title, report, onFix }: { title: string; report: ContrastReport; onFix: () => void }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-lg border p-2.5 text-xs", report.pass ? "border-emerald-600/30 bg-emerald-500/10" : "border-amber-600/40 bg-amber-500/10")} role="status">
      {report.pass ? <Check className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" /> : <TriangleAlert className="size-4 shrink-0 text-amber-700 dark:text-amber-400" />}
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {title}: <span className="tabular">{report.ratio.toFixed(1)}:1</span> {report.pass ? "passes AA" : "is too low"}
        </p>
        <p className="text-muted-foreground">
          {report.pass ? "Easy to read for most people." : "Aim for 4.5:1 or more."}
          {report.estimated ? " Estimated: the background is a photo." : ""}
        </p>
      </div>
      {!report.pass ? (
        <Button type="button" size="sm" variant="outline" onClick={onFix}>
          <Wand2 /> Fix
        </Button>
      ) : null}
    </div>
  );
}

function FontSelect({ label, value, onChange }: { label: string; value: string; onChange: (id: string) => void }) {
  const groups: { label: string; kinds: string[] }[] = [
    { label: "Sans-serif", kinds: ["sans"] },
    { label: "Serif", kinds: ["serif"] },
    { label: "Display and handwriting", kinds: ["display", "hand"] },
    { label: "Monospace", kinds: ["mono"] },
  ];
  return (
    <Field label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {groups.map((g) => (
            <SelectGroup key={g.label}>
              <SelectLabel>{g.label}</SelectLabel>
              {FONTS.filter((f) => g.kinds.includes(f.kind)).map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  <span style={{ fontFamily: fontStack(f) }}>{f.label}</span>
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function DesignPanel({ doc, store, onReplay }: { doc: PageDoc; store: DocStore; onReplay: () => void }) {
  useLocale();
  const t = doc.theme;
  const bg = t.background;
  const set = store.setTheme;
  const setBg = (patch: Partial<Background>, key?: string) => set((th) => ({ ...th, background: { ...th.background, ...patch } }), key);
  const setGrad = (patch: Partial<Background["gradient"]>, key?: string) => set((th) => ({ ...th, background: { ...th.background, gradient: { ...th.background.gradient, ...patch } } }), key);
  const setColor = (patch: Partial<Theme["colors"]>, key?: string) => set((th) => ({ ...th, colors: { ...th.colors, ...patch } }), key);
  const bc = buttonContrast(t);
  const tc = textContrast(t);
  const heading = getFont(t.fonts.heading);
  const body = getFont(t.fonts.body);

  return (
    <div className="space-y-5">
      <style>{FONT_FACES}</style>
      <section aria-labelledby="themes-heading">
        <h2 id="themes-heading" className="mb-2 font-sans text-sm font-semibold">
          Themes
        </h2>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {THEMES.map((preset) => {
            const active = t.preset === preset.id;
            return (
              <li key={preset.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  title={preset.blurb}
                  onClick={() =>
                    set((th) => {
                      const next = cloneTheme(preset.theme);
                      // Keep an uploaded background photo available after switching looks.
                      next.background.imageId = th.background.imageId;
                      return next;
                    })
                  }
                  className={cn("group w-full rounded-xl border p-1 text-left transition-colors hover:border-brand/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", active && "border-brand ring-2 ring-brand/30")}
                >
                  <ThemeSwatch theme={preset.theme} />
                  <span className="mt-1 flex items-center justify-between gap-1 px-1 pb-0.5 text-xs font-medium">
                    <span className="truncate">{preset.name}</span>
                    {active ? <Check className="size-3 shrink-0 text-brand" /> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">Pick a starting point, then change anything below. Choosing a theme replaces the colours, fonts and button style.</p>
      </section>

      <Accordion type="multiple" defaultValue={["background", "buttons"]} className="rounded-xl border bg-card px-3">
        <AccordionItem value="background">
          <AccordionTrigger>Background</AccordionTrigger>
          <AccordionContent className="space-y-4">
            <Segmented
              label="Type"
              value={bg.type}
              onChange={(type) => setBg({ type })}
              options={[
                { value: "color", label: "Colour" },
                { value: "gradient", label: "Gradient" },
                { value: "image", label: "Image" },
              ]}
            />
            {bg.type === "color" ? <ColorField label="Background colour" value={bg.color} onChange={(color) => setBg({ color }, "bg-color")} /> : null}
            {bg.type === "gradient" ? (
              <>
                <Segmented
                  label="Shape"
                  value={bg.gradient.kind}
                  onChange={(kind) => setGrad({ kind })}
                  options={[
                    { value: "linear", label: "Linear" },
                    { value: "radial", label: "Radial" },
                  ]}
                />
                <div className="grid grid-cols-2 gap-3">
                  <ColorField label="From" value={bg.gradient.from} onChange={(from) => setGrad({ from }, "g-from")} />
                  <ColorField label="To" value={bg.gradient.to} onChange={(to) => setGrad({ to }, "g-to")} />
                </div>
                <SwitchField label="Middle colour" checked={bg.gradient.via !== null} onChange={(on) => setGrad({ via: on ? mix(bg.gradient.from, bg.gradient.to, 0.5) : null })} />
                {bg.gradient.via !== null ? <ColorField label="Middle" value={bg.gradient.via} onChange={(via) => setGrad({ via }, "g-via")} /> : null}
                {bg.gradient.kind === "linear" ? <SliderField label="Angle" value={bg.gradient.angle} min={0} max={360} step={5} unit="°" onChange={(angle) => setGrad({ angle }, "g-angle")} /> : null}
              </>
            ) : null}
            {bg.type === "image" ? (
              <>
                <ImageField
                  label="Background image"
                  role="background"
                  shape="wide"
                  asset={bg.imageId ? doc.assets[bg.imageId] : null}
                  onPick={(asset) => store.withAsset(asset, (d, id) => ({ ...d, theme: { ...d.theme, background: { ...d.theme.background, type: "image", imageId: id } } }))}
                  onClear={() => setBg({ imageId: null })}
                  hint="Resized to at most 1920 pixels. Until you add one, the background colour is used."
                />
                <ColorField label="Overlay colour" value={bg.overlay} onChange={(overlay) => setBg({ overlay }, "overlay")} />
                <SliderField label="Overlay strength" value={bg.overlayOpacity} min={0} max={100} step={1} unit="%" onChange={(overlayOpacity) => setBg({ overlayOpacity }, "overlay-o")} />
                <SliderField label="Blur" value={bg.blur} min={0} max={24} step={1} unit=" px" onChange={(blur) => setBg({ blur }, "blur")} />
                <ColorField label="Colour behind the image" value={bg.color} onChange={(color) => setBg({ color }, "bg-color")} />
              </>
            ) : null}
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="buttons">
          <AccordionTrigger>Buttons</AccordionTrigger>
          <AccordionContent className="space-y-4">
            <Segmented
              label="Style"
              columns={4}
              value={t.button.style}
              onChange={(style) =>
                set((th) => {
                  const next = { ...th, button: { ...th.button, style } };
                  // Pick a readable label colour for the new surface if the current one fails.
                  const report = buttonContrast(next);
                  return report.pass ? next : { ...next, colors: { ...next.colors, buttonText: report.suggestion } };
                })
              }
              options={[
                { value: "fill", label: "Fill" },
                { value: "outline", label: "Outline" },
                { value: "soft", label: "Soft" },
                { value: "shadow", label: "Shadow" },
              ]}
            />
            <Segmented
              label="Corners"
              value={t.button.shape}
              onChange={(shape) => set((th) => ({ ...th, button: { ...th.button, shape } }))}
              options={[
                { value: "pill", label: "Pill" },
                { value: "rounded", label: "Rounded" },
                { value: "square", label: "Square" },
              ]}
            />
            <div className="grid grid-cols-2 gap-3">
              <ColorField label={t.button.style === "outline" ? "Outline colour" : "Button colour"} value={t.colors.buttonBg} onChange={(buttonBg) => setColor({ buttonBg }, "btn-bg")} />
              <ColorField label="Button text" value={t.colors.buttonText} onChange={(buttonText) => setColor({ buttonText }, "btn-text")} />
              {t.button.style === "shadow" ? <ColorField label="Shadow and border" value={t.colors.shadow} onChange={(shadow) => setColor({ shadow }, "shadow")} /> : null}
            </div>
            <ContrastCard title="Button text contrast" report={bc} onFix={() => setColor({ buttonText: bc.suggestion })} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="colors">
          <AccordionTrigger>Colours</AccordionTrigger>
          <AccordionContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <ColorField label="Text" value={t.colors.text} onChange={(text) => setColor({ text }, "text")} />
              <ColorField label="Accent" value={t.colors.accent} onChange={(accent) => setColor({ accent }, "accent")} />
            </div>
            <p className="text-xs text-muted-foreground">
              {readableOn(t.colors.accent) === "#ffffff"
                ? translate("The accent colours highlighted links, the picture ring, the badge and filled social icons. Text on it is set to white automatically.")
                : translate("The accent colours highlighted links, the picture ring, the badge and filled social icons. Text on it is set to black automatically.")}
            </p>
            <ContrastCard title="Page text contrast" report={tc} onFix={() => setColor({ text: tc.suggestion })} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="fonts">
          <AccordionTrigger>Fonts</AccordionTrigger>
          <AccordionContent className="space-y-4">
            <FontSelect label="Headings and name" value={t.fonts.heading} onChange={(heading) => set((th) => ({ ...th, fonts: { ...th.fonts, heading } }))} />
            <FontSelect label="Body and buttons" value={t.fonts.body} onChange={(b) => set((th) => ({ ...th, fonts: { ...th.fonts, body: b } }))} />
            <Segmented
              label="Text size"
              value={t.fonts.size}
              onChange={(size) => set((th) => ({ ...th, fonts: { ...th.fonts, size } }))}
              options={[
                { value: "sm", label: "Small" },
                { value: "md", label: "Medium" },
                { value: "lg", label: "Large" },
              ]}
            />
            <div className="rounded-lg border p-3">
              <Label className="text-[11px] text-muted-foreground">Preview</Label>
              <p translate="no" className="mt-1 text-xl leading-tight" style={{ fontFamily: fontStack(heading), fontWeight: heading.bold }}>
                {translate("The quick brown fox")}
              </p>
              <p translate="no" className="text-sm" style={{ fontFamily: fontStack(body) }}>
                {translate("jumps over the lazy dog, 0123456789.")}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">Bundled fonts are embedded in your export (Latin letters, open font licences), so the page never calls a font service. System fonts add nothing to the file and cover every script.</p>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="spacing">
          <AccordionTrigger>Spacing</AccordionTrigger>
          <AccordionContent className="space-y-4">
            <SliderField label="Space between blocks" value={t.spacing.gap} min={6} max={32} unit=" px" onChange={(gap) => set((th) => ({ ...th, spacing: { ...th.spacing, gap } }), "gap")} />
            <SliderField label="Column width" value={t.spacing.width} min={360} max={760} step={10} unit=" px" onChange={(width) => set((th) => ({ ...th, spacing: { ...th.spacing, width } }), "width")} />
            <SliderField label="Side padding" value={t.spacing.padding} min={12} max={48} step={2} unit=" px" onChange={(padding) => set((th) => ({ ...th, spacing: { ...th.spacing, padding } }), "padding")} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="motion">
          <AccordionTrigger>Animation</AccordionTrigger>
          <AccordionContent className="space-y-4">
            <Segmented
              label="When the page opens"
              columns={4}
              value={t.animation.entrance}
              onChange={(entrance) => {
                set((th) => ({ ...th, animation: { ...th.animation, entrance } }));
                onReplay();
              }}
              options={[
                { value: "none", label: "None" },
                { value: "fade", label: "Fade" },
                { value: "rise", label: "Rise" },
                { value: "pop", label: "Pop" },
              ]}
            />
            <Button type="button" variant="outline" size="sm" onClick={onReplay} disabled={t.animation.entrance === "none"}>
              <Play /> Replay in preview
            </Button>
            <Segmented
              label="When a button is hovered"
              columns={4}
              value={t.animation.hover}
              onChange={(hover) => set((th) => ({ ...th, animation: { ...th.animation, hover } }))}
              options={[
                { value: "none", label: "None" },
                { value: "lift", label: "Lift" },
                { value: "grow", label: "Grow" },
                { value: "tilt", label: "Tilt" },
              ]}
            />
            <p className="text-xs text-muted-foreground">Visitors who ask their device for reduced motion see no animation at all.</p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
