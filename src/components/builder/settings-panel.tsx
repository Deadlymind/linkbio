"use client";

import { pageDescription, pageTitle } from "@/lib/bio/render";
import type { PageDoc } from "@/lib/bio/types";
import { ImageField, Segmented, SelectField, SwitchField, TextField, UrlField } from "./fields";
import type { DocStore } from "./use-doc";

const LANGUAGES: { value: string; label: string; rtl?: boolean }[] = [
  { value: "en", label: "English" },
  { value: "ar", label: "العربية (Arabic)", rtl: true },
  { value: "bn", label: "বাংলা (Bengali)" },
  { value: "zh", label: "中文 (Chinese)" },
  { value: "nl", label: "Nederlands (Dutch)" },
  { value: "fr", label: "Français (French)" },
  { value: "de", label: "Deutsch (German)" },
  { value: "el", label: "Ελληνικά (Greek)" },
  { value: "he", label: "עברית (Hebrew)", rtl: true },
  { value: "hi", label: "हिन्दी (Hindi)" },
  { value: "id", label: "Bahasa Indonesia" },
  { value: "it", label: "Italiano (Italian)" },
  { value: "ja", label: "日本語 (Japanese)" },
  { value: "ko", label: "한국어 (Korean)" },
  { value: "fa", label: "فارسی (Persian)", rtl: true },
  { value: "pl", label: "Polski (Polish)" },
  { value: "pt", label: "Português (Portuguese)" },
  { value: "ru", label: "Русский (Russian)" },
  { value: "es", label: "Español (Spanish)" },
  { value: "sv", label: "Svenska (Swedish)" },
  { value: "tr", label: "Türkçe (Turkish)" },
  { value: "uk", label: "Українська (Ukrainian)" },
  { value: "ur", label: "اردو (Urdu)", rtl: true },
  { value: "vi", label: "Tiếng Việt (Vietnamese)" },
];

export function SettingsPanel({ doc, store }: { doc: PageDoc; store: DocStore }) {
  const s = doc.settings;
  const known = LANGUAGES.some((l) => l.value === s.lang);
  const options = known ? LANGUAGES : [{ value: s.lang, label: s.lang }, ...LANGUAGES];
  const title = pageTitle(doc);
  const description = pageDescription(doc);
  const social = s.socialImageId ? doc.assets[s.socialImageId] : null;

  return (
    <div className="space-y-5">
      <section aria-labelledby="seo-heading" className="space-y-4 rounded-xl border bg-card p-3">
        <h2 id="seo-heading" className="font-sans text-sm font-semibold">
          Search and sharing
        </h2>
        <TextField label="Page title" value={s.title} maxLength={120} userPlaceholder={!!doc.profile.name} placeholder={doc.profile.name || "Your name · links"} onChange={(v) => store.setSettings({ title: v }, "title")} hint="Shown in the browser tab and in search results. Left empty, your display name is used." />
        <TextField label="Description" multiline rows={3} value={s.description} maxLength={320} userPlaceholder placeholder={doc.profile.bio} onChange={(v) => store.setSettings({ description: v }, "description")} hint="One or two sentences. Left empty, your bio is used." />
        <UrlField
          label="Page address"
          webOnly
          optional
          value={s.url}
          placeholder="https://yourname.example.com"
          onChange={(v) => store.setSettings({ url: v }, "url")}
          hint="Where the page will live once you upload it. Used for the canonical link, share previews and the QR code."
        />
        <div className="overflow-hidden rounded-lg border text-xs">
          <p className="border-b bg-muted/50 px-2.5 py-1.5 font-medium text-muted-foreground">Share preview</p>
          {social ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local data URL
            <img src={social.dataUrl} alt="" className="aspect-[1200/630] w-full object-cover" />
          ) : null}
          <div className="space-y-0.5 p-2.5">
            <p className="truncate text-muted-foreground" dir="ltr" translate="no">{s.url.trim() ? s.url.replace(/^https?:\/\//, "").replace(/\/$/, "") : "your-address.example"}</p>
            <p className="truncate text-sm font-semibold" dir="auto" translate="no">{title}</p>
            <p className="line-clamp-2 text-muted-foreground" dir="auto" translate={description ? "no" : undefined}>{description || "Add a description so link previews have something to show."}</p>
          </div>
        </div>
        <ImageField
          label="Social preview image"
          role="social"
          shape="wide"
          asset={social}
          onPick={(asset) => store.withAsset(asset, (d, id) => ({ ...d, settings: { ...d.settings, socialImageId: id } }))}
          onClear={() => store.setSettings({ socialImageId: null })}
          hint="Cropped to 1200 × 630 and saved as JPEG. It is written into the ZIP export and needs the page address above; a single HTML file cannot carry it."
        />
        <ImageField
          label="Browser tab icon"
          role="favicon"
          asset={s.faviconId ? doc.assets[s.faviconId] : null}
          onPick={(asset) => store.withAsset(asset, (d, id) => ({ ...d, settings: { ...d.settings, faviconId: id } }))}
          onClear={() => store.setSettings({ faviconId: null })}
          hint="Cropped to a square. Without one, a small icon with your initial in the accent colour is used."
        />
        <SwitchField label="Ask search engines not to list this page" checked={s.noindex} onChange={(noindex) => store.setSettings({ noindex })} />
      </section>

      <section aria-labelledby="lang-heading" className="space-y-4 rounded-xl border bg-card p-3">
        <h2 id="lang-heading" className="font-sans text-sm font-semibold">
          Language
        </h2>
        <SelectField
          label="Page language"
          value={s.lang}
          options={options}
          onChange={(lang) => {
            const rtl = LANGUAGES.find((l) => l.value === lang)?.rtl ?? false;
            store.setSettings({ lang, dir: rtl ? "rtl" : "ltr" });
          }}
          hint="Tells browsers and screen readers how to read the page, and sets the countdown labels."
        />
        <Segmented
          label="Text direction"
          value={s.dir}
          onChange={(dir) => store.setSettings({ dir })}
          options={[
            { value: "ltr", label: "Left to right" },
            { value: "rtl", label: "Right to left" },
          ]}
        />
        <p className="text-xs text-muted-foreground">The bundled fonts contain Latin letters. For Arabic, Hebrew and other scripts, choose a system font in Design → Fonts, or the device falls back to its own font for those letters.</p>
      </section>

      <section aria-labelledby="footer-heading" className="space-y-4 rounded-xl border bg-card p-3">
        <h2 id="footer-heading" className="font-sans text-sm font-semibold">
          Footer
        </h2>
        <TextField label="Small print at the bottom (optional)" value={s.footer} maxLength={160} placeholder="© Your name" onChange={(footer) => store.setSettings({ footer }, "footer")} hint="LinkBio adds no badge or credit of its own." />
      </section>
    </div>
  );
}
