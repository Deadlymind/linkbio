// Copies the bundled page fonts from the Fontsource packages (devDependencies) into
// public/fonts, together with each family's licence text.
// Run with: node scripts/copy-fonts.mjs
//
// The copied files are committed, so a normal build does not need this script. Only the Latin
// subset of each family is shipped: the builder embeds the fonts a page uses into the exported
// HTML, and small files keep that export light.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const modules = path.join(root, "node_modules");
const out = path.join(root, "public", "fonts");

/** [package, source file, output name] */
const fonts = [
  ["@fontsource-variable/inter", "inter-latin-wght-normal.woff2", "inter"],
  ["@fontsource-variable/outfit", "outfit-latin-wght-normal.woff2", "outfit"],
  ["@fontsource-variable/space-grotesk", "space-grotesk-latin-wght-normal.woff2", "space-grotesk"],
  ["@fontsource-variable/manrope", "manrope-latin-wght-normal.woff2", "manrope"],
  ["@fontsource-variable/nunito", "nunito-latin-wght-normal.woff2", "nunito"],
  ["@fontsource-variable/fraunces", "fraunces-latin-wght-normal.woff2", "fraunces"],
  ["@fontsource-variable/playfair-display", "playfair-display-latin-wght-normal.woff2", "playfair-display"],
  ["@fontsource-variable/lora", "lora-latin-wght-normal.woff2", "lora"],
  ["@fontsource/dm-serif-display", "dm-serif-display-latin-400-normal.woff2", "dm-serif-display"],
  ["@fontsource/bebas-neue", "bebas-neue-latin-400-normal.woff2", "bebas-neue"],
  ["@fontsource-variable/jetbrains-mono", "jetbrains-mono-latin-wght-normal.woff2", "jetbrains-mono"],
  ["@fontsource-variable/caveat", "caveat-latin-wght-normal.woff2", "caveat"],
  ["@fontsource/bagel-fat-one", "bagel-fat-one-latin-400-normal.woff2", "bagel-fat-one"],
  ["@fontsource/shrikhand", "shrikhand-latin-400-normal.woff2", "shrikhand"],
  ["@fontsource-variable/pixelify-sans", "pixelify-sans-latin-wght-normal.woff2", "pixelify-sans"],
  ["@fontsource-variable/syne", "syne-latin-wght-normal.woff2", "syne"],
  ["@fontsource-variable/rethink-sans", "rethink-sans-latin-wght-normal.woff2", "rethink-sans"],
];

await mkdir(path.join(out, "licenses"), { recursive: true });
const lines = [];
for (const [pkg, file, name] of fonts) {
  await copyFile(path.join(modules, pkg, "files", file), path.join(out, `${name}.woff2`));
  await copyFile(path.join(modules, pkg, "LICENSE"), path.join(out, "licenses", `${name}.txt`));
  const meta = JSON.parse(await readFile(path.join(modules, pkg, "package.json"), "utf8"));
  lines.push(`${name}.woff2  ${meta.fontName ?? name}  ${meta.license ?? "OFL-1.1"}  (from ${pkg}@${meta.version})`);
}
// Accented letters for the app's own headings. Exported pages do not use this file.
const own = path.join(root, "src", "app", "fonts");
await mkdir(own, { recursive: true });
await copyFile(path.join(modules, "@fontsource/bagel-fat-one", "files", "bagel-fat-one-latin-ext-400-normal.woff2"), path.join(own, "bagel-fat-one-latin-ext.woff2"));
await writeFile(
  path.join(out, "licenses", "README.txt"),
  `Fonts bundled with LinkBio (Latin subsets, WOFF2). Licence texts are in this folder.\n\n${lines.join("\n")}\n`,
);
console.log(`copied ${fonts.length} fonts`);
