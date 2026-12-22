"use client";
import { Check, LocateFixed, TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import { plural, t } from "@/i18n";
import { asTag, tagged } from "@/lib/bio/campaign";
import { addAsset, replaceUrl } from "@/lib/bio/edit";
import { getFont } from "@/lib/bio/fonts";
import { pageLinks, shortUrl } from "@/lib/bio/links";
import { pageDescription, pageTitle } from "@/lib/bio/render";
import type { Asset, Campaign, PageSettings } from "@/lib/bio/types";
import { prettyUrl, safeUrl } from "@/lib/bio/url";
import { Choice, LinkField, PictureField, SelectField, Switch, TextField } from "./fields";
import type { Desk } from "./store";

const RTL = new Set(["ar", "he", "fa", "ur"]);
export const LANGUAGES: readonly (readonly [code: string, name: string])[] = [
  ["en", "English"],
  ["ar", "العربية (Arabic)"],
  ["bn", "বাংলা (Bengali)"],
  ["zh", "中文 (Chinese)"],
  ["nl", "Nederlands (Dutch)"],
  ["fr", "Français (French)"],
  ["de", "Deutsch (German)"],
  ["el", "Ελληνικά (Greek)"],
  ["he", "עברית (Hebrew)"],
  ["hi", "हिन्दी (Hindi)"],
  ["id", "Bahasa Indonesia"],
  ["it", "Italiano (Italian)"],
  ["ja", "日本語 (Japanese)"],
  ["ko", "한국어 (Korean)"],
  ["fa", "فارسی (Persian)"],
  ["pl", "Polski (Polish)"],
  ["pt", "Português (Portuguese)"],
  ["ru", "Русский (Russian)"],
  ["es", "Español (Spanish)"],
  ["sv", "Svenska (Swedish)"],
  ["tr", "Türkçe (Turkish)"],
  ["uk", "Українська (Ukrainian)"],
  ["ur", "اردو (Urdu)"],
  ["vi", "Tiếng Việt (Vietnamese)"],
];
/** Alphabets that the bundled typefaces do not have. */
const OTHER_LETTERS = new Set(["ar", "bn", "zh", "el", "he", "hi", "ja", "ko", "fa", "ru", "uk", "ur"]);

/** Every address on the page, and what the check says about it. */
function LinkCheck({ desk, onShow }: { desk: Desk; onShow: (id: string) => void }) {
  const { doc, set } = desk;
  const links = useMemo(() => pageLinks(doc), [doc]);
  const found = links.filter((one) => one.problem || one.hint || one.twin !== null);
  return (
    <section className="check">
      <h2 className="panel-title">Links on this page</h2>
      <p className="note" role="status">
        {!links.length
          ? t("There are no links on the page yet.")
          : found.length
            ? plural(found.length, "{count} of {total} links needs a look.", "{count} of {total} links need a look.", { total: links.length })
            : plural(links.length, "{count} link, written the way it should be.", "{count} links, all written the way they should be.")}
      </p>
      {found.length ? (
        <ul>
          {found.map((one, index) => (
            <li key={`${one.blockId} ${index}`} className={one.problem ? "is-bad" : undefined}>
              <TriangleAlert size={19} aria-hidden="true" />
              <div>
                <strong data-user-content="">{one.label}</strong>
                {one.url ? (
                  <small dir="ltr" translate="no" data-user-content="">
                    {shortUrl(one.url)}
                  </small>
                ) : null}
                <p>{one.problem || (one.twin === null ? one.hint : t("The same address as “{name}”.", { name: one.twin }))}</p>
                <div className="check-do">
                  {one.better ? (
                    <button type="button" className="text-button" onClick={() => set((now) => replaceUrl(now, one.blockId, one.url, one.better ?? one.url))}>
                      <Check size={18} aria-hidden="true" />
                      <span>{t("Use {address}", { address: one.better })}</span>
                    </button>
                  ) : null}
                  <button type="button" className="text-button" onClick={() => onShow(one.blockId)}>
                    <LocateFixed size={18} aria-hidden="true" />
                    Show
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="note">Only the form is checked. No address is opened, because this site sends nothing anywhere.</p>
    </section>
  );
}

function Tags({ desk }: { desk: Desk }) {
  const { doc, set } = desk;
  const { campaign } = doc.settings;
  const change = (more: Partial<Campaign>, label?: string) => set((now) => ({ ...now, settings: { ...now.settings, campaign: { ...now.settings.campaign, ...more } } }), label && `tags ${label}`);
  const first = pageLinks(doc).find((one) => !one.problem && /^https?:/i.test(safeUrl(one.url)));
  const said = (value: string) => {
    const tag = asTag(value);
    return value.trim() && tag !== value.trim() ? t("Written as {tag}", { tag: tag || "–" }) : undefined;
  };
  return (
    <section>
      <h2 className="panel-title">Campaign tags</h2>
      <div className="fields">
        <Switch label="Tag the web links on this page" hint="Adds words such as utm_source to the addresses, so the statistics of your shop or blog can tell who came from this page. Your page itself counts nothing." checked={campaign.on} onChange={(on) => change({ on })} />
        {campaign.on ? (
          <>
            <TextField label="Source" value={campaign.source} max={60} hint={said(campaign.source)} error={campaign.source.trim() ? undefined : "Most statistics ignore tags without a source."} onChange={(source) => change({ source }, "source")} />
            <TextField label="Medium" value={campaign.medium} max={60} hint={said(campaign.medium)} onChange={(medium) => change({ medium }, "medium")} />
            <TextField label="Campaign (optional)" value={campaign.name} max={60} hint={said(campaign.name)} onChange={(name) => change({ name }, "name")} />
            <Switch label="Also say which button was pressed" checked={campaign.each} onChange={(each) => change({ each })} />
            {first ? (
              <div className="field">
                <span className="legend">{t("“{name}” will lead to", { name: first.label })}</span>
                <p className="tag-sample" dir="ltr" translate="no" data-user-content="">
                  {tagged(safeUrl(first.url), campaign, first.label)}
                </p>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}

export function PagePanel({ desk, onShow }: { desk: Desk; onShow: (id: string) => void }) {
  const { doc, set } = desk;
  const { settings, assets, theme } = doc;
  const change = (more: Partial<PageSettings>, label?: string) => set((now) => ({ ...now, settings: { ...now.settings, ...more } }), label && `settings ${label}`);
  const put = (asset: Asset, more: Partial<PageSettings>) => set((now) => ({ ...addAsset(now, asset), settings: { ...now.settings, ...more } }));
  const icon = settings.faviconId ? assets[settings.faviconId] : null;
  const social = settings.socialImageId ? assets[settings.socialImageId] : null;
  const address = safeUrl(settings.url, { webOnly: true });
  const description = pageDescription(doc);
  const known = LANGUAGES.some(([code]) => code === settings.lang);
  const bundled = [theme.fonts.heading, theme.fonts.body].some((id) => getFont(id).file);

  return (
    <div className="panel-in">
      <section>
        <h2 className="panel-title">Search and sharing</h2>
        <div className="fields">
          <TextField label="Page title" value={settings.title} max={120} placeholder={doc.profile.name} onChange={(title) => change({ title }, "title")} />
          <TextField label="Description" rows={3} value={settings.description} max={320} hint="One or two sentences. Left empty, your bio is used." onChange={(text) => change({ description: text }, "description")} />
          <LinkField label="Page address" web value={settings.url} hint="Where the page will live once you upload it. Used for the canonical link, share previews and the QR code." onChange={(url) => change({ url }, "url")} />
          <div className="field">
            <span className="legend">Share preview</span>
            <div className="share-preview" data-user-content="" translate="no">
              {social ? (
                // eslint-disable-next-line @next/next/no-img-element -- a picture from this device
                <img src={social.dataUrl} alt="" />
              ) : null}
              <div>
                <small dir="ltr">{address ? prettyUrl(address).split("/")[0] : t("your-address.example")}</small>
                <strong>{pageTitle(doc)}</strong>
                <span>{description || t("Add a description so link previews have something to show.")}</span>
              </div>
            </div>
          </div>
          <PictureField
            label="Social preview image"
            wide
            role="social"
            asset={social}
            hint="Cropped to 1200 × 630 and saved as JPEG. It is written into the ZIP export and needs the page address above; a single HTML file cannot carry it."
            onPick={(asset) => put(asset, { socialImageId: asset.id })}
            onClear={() => change({ socialImageId: null })}
          />
          <PictureField label="Browser tab icon" role="favicon" asset={icon} hint="Cropped to a square. Without one, a small icon with your initial in the accent colour is used." onPick={(asset) => put(asset, { faviconId: asset.id })} onClear={() => change({ faviconId: null })} />
          <Switch label="Ask search engines not to list this page" checked={settings.noindex} onChange={(noindex) => change({ noindex })} />
        </div>
      </section>

      <LinkCheck desk={desk} onShow={onShow} />
      <Tags desk={desk} />

      <section>
        <h2 className="panel-title">Language and small print</h2>
        <div className="fields">
          <SelectField
            own
            label="Page language"
            value={settings.lang}
            hint="Tells browsers and screen readers how to read the page, and sets the countdown labels."
            onChange={(lang) => change({ lang, dir: RTL.has(lang.split("-")[0]) ? "rtl" : "ltr" })}
            options={[...(known ? [] : [[settings.lang, settings.lang] as const]), ...LANGUAGES].map(([value, name]) => ({ value, name }))}
          />
          <Choice
            label="Text direction"
            value={settings.dir}
            onChange={(dir) => change({ dir })}
            options={[
              { value: "ltr", name: "Left to right" },
              { value: "rtl", name: "Right to left" },
            ]}
          />
          {bundled && OTHER_LETTERS.has(settings.lang.split("-")[0]) ? <p className="note">The bundled fonts cover Latin letters. Other scripts use a font from the visitor&apos;s device.</p> : null}
          <TextField label="Small print at the bottom (optional)" value={settings.footer} max={160} placeholder={t("© Your name")} hint="LinkBio adds no badge or credit of its own." onChange={(footer) => change({ footer }, "footer")} />
        </div>
      </section>
    </div>
  );
}
