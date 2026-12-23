"use client";
import { Dices, Lock, LockOpen, TriangleAlert } from "lucide-react";
import { type CSSProperties, type ReactNode, useDeferredValue, useEffect, useMemo, useRef } from "react";
import { type Hand, Wardrobe } from "@/components/page/cargo";
import { Outfit } from "@/components/page/outfit";
import { t } from "@/i18n";
import { buttonContrast, type ContrastReport, repaired, strangeLetters, textContrast } from "@/lib/bio/checks";
import { readableOn } from "@/lib/bio/color";
import { addAsset } from "@/lib/bio/edit";
import { buttonSurfaces, readableAlternative } from "@/lib/bio/look";
import { PATTERN_NAMES, PATTERNS, patternCss } from "@/lib/bio/patterns";
import type { Locks } from "@/lib/bio/remix";
import { getPreset, sameLook } from "@/lib/bio/themes";
import { type Background, BUTTON_SHAPES, BUTTON_STYLES, type ButtonShape, type ButtonStyle, type PageDoc, type Theme } from "@/lib/bio/types";
import { Choice, ColourField, FontField, PictureField, SliderField, Switch } from "./fields";
import { type Looks, wears } from "./looks";
import type { Desk } from "./store";

const LOCKS: readonly { key: keyof Locks; name: string }[] = [
  { key: "type", name: "Type" },
  { key: "colours", name: "Colours" },
  { key: "shapes", name: "Shapes" },
  { key: "background", name: "Background" },
];
const STYLE_NAMES: Record<ButtonStyle, string> = { fill: "Fill", outline: "Outline", soft: "Soft", shadow: "Shadow", sticker: "Sticker" };
const SHAPE_NAMES: Record<ButtonShape, string> = { pill: "Pill", rounded: "Rounded", square: "Square", leaf: "Leaf", bubble: "Bubble", wobble: "Wobble" };
const SHAPE_CORNERS: Record<ButtonShape, string> = { pill: "9px", rounded: "5px", square: "1px", leaf: "11px 2px", bubble: "9px 9px 9px 1px", wobble: "12px 4px 10px 4px/4px 10px 4px 12px" };

/** The big button, what it should leave alone, and the looks there have been. */
function Remix({ desk, looks }: { desk: Desk; looks: Looks }) {
  const { locks, setLocks } = looks;
  const all = LOCKS.every(({ key }) => locks[key]);
  /** Locked colours or a locked ground may be hard to read by themselves. Then Remix cannot promise it. */
  const clear = !(locks.colours || locks.background) || (textContrast(desk.doc.theme).pass && buttonContrast(desk.doc.theme).pass);
  const strip = useRef<HTMLUListElement>(null);
  const worn = looks.looks.findIndex((look) => wears(desk.doc, look));
  // The look that the page wears is in sight, also when undo or a press in a long row brought it back.
  useEffect(() => {
    const list = strip.current;
    const one = list?.children[worn];
    if (!list || !one) return;
    const around = list.getBoundingClientRect();
    const box = one.getBoundingClientRect();
    if (box.left < around.left + 20) list.scrollLeft += box.left - around.left - 20;
    else if (box.right > around.right - 20) list.scrollLeft += box.right - around.right + 20;
  }, [worn, looks.looks.length]);
  return (
    <section className="remix" aria-label={t("Remix")}>
      <button type="button" className="btn btn-lime remix-go" onClick={looks.remix} aria-disabled={all || undefined} disabled={all}>
        <Dices size={26} aria-hidden="true" />
        Remix
      </button>
      <p className="note">{all ? "Everything is locked. Unlock a part to get a new look." : clear ? "A new look at every press, and always one that can be read." : "A new look at every press. What you locked is hard to read, and stays like that."}</p>
      <fieldset className="locks">
        <legend className="legend">Keep as it is</legend>
        {LOCKS.map(({ key, name }) => (
          <label key={key}>
            <input type="checkbox" className="unseen" checked={Boolean(locks[key])} onChange={(event) => setLocks((now) => ({ ...now, [key]: event.target.checked }))} />
            {locks[key] ? <Lock size={17} aria-hidden="true" /> : <LockOpen size={17} aria-hidden="true" />}
            <span>{name}</span>
          </label>
        ))}
      </fieldset>
      {looks.looks.length ? (
        <ul ref={strip} className="strip" aria-label={t("Earlier looks")}>
          {looks.looks.map((look, index) => {
            const on = index === worn;
            return (
              <li key={`${look.theme.classic ?? ""}${look.theme.background.color}${look.theme.colors.accent}${look.theme.fonts.heading}${look.avatarShape}${look.theme.button.style}${look.theme.button.shape}${look.theme.background.type}`}>
                <button type="button" aria-pressed={on} aria-label={t("Look {number}", { number: looks.looks.length - index })} title={t("Look {number}", { number: looks.looks.length - index })} onClick={on ? undefined : () => looks.put(look)}>
                  <Outfit theme={look.theme} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

/** What cannot be read, and a press that settles it. */
function Contrast({ name, report, onFix }: { name: string; report: ContrastReport; onFix: () => void }) {
  return (
    <div className={`contrast ${report.pass ? "" : "is-low"}`}>
      {report.pass ? null : <TriangleAlert size={20} aria-hidden="true" />}
      <p>
        <strong>{t(name)}</strong> <span>{`${report.ratio.toFixed(1)}:1`}</span>
        <small>
          {report.pass ? t("Easy to read for most people.") : t("Hard to read. Aim for 4.5:1 or more.")}
          {report.estimated ? ` ${t("Estimated: the background is a photo.")}` : ""}
        </small>
      </p>
      {report.pass ? null : (
        <button type="button" className="btn btn-small btn-ink" onClick={onFix}>
          Fix
        </button>
      )}
    </div>
  );
}

/** A font that does not know the letters of the page is no mistake, but nobody should find out on somebody else's phone. */
function Letters({ doc }: { doc: PageDoc }) {
  const late = useDeferredValue(doc);
  const strange = useMemo(() => strangeLetters(late), [late]);
  return strange.map((message) => (
    <p key={message} className="note" data-user-content="">
      {message}
    </p>
  ));
}

const More = ({ title, children }: { title: string; children: ReactNode }) => (
  <details className="more">
    <summary>{title}</summary>
    <div className="fields">{children}</div>
  </details>
);

export function StylePanel({ desk, looks, hand }: { desk: Desk; looks: Looks; hand: Hand }) {
  const { doc, set } = desk;
  const { theme } = doc;
  const { background, colors, button, fonts, spacing, animation } = theme;
  const worn = getPreset(theme.preset);
  const wearing = worn && sameLook(theme, worn.theme) ? worn.id : "";
  const texts = textContrast(theme);
  const labels = buttonContrast(theme);

  const change = (more: (theme: Theme) => Theme, label?: string) => set((now) => ({ ...now, theme: more(now.theme) }), label && `theme ${label}`);
  const ground = (more: Partial<Background>, label?: string) => change((now) => ({ ...now, background: { ...now.background, ...more } }), label);
  const pattern = (more: Partial<Background["pattern"]>, label?: string) => change((now) => ({ ...now, background: { ...now.background, pattern: { ...now.background.pattern, ...more } } }), label);
  const gradient = (more: Partial<Background["gradient"]>, label?: string) => change((now) => ({ ...now, background: { ...now.background, gradient: { ...now.background.gradient, ...more } } }), label);
  const colour = (more: Partial<Theme["colors"]>, label: string) => change((now) => ({ ...now, colors: { ...now.colors, ...more } }), label);
  const type = (more: Partial<Theme["fonts"]>, label?: string) => change((now) => ({ ...now, fonts: { ...now.fonts, ...more } }), label);
  const space = (more: Partial<Theme["spacing"]>, label: string) => change((now) => ({ ...now, spacing: { ...now.spacing, ...more } }), label);
  /** Another kind of button puts something else under its label. Then the label may need another colour. */
  const dressButtons = (style: ButtonStyle) =>
    change((now) => {
      const next = { ...now, button: { ...now.button, style } };
      if (buttonContrast(next).pass) return next;
      const under = buttonSurfaces(next);
      return { ...next, colors: { ...next.colors, buttonText: under.length === 1 ? readableOn(under[0]) : (readableAlternative(next.colors.text, under) ?? next.colors.buttonText) } };
    });

  return (
    <div className="panel-in">
      <Remix desk={desk} looks={looks} />
      {texts.pass ? null : <Contrast name="Page text" report={texts} onFix={() => change((now) => repaired(now, "text"))} />}
      {labels.pass ? null : <Contrast name="Button text" report={labels} onFix={() => change((now) => repaired(now, "button"))} />}

      <section>
        <h2 className="panel-title">Outfits</h2>
        <Wardrobe {...hand} wearing={wearing} />
      </section>

      <section className="mores" aria-label={t("Adjust the look")}>
        <h2 className="panel-title">Adjust the look</h2>
        <More title="Background">
          <Choice
            label="Type"
            value={background.type}
            onChange={(next) => ground({ type: next })}
            options={[
              { value: "color", name: "Colour" },
              { value: "pattern", name: "Pattern" },
              { value: "gradient", name: "Gradient" },
              { value: "image", name: "Image" },
            ]}
          />
          {background.type === "color" || background.type === "pattern" ? <ColourField label="Background colour" value={background.color} onChange={(color) => ground({ color }, "ground")} /> : null}
          {background.type === "pattern" ? (
            <>
              <Choice
                label="Pattern"
                className="patterns"
                value={background.pattern.kind}
                onChange={(kind) => pattern({ kind })}
                options={PATTERNS.map((value) => ({ value, name: PATTERN_NAMES[value], draw: <i style={{ background: patternCss(value, background.color, background.pattern.ink, 18) }} aria-hidden="true" /> }))}
              />
              <ColourField label="Pattern colour" value={background.pattern.ink} onChange={(ink) => pattern({ ink }, "ink")} />
              <SliderField label="Pattern size" value={background.pattern.size} min={12} max={160} step={2} unit="px" onChange={(size) => pattern({ size }, "pattern size")} />
            </>
          ) : null}
          {background.type === "gradient" ? (
            <>
              <Choice
                label="Shape"
                value={background.gradient.kind}
                onChange={(kind) => gradient({ kind })}
                options={[
                  { value: "linear", name: "Linear" },
                  { value: "radial", name: "Radial" },
                ]}
              />
              <ColourField label="From" value={background.gradient.from} onChange={(from) => gradient({ from }, "from")} />
              <Switch label="Middle colour" checked={background.gradient.via !== null} onChange={(on) => gradient({ via: on ? background.color : null })} />
              {background.gradient.via === null ? null : <ColourField label="Middle" value={background.gradient.via} onChange={(via) => gradient({ via }, "via")} />}
              <ColourField label="To" value={background.gradient.to} onChange={(to) => gradient({ to }, "to")} />
              {background.gradient.kind === "linear" ? <SliderField label="Angle" value={background.gradient.angle} min={0} max={360} step={5} unit="°" onChange={(angle) => gradient({ angle }, "angle")} /> : null}
            </>
          ) : null}
          {background.type === "image" ? (
            <>
              <PictureField
                label="Background image"
                wide
                role="background"
                asset={background.imageId ? doc.assets[background.imageId] : null}
                hint="Resized to at most 1920 pixels. Until you add one, the background colour is used."
                onPick={(asset) => set((now) => ({ ...addAsset(now, asset), theme: { ...now.theme, background: { ...now.theme.background, imageId: asset.id } } }))}
                onClear={() => ground({ imageId: null })}
              />
              <ColourField label="Overlay colour" value={background.overlay} onChange={(overlay) => ground({ overlay }, "overlay")} />
              <SliderField label="Overlay strength" value={background.overlayOpacity} min={0} max={100} unit="%" onChange={(overlayOpacity) => ground({ overlayOpacity }, "overlay strength")} />
              <SliderField label="Blur" value={background.blur} min={0} max={24} unit="px" onChange={(blur) => ground({ blur }, "blur")} />
              <ColourField label="Colour behind the image" value={background.color} onChange={(color) => ground({ color }, "ground")} />
            </>
          ) : null}
          {background.type === "color" ? null : <Switch label="Calm sheet behind the page" hint="A plain sheet in the background colour, so that texts stand on something quiet." checked={background.sheet} onChange={(sheet) => ground({ sheet })} />}
        </More>

        <More title="Buttons">
          <Choice label="Style" value={button.style} onChange={dressButtons} options={BUTTON_STYLES.map((value) => ({ value, name: STYLE_NAMES[value] }))} />
          <Choice label="Corners" value={button.shape} onChange={(shape) => change((now) => ({ ...now, button: { ...now.button, shape } }))} options={BUTTON_SHAPES.map((value) => ({ value, name: SHAPE_NAMES[value], draw: <i className="corner" style={{ borderRadius: SHAPE_CORNERS[value] } as CSSProperties} aria-hidden="true" /> }))} />
          <ColourField label={button.style === "outline" ? "Outline colour" : "Button colour"} value={colors.buttonBg} onChange={(buttonBg) => colour({ buttonBg }, "button")} />
          <ColourField label="Button text" value={colors.buttonText} onChange={(buttonText) => colour({ buttonText }, "button text")} />
          {button.style === "shadow" ? <ColourField label="Shadow and border" value={colors.shadow} onChange={(shadow) => colour({ shadow }, "shadow")} /> : null}
          <Contrast name="Button text" report={labels} onFix={() => change((now) => repaired(now, "button"))} />
        </More>

        <More title="Colours">
          <ColourField label="Text" value={colors.text} onChange={(text) => colour({ text }, "text")} />
          <ColourField label="Accent" value={colors.accent} onChange={(accent) => colour({ accent }, "accent")} />
          <p className="note">{readableOn(colors.accent) === "#ffffff" ? "The accent colours highlighted links, the picture ring, the badge and filled social icons. Text on it is set to white automatically." : "The accent colours highlighted links, the picture ring, the badge and filled social icons. Text on it is set to black automatically."}</p>
          <Contrast name="Page text" report={texts} onFix={() => change((now) => repaired(now, "text"))} />
        </More>

        <More title="Fonts">
          <FontField label="Headings and name" value={fonts.heading} onChange={(heading) => type({ heading })} />
          <FontField label="Body and buttons" value={fonts.body} onChange={(body) => type({ body })} />
          <Letters doc={doc} />
          <SliderField label="Size of the name" value={fonts.scale} min={1.2} max={5} step={0.1} unit="×" onChange={(scale) => type({ scale }, "scale")} />
          <Choice
            label="Text size"
            value={fonts.size}
            onChange={(size) => type({ size })}
            options={[
              { value: "sm", name: "Small" },
              { value: "md", name: "Medium" },
              { value: "lg", name: "Large" },
            ]}
          />
          <p className="note">Bundled fonts travel inside your export, under open licences, so the page never calls a font service. System fonts add nothing to the file: the visitor&apos;s device brings them.</p>
        </More>

        <More title="Spacing">
          <SliderField label="Space between blocks" value={spacing.gap} min={6} max={32} unit="px" onChange={(gap) => space({ gap }, "gap")} />
          <SliderField label="Column width" value={spacing.width} min={360} max={760} step={10} unit="px" onChange={(width) => space({ width }, "width")} />
          <SliderField label="Side padding" value={spacing.padding} min={12} max={48} step={2} unit="px" onChange={(padding) => space({ padding }, "padding")} />
        </More>

        <More title="Animation">
          <Choice
            label="When the page opens"
            value={animation.entrance}
            onChange={(entrance) => change((now) => ({ ...now, animation: { ...now.animation, entrance } }))}
            options={[
              { value: "none", name: "None" },
              { value: "fade", name: "Fade" },
              { value: "rise", name: "Rise" },
              { value: "pop", name: "Pop" },
            ]}
          />
          <Choice
            label="When a button is hovered"
            value={animation.hover}
            onChange={(hover) => change((now) => ({ ...now, animation: { ...now.animation, hover } }))}
            options={[
              { value: "none", name: "None" },
              { value: "lift", name: "Lift" },
              { value: "grow", name: "Grow" },
              { value: "tilt", name: "Tilt" },
            ]}
          />
          <p className="note">Visitors who ask their device for reduced motion see no animation at all.</p>
        </More>
      </section>
    </div>
  );
}
