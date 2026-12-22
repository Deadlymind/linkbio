import type { CSSProperties } from "react";
import { buttonFill } from "@/lib/bio/look";
import { patternCss } from "@/lib/bio/patterns";
import type { ButtonShape, Theme } from "@/lib/bio/types";

const CORNERS: Record<ButtonShape, string> = { pill: "9px", rounded: "4px", square: "1px", leaf: "7px 2px", bubble: "7px 7px 7px 1px", wobble: "9px 3px 8px 3px/3px 8px 3px 9px" };

/** The background of a theme as CSS, smaller by a factor. A picture is only hinted at. */
export function groundOf(theme: Theme, scale: number): string {
  const { background: bg } = theme;
  if (bg.type === "pattern") return patternCss(bg.pattern.kind, bg.color, bg.pattern.ink, Math.max(5, Math.round(bg.pattern.size * scale)));
  if (bg.type === "gradient") {
    const stops = [bg.gradient.from, ...(bg.gradient.via ? [bg.gradient.via] : []), bg.gradient.to].join(",");
    return bg.gradient.kind === "radial" ? `radial-gradient(circle at 50% 0%,${stops})` : `linear-gradient(${bg.gradient.angle}deg,${stops})`;
  }
  return bg.color;
}

/**
 * A theme as clothes for a paper doll: cut out with a white edge, and with tabs to fold over the
 * phone. It is drawn without any letters, so twelve of them load no fonts.
 */
export function Outfit({ theme, className = "" }: { theme: Theme; className?: string }) {
  const { colors, button } = theme;
  const edge = button.style === "outline" ? colors.buttonBg : button.style === "shadow" ? colors.shadow : button.style === "sticker" ? "#fff" : "transparent";
  const style = {
    "--o-ground": groundOf(theme, 0.26),
    "--o-text": colors.text,
    "--o-accent": colors.accent,
    "--o-btn": buttonFill(theme) ?? `color-mix(in srgb, ${colors.buttonBg} 22%, transparent)`,
    "--o-edge": edge,
    "--o-drop": button.style === "shadow" ? `1.5px 2px 0 ${colors.shadow}` : "none",
    "--o-corner": CORNERS[button.shape],
  } as CSSProperties;
  return (
    <span className={`outfit ${className}`} style={style} aria-hidden="true">
      <span className="outfit-tabs" />
      <span className="outfit-cloth">
        <i className="o-face" />
        <i className="o-name" />
        <i className="o-line" />
        <i className="o-btn o-hot" />
        <i className="o-btn" />
        <i className="o-btn" />
      </span>
    </span>
  );
}
