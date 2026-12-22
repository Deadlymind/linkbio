"use client";
/** The fields of every kind of block. */
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { uid } from "@/lib/bio/defaults";
import { addAsset, changeBlock, GRID_MAX } from "@/lib/bio/edit";
import { detectPlatform, getPlatform, PLATFORMS } from "@/lib/bio/icons";
import { platformName } from "@/lib/bio/links";
import type { Asset, Block, BlockType, ContactKind, FaqItem, GridItem, LinkAnimation, PageDoc, SocialItem } from "@/lib/bio/types";
import { checkUrl, contactHref, parseVideo, prettyUrl } from "@/lib/bio/url";
import { Choice, DateField, IconField, LinkField, PictureButton, PictureField, readPictures, SelectField, Switch, TextField } from "./fields";
import type { Desk } from "./store";

type Of<T extends BlockType> = Extract<Block, { type: T }>;
type Fields<T extends BlockType> = {
  block: Of<T>;
  /** A label gathers what is typed into one step to undo. */
  set: (change: Partial<Of<T>>, label?: string) => void;
  /** New pictures and what they change, in one step. They took a moment to read, so the block is given as it is by then. */
  put: (pictures: readonly Asset[], change: (now: Of<T>) => Partial<Of<T>>) => void;
  assets: PageDoc["assets"];
};

const of = (assets: PageDoc["assets"], id: string | null) => (id ? assets[id] : null);

export function BlockFields({ block, desk }: { block: Block; desk: Desk }) {
  // Every branch below hands these to the fields of its own kind, which only change what that kind has.
  const tools = {
    set: ((more: Partial<Block>, label?: string) => desk.set((now) => changeBlock(now, block.id, (one) => ({ ...one, ...more }) as Block), label && `${block.id} ${label}`)) as never,
    put: ((pictures: readonly Asset[], more: (now: Block) => Partial<Block>) => desk.set((now) => changeBlock(pictures.reduce(addAsset, now), block.id, (one) => ({ ...one, ...more(one) }) as Block))) as never,
    assets: desk.doc.assets,
  };
  return (
    <div className="fields">
      {block.type === "link" ? (
        <LinkFields block={block} {...tools} />
      ) : block.type === "header" ? (
        <HeaderFields block={block} {...tools} />
      ) : block.type === "text" ? (
        <TextFields block={block} {...tools} />
      ) : block.type === "image" ? (
        <ImageFields block={block} {...tools} />
      ) : block.type === "grid" ? (
        <GridFields block={block} {...tools} />
      ) : block.type === "divider" ? (
        <DividerFields block={block} {...tools} />
      ) : block.type === "social" ? (
        <SocialFields block={block} {...tools} />
      ) : block.type === "video" ? (
        <VideoFields block={block} {...tools} />
      ) : block.type === "contact" ? (
        <ContactFields block={block} {...tools} />
      ) : block.type === "vcard" ? (
        <CardFields block={block} {...tools} />
      ) : block.type === "countdown" ? (
        <CountdownFields block={block} {...tools} />
      ) : (
        <FaqFields block={block} {...tools} />
      )}
    </div>
  );
}

const MOVES: Record<LinkAnimation, string> = { none: "None", pulse: "Pulse", glow: "Glow", wiggle: "Wiggle", bounce: "Bounce" };

function LinkFields({ block, set, put, assets }: Fields<"link">) {
  const { from, until } = block.schedule;
  const [timed] = useState(Boolean(from || until));
  const wrong = Boolean(from && until && Date.parse(until) <= Date.parse(from));
  return (
    <>
      <TextField label="Title" value={block.title} max={120} onChange={(title) => set({ title }, "title")} />
      <LinkField label="Link" value={block.url} hint="A web address, an email address or a phone number." onChange={(url) => set({ url }, "url")} />
      <TextField label="Small text under the title (optional)" value={block.subtitle} max={160} onChange={(subtitle) => set({ subtitle }, "subtitle")} />
      <Choice
        label="In front of the title"
        value={block.leading}
        onChange={(leading) => set({ leading })}
        options={[
          { value: "none", name: "Nothing" },
          { value: "icon", name: "Icon" },
          { value: "thumb", name: "Thumbnail" },
        ]}
      />
      {block.leading === "icon" ? <IconField value={block.icon} onChange={(icon) => set({ icon })} /> : null}
      {block.leading === "thumb" ? <PictureField label="Thumbnail" role="thumb" asset={of(assets, block.thumbId)} hint="Cropped to a square." onPick={(asset) => put([asset], () => ({ thumbId: asset.id }))} onClear={() => set({ thumbId: null })} /> : null}
      <Switch label="Highlight" hint="Shows the button in the accent colour." checked={block.highlight} onChange={(highlight) => set({ highlight })} />
      <SelectField label="Attention animation" value={block.animation} onChange={(animation) => set({ animation })} options={Object.entries(MOVES).map(([value, name]) => ({ value: value as LinkAnimation, name }))} />
      <Switch label="Open in a new tab" checked={block.newTab} onChange={(newTab) => set({ newTab })} />
      <details className="more" open={timed}>
        <summary>Schedule (optional)</summary>
        <div className="fields">
          <DateField label="Show from" clear value={from} onChange={(next) => set({ schedule: { from: next, until } }, "from")} />
          <DateField label="Hide after" clear value={until} error={wrong ? "The end must be after the start." : undefined} onChange={(next) => set({ schedule: { from, until: next } }, "until")} />
          <p className="note">Times use this device&apos;s time zone. A scheduled link appears and disappears on its own, which needs JavaScript in the visitor&apos;s browser; without it the link stays hidden.</p>
        </div>
      </details>
    </>
  );
}

const HeaderFields = ({ block, set }: Fields<"header">) => <TextField label="Heading" value={block.text} max={120} onChange={(text) => set({ text }, "text")} />;

const TextFields = ({ block, set }: Fields<"text">) => (
  <>
    <TextField label="Text" rows={6} value={block.text} max={4000} hint="Line breaks are kept. HTML is shown as plain text." onChange={(text) => set({ text }, "text")} />
    <Choice
      label="Alignment"
      value={block.align}
      onChange={(align) => set({ align })}
      options={[
        { value: "start", name: "Start" },
        { value: "center", name: "Centre" },
        { value: "end", name: "End" },
      ]}
    />
    <Switch label="Show as a card" hint="Adds a soft panel behind the text." checked={block.card} onChange={(card) => set({ card })} />
  </>
);

const ImageFields = ({ block, set, put, assets }: Fields<"image">) => (
  <>
    <PictureField label="Image" wide role="content" asset={of(assets, block.assetId)} hint="Resized to at most 1280 pixels and stored inside the page." onPick={(asset) => put([asset], () => ({ assetId: asset.id }))} onClear={() => set({ assetId: null })} />
    <TextField label="Description for screen readers" value={block.alt} max={200} hint="Say what the picture shows." onChange={(alt) => set({ alt }, "alt")} />
    <TextField label="Caption (optional)" value={block.caption} max={200} onChange={(caption) => set({ caption }, "caption")} />
    <LinkField label="Link when clicked (optional)" value={block.url} onChange={(url) => set({ url }, "url")} />
    <Choice
      label="Shape"
      value={block.ratio}
      onChange={(ratio) => set({ ratio })}
      options={[
        { value: "auto", name: "Original" },
        { value: "square", name: "Square" },
        { value: "wide", name: "Wide" },
        { value: "tall", name: "Tall" },
      ]}
    />
  </>
);

/** Parts of a block in a row: each with its place, and a way out. */
function Parts<T extends { id: string }>({ items, onChange, name, children }: { items: readonly T[]; onChange: (items: T[]) => void; name: (index: number) => string; children: (item: T, index: number) => ReactNode }) {
  const move = (index: number, to: number) => {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  return (
    <ul className="parts">
      {items.map((item, index) => {
        const said = name(index + 1);
        return (
          <li key={item.id}>
            <div className="part-fields">{children(item, index)}</div>
            <div className="part-tools">
              <button type="button" className="icon-button" disabled={!index} onClick={() => move(index, index - 1)} aria-label={t("Move {name} up", { name: said })} title={t("Move up")}>
                <ArrowUp size={19} aria-hidden="true" />
              </button>
              <button type="button" className="icon-button" disabled={index === items.length - 1} onClick={() => move(index, index + 1)} aria-label={t("Move {name} down", { name: said })} title={t("Move down")}>
                <ArrowDown size={19} aria-hidden="true" />
              </button>
              <button type="button" className="icon-button" onClick={() => onChange(items.filter((one) => one.id !== item.id))} aria-label={t("Remove {name}", { name: said })} title={t("Remove")}>
                <Trash2 size={19} aria-hidden="true" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const MOST_PICTURES = GRID_MAX;

function GridFields({ block, set, put, assets }: Fields<"grid">) {
  const [busy, setBusy] = useState(false);
  const change = (id: string, more: Partial<GridItem>, label: string) => set({ items: block.items.map((item) => (item.id === id ? { ...item, ...more } : item)) }, `${id} ${label}`);
  const add = async (files: File[]) => {
    const room = MOST_PICTURES - block.items.length;
    if (files.length > room) toast(t("A grid holds up to 24 images."));
    setBusy(true);
    const pictures = await readPictures(files.slice(0, room), "content");
    setBusy(false);
    if (pictures.length) put(pictures, (now) => ({ items: [...now.items, ...pictures.map((one) => ({ id: uid("i"), assetId: one.id, alt: "", url: "" }))].slice(0, MOST_PICTURES) }));
  };
  return (
    <>
      <Choice
        label="Columns"
        value={block.columns === 3 ? "3" : "2"}
        onChange={(columns) => set({ columns: columns === "3" ? 3 : 2 })}
        options={[
          { value: "2", name: "Two" },
          { value: "3", name: "Three" },
        ]}
      />
      <Parts items={block.items} onChange={(items) => set({ items })} name={(index) => t("Image {index}", { index })}>
        {(item, index) => {
          const picture = of(assets, item.assetId);
          return (
            <>
              <span className="picture-is">
                {picture ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a picture from this device
                  <img src={picture.dataUrl} alt="" />
                ) : null}
              </span>
              <div className="fields">
                <TextField label={t("Description of image {index}", { index: index + 1 })} placeholder={t("Describe the picture")} value={item.alt} max={200} onChange={(alt) => change(item.id, { alt }, "alt")} />
                <LinkField label={t("Link for image {index}", { index: index + 1 })} value={item.url} placeholder={t("Link (optional)")} onChange={(url) => change(item.id, { url }, "url")} />
              </div>
            </>
          );
        }}
      </Parts>
      <PictureButton multiple className="btn btn-line" disabled={busy || block.items.length >= MOST_PICTURES} onFiles={(files) => void add(files)}>
        <ImagePlus size={20} aria-hidden="true" />
        {busy ? "Reading…" : "Add images"}
      </PictureButton>
      {block.items.length >= MOST_PICTURES ? <p className="note">A grid holds up to 24 images.</p> : null}
    </>
  );
}

const DividerFields = ({ block, set }: Fields<"divider">) => (
  <Choice
    label="Style"
    value={block.style}
    onChange={(style) => set({ style })}
    options={[
      { value: "line", name: "Line" },
      { value: "dots", name: "Dots" },
      { value: "wave", name: "Wave" },
      { value: "space", name: "Space" },
    ]}
  />
);

const MOST_ICONS = 24;

function SocialFields({ block, set }: Fields<"social">) {
  const change = (id: string, more: Partial<SocialItem>, label?: string) => set({ items: block.items.map((item) => (item.id === id ? { ...item, ...more } : item)) }, label && `${id} ${label}`);
  /** A link says by itself where it leads, unless somebody has already chosen something else. */
  const typed = (item: SocialItem, url: string) => {
    const checked = checkUrl(url);
    const found = item.platform === "website" && checked.ok ? detectPlatform(checked.href) : null;
    change(item.id, { url, ...(found ? { platform: found } : {}) }, "url");
  };
  return (
    <>
      <Parts items={block.items} onChange={(items) => set({ items })} name={(index) => platformName(block.items[index - 1].platform)}>
        {(item, index) => (
          <div className="fields">
            <SelectField own label={t("Destination of icon {index}", { index: index + 1 })} value={item.platform} onChange={(platform) => change(item.id, { platform })} options={PLATFORMS.map(({ id }) => ({ value: id, name: platformName(id) }))} />
            <LinkField label={t("Link for {name}", { name: platformName(item.platform) })} value={item.url} placeholder={getPlatform(item.platform).placeholder} onChange={(url) => typed(item, url)} />
          </div>
        )}
      </Parts>
      <button type="button" className="btn btn-line" disabled={block.items.length >= MOST_ICONS} onClick={() => set({ items: [...block.items, { id: uid("s"), platform: "website", url: "" }] })}>
        <Plus size={20} aria-hidden="true" />
        Add icon
      </button>
      {block.items.length >= MOST_ICONS ? <p className="note">A row holds up to 24 icons.</p> : null}
      <Choice
        label="Style"
        value={block.style}
        onChange={(style) => set({ style })}
        options={[
          { value: "plain", name: "Plain" },
          { value: "filled", name: "Filled" },
          { value: "outline", name: "Ring" },
        ]}
      />
      <Choice
        label="Size"
        value={block.size}
        onChange={(size) => set({ size })}
        options={[
          { value: "sm", name: "Small" },
          { value: "md", name: "Medium" },
          { value: "lg", name: "Large" },
        ]}
      />
      <p className="note">Icons are generic glyphs, not brand logos. Each one carries the name as its accessible label. Paste a link into a &quot;Website&quot; row and the destination is recognised for you.</p>
    </>
  );
}

function VideoFields({ block, set, put, assets }: Fields<"video">) {
  const found = parseVideo(block.url);
  const wrong = block.url.trim() && !found;
  return (
    <>
      <TextField
        label="YouTube or Vimeo link"
        mode="url"
        dir="ltr"
        max={500}
        value={block.url}
        placeholder="https://www.youtube.com/watch?v=…"
        hint={found ? t("{provider} video recognised.", { provider: found.providerName }) : "Paste the address of the video page."}
        error={wrong ? "Only YouTube and Vimeo video links can be embedded." : undefined}
        onChange={(url) => set({ url }, "url")}
      />
      <TextField label="Title" value={block.title} max={120} onChange={(title) => set({ title }, "title")} />
      <PictureField label="Cover image (optional)" wide role="poster" asset={of(assets, block.posterId)} onPick={(asset) => put([asset], () => ({ posterId: asset.id }))} onClear={() => set({ posterId: null })} />
      <p className="note">Privacy-friendly: the page shows only this cover and a play button. The player, and any request to the video site, starts when a visitor presses play. Without JavaScript the cover links to the video.</p>
    </>
  );
}

const CONTACTS: Record<ContactKind, { name: string; field: string; placeholder: string; mode: "email" | "tel" | "text" | "url"; message?: string }> = {
  email: { name: "Email", field: "Email address", placeholder: "you@example.com", mode: "email", message: "Subject (optional)" },
  phone: { name: "Phone call", field: "Phone number", placeholder: "+1 555 123 4567", mode: "tel" },
  sms: { name: "Text message", field: "Phone number", placeholder: "+1 555 123 4567", mode: "tel", message: "Prefilled message (optional)" },
  whatsapp: { name: "WhatsApp", field: "Phone number with country code", placeholder: "+1 555 123 4567", mode: "tel", message: "Prefilled message (optional)" },
  telegram: { name: "Telegram", field: "User name", placeholder: "@mirasolano", mode: "text" },
  link: { name: "Other messaging link", field: "Link", placeholder: "https://example.com/chat", mode: "url" },
};

function ContactFields({ block, set }: Fields<"contact">) {
  const kind = CONTACTS[block.kind];
  const href = contactHref(block);
  const wrong = block.value.trim() && !href;
  return (
    <>
      <SelectField label="Type" value={block.kind} onChange={(next) => set({ kind: next })} options={(Object.keys(CONTACTS) as ContactKind[]).map((value) => ({ value, name: CONTACTS[value].name }))} />
      <TextField label={kind.field} mode={kind.mode} dir="ltr" max={300} value={block.value} placeholder={kind.placeholder} hint={href ? t("Opens {href}", { href: prettyUrl(href) || href }) : undefined} error={wrong ? "This does not look right yet." : undefined} onChange={(value) => set({ value }, "value")} />
      <TextField label="Button text" value={block.label} max={120} onChange={(label) => set({ label }, "label")} />
      {kind.message ? <TextField label={kind.message} value={block.message} max={300} rows={block.kind === "email" ? undefined : 3} onChange={(message) => set({ message }, "message")} /> : null}
    </>
  );
}

const CARD: readonly { key: "firstName" | "lastName" | "org" | "role" | "phone" | "email" | "website" | "address" | "note"; name: string; max: number; mode?: "tel" | "email" | "url"; rows?: number }[] = [
  { key: "firstName", name: "First name", max: 80 },
  { key: "lastName", name: "Last name", max: 80 },
  { key: "org", name: "Company", max: 120 },
  { key: "role", name: "Job title", max: 120 },
  { key: "phone", name: "Phone", max: 40, mode: "tel" },
  { key: "email", name: "Email", max: 160, mode: "email" },
  { key: "website", name: "Website (optional)", max: 300, mode: "url" },
  { key: "address", name: "Address (optional)", max: 240, rows: 2 },
  { key: "note", name: "Note (optional)", max: 300, rows: 2 },
];

function CardFields({ block, set }: Fields<"vcard">) {
  const nameless = ![block.firstName, block.lastName, block.org].some((one) => one.trim());
  const site = block.website.trim() ? checkUrl(block.website, { webOnly: true }) : null;
  const errors: Partial<Record<(typeof CARD)[number]["key"], string>> = { firstName: nameless ? "Add a name or a company." : undefined, website: site && !site.ok ? site.message : undefined };
  return (
    <>
      <TextField label="Button text" value={block.label} max={120} onChange={(label) => set({ label }, "label")} />
      {CARD.map(({ key, name, ...rest }) => (
        <TextField key={key} label={name} {...rest} dir={rest.mode ? "ltr" : "auto"} value={block[key]} error={errors[key]} onChange={(value) => set({ [key]: value }, key)} />
      ))}
      <p className="note">Visitors download a vCard (.vcf) that opens in their address book. Everything you enter here is public on your page.</p>
    </>
  );
}

const CountdownFields = ({ block, set }: Fields<"countdown">) => (
  <>
    <TextField label="Title" value={block.title} max={120} onChange={(title) => set({ title }, "title")} />
    <DateField label="Counts down to" value={block.target} hint="In this device's time zone. Visitors see the time left wherever they are." onChange={(target) => set({ target }, "target")} />
    <TextField label="Text when the time is up" value={block.doneText} max={120} onChange={(doneText) => set({ doneText }, "done")} />
    <p className="note">Without JavaScript the block shows the date instead of a ticking clock.</p>
  </>
);

const MOST_QUESTIONS = 40;

function FaqFields({ block, set }: Fields<"faq">) {
  const change = (id: string, more: Partial<FaqItem>, label: string) => set({ items: block.items.map((item) => (item.id === id ? { ...item, ...more } : item)) }, `${id} ${label}`);
  return (
    <>
      <TextField label="Heading (optional)" value={block.title} max={120} onChange={(title) => set({ title }, "title")} />
      <Parts items={block.items} onChange={(items) => set({ items })} name={(index) => t("Question {index}", { index })}>
        {(item, index) => (
          <div className="fields">
            <TextField label={t("Question {index}", { index: index + 1 })} value={item.q} max={200} error={!item.q.trim() && item.a.trim() ? "Without a question the answer is left out." : undefined} onChange={(q) => change(item.id, { q }, "q")} />
            <TextField label={t("Answer {index}", { index: index + 1 })} rows={3} value={item.a} max={2000} onChange={(a) => change(item.id, { a }, "a")} />
          </div>
        )}
      </Parts>
      <button type="button" className="btn btn-line" disabled={block.items.length >= MOST_QUESTIONS} onClick={() => set({ items: [...block.items, { id: uid("q"), q: "", a: "" }] })}>
        <Plus size={20} aria-hidden="true" />
        Add question
      </button>
      {block.items.length >= MOST_QUESTIONS ? <p className="note">This block holds up to 40 questions.</p> : null}
      <p className="note">Answers open on click with no JavaScript, using the browser&apos;s own disclosure element.</p>
    </>
  );
}
