import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { DesignNote } from "@/design/DesignSwitch";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "LinkBio builds and exports your link-in-bio page entirely in your browser. No uploads, no accounts, no database and no tracking, in the builder or in the page you export.",
  alternates: { canonical: "/privacy/" },
};

const sections: { title: string; body: string[] }[] = [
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
      "The document is saved automatically in your browser's IndexedDB storage on this device, so your work is still there when you come back. If IndexedDB is unavailable, local storage is used instead. The identifier of the page you last opened is kept in local storage.",
      "Exports (the HTML file, the ZIP, the JSON backup and the QR code) are generated locally and saved through your browser's normal download mechanism.",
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
      "Anything you put on the page, including the details in a save-contact button, is public once you upload it. Only add information you are happy to share.",
      "Once your page is online, the host you chose may keep its own access logs. That relationship is between you, your visitors and your host.",
    ],
  },
  {
    title: "Cookies and local storage",
    body: [
      "LinkBio uses your browser's storage for two things only: your pages (IndexedDB) and small preferences such as light or dark mode and the last page you opened (local storage).",
      "You can remove everything at any time by deleting pages in the builder or by clearing this site's data in your browser settings.",
    ],
  },
  {
    title: "Backups are your responsibility",
    body: [
      "Because nothing is stored on a server, clearing your browser data, using private browsing or switching devices means your pages are not there. Export a JSON backup from the Pages menu for anything you want to keep.",
    ],
  },
  {
    title: "Changes to this policy",
    body: ["If the way LinkBio works changes in a way that affects privacy, this page will be updated and the date below will change."],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <p className="text-sm font-medium text-brand">Privacy</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">Privacy policy</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated: December 23, 2026</p>
      <div className="mt-8 flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand-soft/60 p-5">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand" />
        <p className="text-[15px]">
          <strong>Your page stays on your device.</strong> LinkBio has no backend: it cannot see, store or share what you build.
        </p>
      </div>
      <div className="mt-10 space-y-10">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-xl font-semibold tracking-tight">{s.title}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground">
              {s.title === "Cookies and local storage" ? <DesignNote /> : null}
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
