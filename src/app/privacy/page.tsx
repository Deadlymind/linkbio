import type { Metadata } from "next";
import { Art } from "@/components/page/art";
import { SavedWork } from "@/components/site/saved-work";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader, SkipLink } from "@/components/site/site-header";
import { DesignNote } from "@/design/DesignSwitch";
import { Updated } from "@/components/site/updated";
import "@/styles/parts.css";
import "@/styles/text.css";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "LinkBio builds and exports your link-in-bio page entirely in your browser. No uploads, no accounts, no database and no tracking, in the builder or in the page you export.",
  alternates: { canonical: "/privacy/" },
};

const sections: { title: string; body: string[]; /** With the note about the one cookie there is. */ design?: true }[] = [
  {
    title: "The short version",
    body: [
      "LinkBio never receives your page. Everything you type, every picture you add and every file you export is handled by code running inside your own browser tab. There are no servers that process your content, no database and no user accounts.",
    ],
  },
  {
    title: "What happens to your content",
    body: [
      "Text, links, colours and settings are kept in the page document in your browser. Pictures are read from your device with the standard File API, resized on a canvas in the tab (which also drops embedded metadata such as camera details and location) and stored inside that same document.",
      "The document is saved automatically in your browser's IndexedDB storage on this device, so your work is still there when you come back. Local storage helps out. It remembers which page you last opened and holds a copy of changes made just before a window closes, until the page is opened or saved again. If IndexedDB is unavailable, it holds your pages as well.",
      "Exports (the HTML file, the ZIP, the QR code, the share card and the backup file) are made on your device and saved through your browser's normal download.",
      "“Send to…” opens another Loadout app in a new tab and hands the QR code or the share card over inside your browser. It is not uploaded.",
    ],
  },
  {
    title: "Data we collect",
    body: [
      "LinkBio does not collect, store or transmit your pages, your pictures, your links or any personal information. There is no analytics script, no advertising and no third-party embed on this site.",
      "The site is delivered as static files. Like any website, the hosting provider that serves those files may keep standard technical access logs (such as IP address, browser type and time of request) for security and reliability. These logs never contain your content.",
    ],
  },
  {
    title: "The page you export",
    body: [
      "The exported page belongs to you and is hosted by you. It contains no tracker, no cookie, no analytics and no request to LinkBio or any other third party. Fonts and images are inside the file or beside it.",
      "If you add a video block, the video player is loaded from the video site only after a visitor presses play. Until then no request is made to that site.",
      "If you switch on campaign tags, the addresses on your page carry words such as utm_source. The linked site can read them. They name your page and the button, never the visitor.",
      "Anything you put on the page, including the details in a save-contact button, is public once you upload it. Only add information you are happy to share.",
      "Once your page is online, the host you chose may keep its own access logs. That relationship is between you, your visitors and your host.",
    ],
  },
  {
    title: "Cookies and storage",
    design: true,
    body: [
      "Your browser's storage holds your pages, the page you dressed on the home page, earlier looks from Remix, small preferences such as the language, light or dark colours and the last page you opened, and a copy of the app itself so that it opens without a connection.",
      "LinkBio has two designs, and each keeps its own pages. When you open the builder here, it copies what is new in the classic design. The pages there stay as they are.",
      "The button on this page deletes your pages and looks, also the pages in the classic design. Clearing this site's data in your browser settings removes the rest as well.",
    ],
  },
  {
    title: "Backups are your responsibility",
    body: ["Nothing is stored on a server. After clearing your browser data, in a private window or on another device your pages are not there. Download a backup file from Pages for anything you want to keep."],
  },
  {
    title: "Changes to this policy",
    body: ["If the way LinkBio works changes in a way that affects privacy, this page will be updated and the date below will change."],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <SkipLink />
      <SiteHeader />
      <main id="main" className="text-page">
        <div className="text-head">
          <h1>Privacy policy</h1>
          <Art art="ghost" className="text-sticker" />
          <p>Your page stays on your device. LinkBio has no backend: it cannot see, store or share what you build.</p>
          <SavedWork />
        </div>
        <div className="text-body">
          {sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.design ? <DesignNote /> : null}
              {section.body.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </section>
          ))}
          <Updated on="2026-12-23" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
