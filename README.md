![LinkBio: a page on a phone in the middle, stickers on its left, twelve outfits and the blocks on its right](.github/screenshot.jpg)

# LinkBio

**[linkbio.deadlymind.com](https://linkbio.deadlymind.com)**

A phone to dress up. Put links, pictures and stickers on it, change its clothes, and take the page home as one HTML file for your own web space. It is the page behind the link in your bio, and everything happens in the browser: there is no server, no account and no tracking.

## What it does

**Dressing up**

- Twelve outfits. Each one changes type, colours, shapes and background together and leaves the words alone.
- Remix gives the page a new look at a press. Every text is measured against what is behind it and stays readable. Lock the parts you like, step back, or pick an earlier look from the strip.
- 48 stickers and shapes drawn for this app, in your own colours, five of them with your own word on them. Any picture can be a sticker too. They go in front of the texts or behind them, and each one holds on to its block, so it stays in place on narrow and wide screens.
- Everything by hand as well: 21 fonts, twelve patterns, gradients, a photo behind the page, seven shapes for the portrait, five kinds of button with six kinds of corner. A contrast check warns and offers a fix.

**What is on it**

- Twelve blocks: link button, section header, text, image, image grid, divider, social icons, video, contact button, contact card, countdown and FAQ.
- Links from a list. Paste addresses from a note, a spreadsheet, a CSV file or the bookmarks of a browser. They become buttons with names and icons, and what is there twice stays out.
- Every address is checked while you type it. Links can appear and disappear at a given time.
- Campaign tags (utm) on all web links, if you want them.

**Taking it along**

- One `index.html` with styles, pictures, stickers and fonts inside. It asks no other server for anything and says so in its security policy.
- Or a ZIP with separate files, a social preview, the licences of the fonts and a short guide to hosting.
- A QR code of the address as PNG or SVG, and a share card of 1200 by 630 pixels in the look of the page.
- Before the download the app lists what is open: broken or doubled links, pictures without a description, texts that are hard to read.

**Nothing gets lost**

- As many pages as you like, kept in the browser, with undo and redo. With two windows open neither writes over the other.
- A backup file moves a page to another device. Pages and backups from the first version open as they were.
- Everything works with the mouse, with fingers and with the keyboard, stickers included. Press `?` for the shortcuts and Ctrl+K for all commands.
- 20 languages, light and dark, and it works offline once it has been opened.

## Privacy

Pages and pictures never leave the device. Pictures are read with the File API and redrawn, which drops notes such as the place where they were taken. Pages, earlier looks, the language and the theme are kept in this browser, and the privacy page has a button that clears them. An exported page has no counter, no cookies and no third-party files. A video loads only after a visitor presses play.

## How it is built

Next.js 16 as a static export, React 19, TypeScript and plain CSS. Dragging rows uses dnd-kit, the ZIP fflate, the QR code qrcode-generator, and the icons come from Lucide.

- **One renderer.** `renderPage(doc, options)` writes the page on the phone, the small phones on the home page and the exported file. The browser tests hold the preview against the file in all twelve outfits at three widths.
- **Stickers belong to a block.** Their place is a share of the block's width and height plus a distance in pixels. On a narrow screen `across()` keeps those that stand beside the column in sight.
- **Remix** (`remix.ts`) mixes colours in OKLCH, picks shapes and fonts that go together, and then measures each text against the worst spot behind it: both ends of a gradient, every colour of a pattern, a photo below its veil. Tests run it two thousand times.
- **Nothing runs that should not.** Only `http`, `https`, `mailto`, `tel` and `sms` reach a page. All text is escaped, imported files are rebuilt field by field, and the exported file carries a strict Content-Security-Policy. The page works without JavaScript. A small script is added only for a countdown, a timed link or a video, and the policy allows it by its hash.
- **Old pages.** `normalize.ts` turns any stored or imported page into a whole one. A page from the first version is part of the tests, next to the file the first version made of it: it still has to look the same, part by part.
- **Two designs.** The classic design runs at the same address and keeps its pages under its own names. `classic.ts` only reads them. What is new or changed there is copied when the builder opens, and a page that was changed on both sides stays on both.

```
src/
  app/                 Pages: home, builder, FAQ, privacy
  components/
    home/              Headline, table around the phone, fan of outfits, pasted list, file
    desk/              The workspace: blocks, page, style, stickers, windows, storage
    page/              The phone, its page in a frame, handles for stickers, carrying things
    site/              Header, footer, saved work
  lib/bio/             The engine: document, renderer, outfits, remix, stickers, patterns,
                       links, checks, export, share card, QR code, storage
  kit/                 Parts shared by all Loadout apps
public/fonts/          Fonts for exported pages, with their licences
public/letters/        Further alphabets of the same fonts, taken along only when a page needs them
e2e/                   Browser tests, and the social card
```

## Development

Node.js 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm test           # unit tests of the engine
npm run build      # static site in out/
npm run e2e        # browser tests against out/
```

`/builder/?example=musician` starts from an example (`illustrator`, `creator`, `shop`, `musician`, `freelancer` or `restaurant`) and `/builder/?new=1` from an empty page. Set `NEXT_PUBLIC_SITE_URL` when you build for another address. `out/` can be served by any static host from the root of a domain, with `404.html` for addresses that do not exist.

## Limits

- The bundled fonts have Latin letters, all but Bagel Fat One also those of Polish, Turkish and their neighbours. Eight have Cyrillic and eight Vietnamese ones. Other scripts are shown in the fonts of the visitor's device, and the check before the export says so.
- Pictures are scaled down when they are added: 512 pixels for the portrait, 480 for stickers, 1280 for blocks and 1920 for the background. Files over 25 MB are refused, and moving pictures become still ones.
- A page holds up to 500 blocks and 60 stickers.
- Timed links need JavaScript in the visitor's browser. Without it they stay hidden.
- Text over a photo is judged by a worst case, because the app does not look at each spot of the picture.
