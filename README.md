# LinkBio

**Live site: [linkbio.deadlymind.com](https://linkbio.deadlymind.com)**

A free link-in-bio page builder that exports a standalone page you host yourself. It runs entirely in the browser. There is no backend, database, authentication, analytics or paid API: pages are built, saved and exported on the user's device.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and the new one. The button in the header changes between them, and a cookie remembers the choice. This branch holds the classic design; the new one is in the branch [`new-design`](https://github.com/Deadlymind/linkbio/tree/new-design). `.github/workflows/publish.yml` builds both and publishes them together, and `src/design/` explains how the change works.

## Features

- **Builder with a live preview**: an editing panel beside a phone-sized preview, with tablet and desktop widths. The preview is the exported page itself, drawn by the same renderer, so what you see is what you download.
- **Profile**: a picture (uploaded, kept local, with a crop tool and circle, rounded, square or blob shapes), display name, handle, short bio and an optional verified-style badge that is off by default.
- **Twelve blocks**, added from a menu and reordered by drag or by keyboard (focus a handle, press space, use the arrow keys):
  - Link button: title, URL, small text, an icon or thumbnail, highlight, attention animation, show or hide, and an optional schedule window
  - Section header, text, image, image grid and divider
  - Social icon row
  - Video (YouTube or Vimeo) that is click-to-load: nothing is requested from the video host until the visitor presses play
  - Contact button: email, phone, SMS, a messaging link or any web link
  - "Save contact" button that downloads a vCard
  - Countdown and FAQ accordion
- **Themes and design**: twelve original themes, then full control of the background (colour, gradient, or an image with overlay and blur), button style (fill, outline, soft, shadow) and corners (pill, rounded, square), fonts, colours, spacing and animation.
- **Contrast check**: button text and page text are measured against the worst part of the background as you design, with a one-click fix.
- **Page settings**: title, description, favicon, social preview image, language and text direction, including right-to-left.
- **Safe by construction**: URLs are validated as you type and only `http`, `https`, `mailto`, `tel` and `sms` reach an exported page, so a `javascript:` link cannot. All text is escaped, imported JSON is rebuilt field by field, and the export carries a strict Content-Security-Policy.
- **Export**
  - A single self-contained `index.html` with inline CSS, embedded images and fonts, and no external requests
  - A ZIP with `index.html`, images, fonts, the vCard and a short `README.txt` on hosting it on a static host
  - Copy the HTML to the clipboard
  - A QR code for the page's eventual address, as PNG or SVG
  - A pre-flight review that lists broken links, missing alt text and low contrast before you download
- **No JavaScript needed for the page**: links, images, the FAQ accordion and the vCard work without it. A small inline script (under 1 KB, allowed by hash in the CSP) is added only for a countdown, scheduled links or a click-to-load video, and each has a no-script fallback.
- **Projects**: autosave in the browser (IndexedDB, with a `localStorage` fallback), several pages, duplicate, JSON import and export, undo and redo (Ctrl+Z / Ctrl+Y), and five fictional starter examples: creator, shop, musician, freelancer and restaurant.
- **Pages and SEO**: landing page, FAQ (with FAQPage JSON-LD), privacy policy, light and dark mode, Open Graph image, `sitemap.xml`, `robots.txt` and a web manifest.

## Tech stack

Next.js 16 (App Router, static export) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · dnd-kit · fflate · qrcode-generator · Lucide icons · next-themes · Sonner

## Getting started

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Try http://localhost:3000/builder/?example=musician to start from an example (`creator`, `shop`, `musician`, `freelancer` or `restaurant`).

### Scripts

| Script                         | What it does                                                             |
| ------------------------------ | ------------------------------------------------------------------------ |
| `npm run dev`                  | Starts the development server                                            |
| `npm run build`                | Builds the static site into `out/`                                       |
| `npm start`                    | Serves `out/` locally (runs `npx serve`)                                 |
| `npm run lint`                 | Runs ESLint                                                              |
| `npm run typecheck`            | Generates route types and runs `tsc --noEmit`                            |
| `npm run check`                | Runs lint, type check and build together                                 |
| `node scripts/copy-fonts.mjs`  | Refreshes `public/fonts/` from the Fontsource packages (already checked in) |
| `node scripts/make-assets.mjs` | Redraws the Open Graph image `public/og.png` (already checked in)        |

## Configuration

| Variable               | Purpose                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | Your production URL, for example `https://linkbio.example.com`. Used for canonical URLs, Open Graph, the sitemap and robots.txt. Defaults to `http://localhost:3000`. **Set it at build time.** |

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com npm run build
```

On Windows PowerShell:

```powershell
$env:NEXT_PUBLIC_SITE_URL="https://your-domain.com"; npm run build
```

This is the address of the builder site. The address of a page someone builds is set per page, under Settings in the builder.

## Deployment

`next.config.ts` sets `output: "export"`, so `npm run build` produces a fully static site in `out/` that any static host can serve. The site uses trailing slashes (`/builder/` maps to `/builder/index.html`), so no rewrites are needed.

`scripts/fix-export.mjs` runs after every build (npm `postbuild`). Next.js 16 writes the per-segment link-prefetch files into nested folders when the build runs on Windows, which makes in-site link clicks request files that are not there. The script renames them to the file names the browser asks for. It does nothing on macOS and Linux, where the export is already correct.

### Vercel

1. Import the repository in Vercel. The Next.js preset is detected automatically.
2. Add the `NEXT_PUBLIC_SITE_URL` environment variable.
3. Deploy. Vercel serves the static export.

### Netlify

- Build command: `npm run build`
- Publish directory: `out`
- Environment variable: `NEXT_PUBLIC_SITE_URL`

### Cloudflare Pages

- Framework preset: None
- Build command: `npm run build`
- Build output directory: `out`
- Environment variables: `NEXT_PUBLIC_SITE_URL`, and `NODE_VERSION=20` if needed

### GitHub Pages

Deploy the `out/` folder, for example with the `actions/upload-pages-artifact` and `actions/deploy-pages` actions after running `npm ci && npm run build`. Add an empty `out/.nojekyll` file so the `_next` folder is served.

The site expects to be served from the root of a domain (a custom domain or a `username.github.io` repository). To serve it from a project subpath such as `/linkbio`, add `basePath: "/linkbio"` to `next.config.ts`, include the subpath in `NEXT_PUBLIC_SITE_URL`, and update the absolute paths in `src/app/manifest.ts`, the sitemap link in `src/components/site/site-footer.tsx` and the `/fonts/` paths (search `src/` for `/fonts/`).

### Any other static host (S3, nginx, Apache, …)

Upload the contents of `out/`. Serve `404.html` for unknown paths. For nginx:

```nginx
location / {
  try_files $uri $uri/ $uri.html =404;
}
error_page 404 /404.html;
```

## Project structure

```
src/
  app/
    (site)/               Landing page, FAQ and privacy (shared header and footer)
    (app)/builder/        The builder
    layout.tsx            Root layout, metadata, theme and toasts
    sitemap.ts, robots.ts, manifest.ts, icon.svg
  components/
    builder/              Builder: block list and editors, design and settings panels,
                          preview, avatar cropper, export and pages dialogs, document store
    landing/              Phone demos on the landing page
    site/                 Header, footer, logo, theme toggle
    ui/                   shadcn/ui components
  lib/
    bio/
      types.ts            The page document: profile, blocks, theme, settings, assets
      render.ts           The renderer: document in, HTML and CSS out (preview and export)
      runtime.ts          The optional inline script (countdown, schedule, click-to-load video)
      url.ts              URL validation and the allowed schemes
      normalize.ts        Rebuilds untrusted JSON into a valid document
      export.ts           Single-file HTML and ZIP export
      themes.ts, fonts.ts, icons.ts, color.ts, checks.ts
      images.ts           Local image resizing and cropping
      storage.ts          IndexedDB and localStorage persistence
      vcard.ts, qr.ts, examples.ts, defaults.ts
scripts/
  fix-export.mjs          Post-build fix for the Windows export (see Deployment)
  copy-fonts.mjs          Copies the bundled fonts and their licences into public/fonts
  make-assets.mjs         Draws public/og.png
public/
  fonts/                  Bundled WOFF2 fonts and their licence texts
  og.png                  Open Graph image
```

A page is one plain `PageDoc` object. `renderPage` in `render.ts` is a pure string function with no DOM or React dependency, and it is the only thing that turns a document into HTML: the builder preview, the landing page demos and both exports all call it. Undo and redo are snapshots of previous documents; history keeps the last 100 steps and merges quick edits to the same field.

### How the export stays safe

- Every piece of user text goes through one HTML escaper, in text and in attributes.
- Every link goes through `checkUrl`, which parses the address and accepts only `http`, `https`, `mailto`, `tel` and `sms`. A link that fails is written as an inert, non-clickable element, and the export review names it.
- Colours must be hex, numbers are clamped, and fonts, icons and enum values must match a known list, so nothing free-form reaches the CSS.
- Images are re-encoded on a canvas in the browser and embedded only as base64 `data:` URLs of known image types.
- The exported page has a Content-Security-Policy meta tag with `default-src 'none'`. Scripts are blocked unless the page needs the small inline script, which is then allowed by its SHA-256 hash only. Frames are allowed only for the privacy-friendly video hosts, and only when the page has a video.

## Privacy

Nothing a user makes is sent anywhere. The app is static HTML, CSS and JavaScript. Pages and images are stored in the browser's own storage (IndexedDB, or `localStorage` where that is unavailable), images are read with the browser File API, and exports are generated as local downloads. Nothing else is saved except the light or dark theme preference.

An exported page makes no requests to anything but its own files and contains no tracker. If a page has a video block, the video host is contacted only after a visitor presses play.

## Limitations

- Pages live in one browser on one device. Clearing site data removes them, so keep a JSON backup of anything that matters. There is no sync.
- A single-file export embeds images and fonts as base64, which makes the file about a third larger than the ZIP version. Use the ZIP for pages with many photos.
- The social preview image and favicon are written as separate files in the ZIP export. Social networks need an absolute address for the preview image, so set the page address in Settings before exporting.
- Scheduled links are hidden and shown by the visitor's browser clock. Without JavaScript a scheduled link stays hidden.
- The video block supports YouTube and Vimeo links only.
- The bundled fonts are Latin subsets. Other scripts fall back to the visitor's system fonts.
- The verified-style badge is decoration, not proof of anything.

## Licences and credits

- **Icons**: [Lucide](https://lucide.dev), ISC licence. Social destinations use generic Lucide glyphs (a camera, a play button, a briefcase and so on). No official brand logos are shipped, in the builder or in exported pages.
- **Fonts**: Inter, Outfit, Space Grotesk, Manrope, Nunito, Fraunces, Playfair Display, Lora, DM Serif Display, Bebas Neue, JetBrains Mono and Caveat, each under the SIL Open Font License 1.1, taken from the Fontsource packages. The licence texts are in `public/fonts/licenses/`, and the ZIP export includes the licence of every font the page uses.
- **Examples**: the starter pages are fictional. The names are made up, the links point to `example.com`, and the artwork is drawn in code for this project.
