import { FONTS } from "@/lib/bio/fonts";
import { fontAddress } from "./frame";

const faces = FONTS.filter((font) => font.file)
  .map((font) => `@font-face{font-family:"${font.family}";src:url("${fontAddress(font)}") format("woff2");font-weight:${font.weights};font-display:swap}`)
  .join("");

/** The fonts for exported pages, for the small copies and the share card. A browser only loads those it draws with. */
export const PageFonts = () => (
  <style href="page-fonts" precedence="low">
    {faces}
  </style>
);
