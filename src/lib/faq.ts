export const faqs: { q: string; a: string }[] = [
  {
    q: "Is LinkBio really free?",
    a: "Yes. There is no account, no paid plan and no watermark, and nothing is held back. You build the page in your browser and download it. Hosting is up to you, and a static page like this fits comfortably in the free tier of most hosts.",
  },
  {
    q: "What exactly do I get when I export?",
    a: "A single index.html file with the styles, pictures, stickers and fonts inside it. Or a ZIP with the page, its pictures and its fonts as separate files, and a short README about hosting. The page has no build step and no dependencies: upload it and it works.",
  },
  {
    q: "Where do I host the page?",
    a: "Anywhere that serves static files: GitHub Pages, Netlify, Cloudflare Pages, Vercel, an S3 bucket, or the web space that came with your domain. The README in the ZIP walks through the common options.",
  },
  {
    q: "What does the Remix button do?",
    a: "It gives the page a new look at a press: type, colours, shapes and background, chosen to go together. Every text is measured and moved until it stands out clearly. Lock the parts you want to keep, take a step back with Undo, or pick an earlier look from the strip below the button.",
  },
  {
    q: "Can I use stickers of my own?",
    a: "Yes. Besides the drawn set you can stick any picture on the page, in front of the texts or behind them. Pictures with a transparent background get a white edge like the others. A sticker holds on to the block it was stuck to, so it stays in place on wide and narrow screens.",
  },
  {
    q: "Does the exported page track my visitors?",
    a: "No. The page makes no requests to other websites: no analytics, no cookies, no font service and no scripts from anywhere else. A Content-Security-Policy tag in the file blocks everything the page does not need. If you add a video, the player is only loaded after a visitor presses play.",
  },
  {
    q: "What are campaign tags?",
    a: "Words at the end of an address, such as utm_source, that tell the statistics of the linked site where a visitor came from. They are off until you switch them on. Your page counts nothing itself, and the tags name the page, never the person.",
  },
  {
    q: "Does the page need JavaScript?",
    a: "Not for links, images, text, social icons, the save-contact button or the FAQ, which uses the browser's own open-and-close element. A tiny inline script is added only when you use a countdown, a scheduled link or a video. Without JavaScript the countdown shows its date, the video becomes a normal link, and scheduled links stay hidden.",
  },
  {
    q: "Where is my work saved?",
    a: "In your browser's own storage (IndexedDB) on this device. It is saved by itself as you work and is never uploaded. To move a page to another device or to keep a backup, open Pages, download the backup file, and open it on the other side.",
  },
  {
    q: "Are my photos uploaded anywhere?",
    a: "No. Pictures are read by your browser, resized on a canvas (which also removes metadata such as location) and stored inside the page document on your device. They only leave your device when you upload your exported page to your own host.",
  },
  {
    q: "Which kinds of links are allowed?",
    a: "Web addresses (http and https), email (mailto), phone (tel) and text message (sms) links. Anything else, such as a javascript: or data: address, is refused in the editor and written as plain text in the export, so it can never run on your page. Everything you type is escaped before it becomes HTML.",
  },
  {
    q: "Why are the social icons not the real logos?",
    a: "Brand logos are trademarks with their own usage rules, so LinkBio does not bundle them. Each destination gets a simple generic glyph, such as a camera or a play button, with the network's name as its accessible label. The glyphs come from the Lucide icon set, which is published under the ISC licence.",
  },
  {
    q: "How does the contrast check work?",
    a: "LinkBio measures the contrast ratio between button text and the button surface, and between page text and the background, using the WCAG formula. If either falls below 4.5 to 1 it warns you and offers a one-click fix that nudges the colour until it passes. With a photo background the result is a worst-case estimate.",
  },
  {
    q: "Can I use right-to-left languages?",
    a: "Yes. Set the language and the direction of the page under Page. The layout uses logical CSS properties, so it mirrors correctly for Arabic, Hebrew, Persian and Urdu. The bundled fonts have Latin letters, and many of them Cyrillic ones. For other scripts the visitor's device adds its own font.",
  },
  {
    q: "What does the QR code contain?",
    a: "Only the address you enter for your page. It is drawn in your browser and can be downloaded as PNG or SVG for posters, menus and business cards. Enter the address your page will have once it is uploaded.",
  },
  {
    q: "Can I edit the page after I publish it?",
    a: "Yes. Your page stays in the builder. Change it, export again and replace the files on your host. Because the result is plain HTML, you can also edit the file by hand.",
  },
];
