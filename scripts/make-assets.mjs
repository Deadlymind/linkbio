// Generates the Open Graph image (public/og.png).
// Run with: node scripts/make-assets.mjs
// Uses sharp, which is installed alongside Next.js. The artwork is drawn here as SVG.
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const pill = (x, y, w, fill, opacity = 1) => `<rect x="${x}" y="${y}" width="${w}" height="44" rx="22" fill="${fill}" opacity="${opacity}"/>`;

/** A phone showing a link page: avatar, two text lines and a stack of buttons. */
function phone(x, y, rotate, bg, text, button, accent) {
  return `<g transform="translate(${x} ${y}) rotate(${rotate})">
    <rect x="-150" y="-270" width="300" height="560" rx="44" fill="#0f0f14"/>
    <rect x="-136" y="-256" width="272" height="532" rx="32" fill="${bg}"/>
    <circle cx="0" cy="-178" r="42" fill="${accent}"/>
    <rect x="-70" y="-116" width="140" height="16" rx="8" fill="${text}"/>
    <rect x="-46" y="-88" width="92" height="10" rx="5" fill="${text}" opacity=".55"/>
    ${pill(-108, -50, 216, accent)}
    ${pill(-108, 10, 216, button)}
    ${pill(-108, 70, 216, button)}
    ${pill(-108, 130, 216, button)}
    <circle cx="-44" cy="218" r="14" fill="${text}" opacity=".8"/><circle cx="0" cy="218" r="14" fill="${text}" opacity=".8"/><circle cx="44" cy="218" r="14" fill="${text}" opacity=".8"/>
  </g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b3df5"/><stop offset="1" stop-color="#2a1a8a"/></linearGradient>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#fff" opacity=".16"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#dots)"/>
  <g transform="translate(80 86)">
    <rect width="64" height="64" rx="18" fill="#fff"/>
    <circle cx="32" cy="19" r="7" fill="#5b3df5"/>
    <rect x="14" y="31" width="36" height="9.2" rx="4.6" fill="#5b3df5"/>
    <rect x="14" y="44" width="36" height="9.2" rx="4.6" fill="#22c58b"/>
    <text x="84" y="46" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="40" font-weight="700" fill="#fff">LinkBio</text>
  </g>
  <text font-family="Segoe UI, Helvetica, Arial, sans-serif" font-weight="800" fill="#fff" font-size="60" letter-spacing="-1.5">
    <tspan x="80" y="286">Your link-in-bio page,</tspan>
    <tspan x="80" y="364">as one file</tspan><tspan dx="18" fill="#5fe3a6">you own.</tspan>
  </text>
  <text x="80" y="432" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="30" fill="#fff" opacity=".88">Free builder · host it anywhere</text>
  <g font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="22" font-weight="600" fill="#fff">
    <rect x="80" y="486" width="170" height="48" rx="24" fill="#fff" opacity=".16"/><text x="165" y="517" text-anchor="middle">No account</text>
    <rect x="266" y="486" width="170" height="48" rx="24" fill="#fff" opacity=".16"/><text x="351" y="517" text-anchor="middle">No tracking</text>
    <rect x="452" y="486" width="200" height="48" rx="24" fill="#fff" opacity=".16"/><text x="552" y="517" text-anchor="middle">No monthly fee</text>
  </g>
  ${phone(900, 330, -7, "#0d1326", "#eef0ff", "#2a3566", "#9aa8ff")}
  ${phone(1090, 350, 8, "#ffc2a8", "#4a1230", "#ffffff", "#b3124f")}
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(root, "public", "og.png"));
console.log("wrote public/og.png");
