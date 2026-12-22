import { fontFace, fontFaces } from "@/lib/bio/css";
import { FONTS, fontPath, getFont } from "@/lib/bio/fonts";

const soft = getFont("nunito");
const faces = FONTS.filter((font) => font.file && font !== soft)
  .map((font) => fontFaces(font, font.letters ?? [], fontPath))
  .join("");

/** The fonts for exported pages, for the small copies and the share card. A browser only loads those it draws with. */
export const PageFonts = () => (
  <style href="page-fonts" precedence="low">
    {faces}
  </style>
);

const parts = soft.letters ?? [];
const forHeadings = [
  // While the fat face is on its way, in its measures, so that nothing jumps. Only for the letters it has.
  '@font-face{font-family:"Fat Stand-in";src:local("Arial");ascent-override:111.48%;descent-override:27.68%;line-gap-override:0%;size-adjust:104.05%;unicode-range:U+0-FF}',
  ...parts.map((part) => fontFace({ ...soft, family: "Fat Others" }, fontPath, part)),
  fontFaces(soft, parts, fontPath),
].join("");

/**
 * The fat face of the headings knows the letters of western Europe. A single other letter comes from
 * Nunito at its heaviest, and in languages that are full of them it sets the whole headline (base.css).
 */
export const HeadingFonts = () => (
  <style href="heading-fonts" precedence="low">
    {forHeadings}
  </style>
);
