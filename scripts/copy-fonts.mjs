// Copies the bundled page fonts from the Fontsource packages (devDependencies) into
// public/fonts, together with each family's licence text.
// Run with: node scripts/copy-fonts.mjs
//
// The copied files are committed, so a normal build does not need this script. The basic letters of
// each family are in public/fonts, its other alphabets in public/letters: the builder embeds the
// fonts a page uses into the exported HTML, and a page only takes along the letters it has.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const modules = path.join(root, "node_modules");
const out = path.join(root, "public", "fonts");
const others = path.join(root, "public", "letters");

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

/** The other alphabets of the families that have them, as in src/lib/bio/fonts.ts. */
const all = ["ext", "vietnamese", "cyrillic"];
const alphabets = {
  inter: all,
  outfit: ["ext"],
  "space-grotesk": ["ext", "vietnamese"],
  manrope: all,
  nunito: all,
  fraunces: ["ext", "vietnamese"],
  "playfair-display": all,
  lora: all,
  "dm-serif-display": ["ext"],
  "bebas-neue": ["ext"],
  "jetbrains-mono": all,
  caveat: ["ext", "cyrillic"],
  shrikhand: ["ext"],
  "pixelify-sans": ["ext", "cyrillic"],
  syne: ["ext"],
  "rethink-sans": ["ext"],
};

await mkdir(path.join(out, "licenses"), { recursive: true });
await mkdir(others, { recursive: true });
const lines = [];
for (const [pkg, file, name] of fonts) {
  await copyFile(path.join(modules, pkg, "files", file), path.join(out, `${name}.woff2`));
  for (const one of alphabets[name] ?? []) {
    const source = file.replace("-latin-", `-${one === "ext" ? "latin-ext" : one}-`);
    await copyFile(path.join(modules, pkg, "files", source), path.join(others, `${name}-${one}.woff2`));
  }
  await copyFile(path.join(modules, pkg, "LICENSE"), path.join(out, "licenses", `${name}.txt`));
  const meta = JSON.parse(await readFile(path.join(modules, pkg, "package.json"), "utf8"));
  lines.push(`${name}.woff2  ${meta.fontName ?? name}  ${meta.license ?? "OFL-1.1"}  (from ${pkg}@${meta.version})`);
}
await writeFile(
  path.join(out, "licenses", "README.txt"),
  `Fonts bundled with LinkBio (WOFF2). Licence texts are in this folder. The files in /letters are further alphabets of the same families.\n\n${lines.join("\n")}\n`,
);
console.log(`copied ${fonts.length} fonts`);
