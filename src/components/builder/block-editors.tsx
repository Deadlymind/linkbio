"use client";

import { t } from "@/i18n";

import { useRef } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { uid } from "@/lib/bio/defaults";
import { detectPlatform, getPlatform, PLATFORMS } from "@/lib/bio/icons";
import { ACCEPT, fileToAsset, ImageError } from "@/lib/bio/images";
import type {
  Block, ContactBlock, ContactKind, CountdownBlock, DividerBlock, FaqBlock, GridBlock, HeaderBlock, ImageBlock, LinkAnimation,
  LinkBlock, PageDoc, SocialBlock, TextBlock, VCardBlock, VideoBlock,
} from "@/lib/bio/types";
import { checkUrl, contactHref, parseVideo } from "@/lib/bio/url";
import { DateTimeField, Field, IconPicker, ImageField, PageIcon, Segmented, SelectField, SwitchField, TextField, UrlField } from "./fields";
import type { DocStore } from "./use-doc";

interface EditorProps<T extends Block> {
  block: T;
  doc: PageDoc;
  store: DocStore;
}

/** Returns a setter bound to one block. A `key` groups fast edits of one field into one undo step. */
function useSet<T extends Block>(block: T, store: DocStore) {
  return (patch: Partial<T>, key?: string) => store.setBlock(block.id, patch as Partial<Block>, key ? `${block.id}:${key}` : undefined);
}

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function RowTools({ index, count, onMove, onRemove, what }: { index: number; count: number; onMove: (to: number) => void; onRemove: () => void; what: string }) {
  const numbered = what === "Image" || what === "Question";
  const item = numbered ? t(what + " {index}", { index: index + 1 }) : what;
  return (
    <div className="flex shrink-0 items-center">
      <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} aria-label={numbered ? t("Move {name} up", { name: item }) : t(`Move ${what} up`)} onClick={() => onMove(index - 1)}>
        <ArrowUp />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" disabled={index === count - 1} aria-label={numbered ? t("Move {name} down", { name: item }) : t(`Move ${what} down`)} onClick={() => onMove(index + 1)}>
        <ArrowDown />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={numbered ? t("Remove {name}", { name: item }) : t(`Remove ${what}`)} onClick={onRemove}>
        <Trash2 />
      </Button>
    </div>
  );
}

const ANIMATIONS: { value: LinkAnimation; label: string }[] = [
  { value: "none", label: "None" },
  { value: "pulse", label: "Pulse" },
  { value: "glow", label: "Glow" },
  { value: "wiggle", label: "Wiggle" },
  { value: "bounce", label: "Bounce" },
];

function LinkEditor({ block, doc, store }: EditorProps<LinkBlock>) {
  const set = useSet(block, store);
  const scheduleError = block.schedule.from && block.schedule.until && Date.parse(block.schedule.until) <= Date.parse(block.schedule.from) ? "The end must be after the start." : undefined;
  return (
    <div className="space-y-4">
      <TextField label="Title" value={block.title} maxLength={120} onChange={(title) => set({ title }, "title")} />
      <UrlField label="Link" value={block.url} onChange={(url) => set({ url }, "url")} hint="A web address, an email address or a phone number." />
      <TextField label="Small text under the title (optional)" value={block.subtitle} maxLength={160} onChange={(subtitle) => set({ subtitle }, "subtitle")} />
      <Segmented
        label="In front of the title"
        value={block.leading}
        onChange={(leading) => set({ leading })}
        options={[
          { value: "none", label: "Nothing" },
          { value: "icon", label: "Icon" },
          { value: "thumb", label: "Thumbnail" },
        ]}
      />
      {block.leading === "icon" ? <IconPicker value={block.icon} onChange={(icon) => set({ icon })} /> : null}
      {block.leading === "thumb" ? (
        <ImageField
          label="Thumbnail"
          role="thumb"
          asset={block.thumbId ? doc.assets[block.thumbId] : null}
          onPick={(asset) => store.withAsset(asset, (d, id) => ({ ...d, blocks: d.blocks.map((b) => (b.id === block.id ? { ...b, thumbId: id } : b)) as Block[] }))}
          onClear={() => set({ thumbId: null })}
          hint="Cropped to a square."
        />
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Attention animation" value={block.animation} onChange={(animation) => set({ animation })} options={ANIMATIONS} />
        <div className="flex items-end pb-1.5">
          <SwitchField label="Highlight" checked={block.highlight} onChange={(highlight) => set({ highlight })} />
        </div>
      </div>
      <SwitchField label="Open in a new tab" checked={block.newTab} onChange={(newTab) => set({ newTab })} />
      <fieldset className="space-y-3 rounded-lg border p-3">
        <legend className="px-1 text-xs font-medium text-muted-foreground">Schedule (optional)</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DateTimeField label="Show from" value={block.schedule.from} clearable onChange={(from) => set({ schedule: { ...block.schedule, from } })} />
          <DateTimeField label="Hide after" value={block.schedule.until} clearable error={scheduleError} onChange={(until) => set({ schedule: { ...block.schedule, until } })} />
        </div>
        <p className="text-xs text-muted-foreground">Times use this device&apos;s time zone. A scheduled link appears and disappears on its own, which needs JavaScript in the visitor&apos;s browser; without it the link stays hidden.</p>
      </fieldset>
    </div>
  );
}

function HeaderEditor({ block, store }: EditorProps<HeaderBlock>) {
  const set = useSet(block, store);
  return <TextField label="Heading" value={block.text} maxLength={120} onChange={(text) => set({ text }, "text")} />;
}

function TextEditor({ block, store }: EditorProps<TextBlock>) {
  const set = useSet(block, store);
  return (
    <div className="space-y-4">
      <TextField label="Text" multiline rows={5} value={block.text} maxLength={4000} onChange={(text) => set({ text }, "text")} hint="Line breaks are kept. HTML is shown as plain text." />
      <Segmented
        label="Alignment"
        value={block.align}
        onChange={(align) => set({ align })}
        options={[
          { value: "start", label: "Start" },
          { value: "center", label: "Centre" },
          { value: "end", label: "End" },
        ]}
      />
      <SwitchField label="Show as a card" hint="Adds a soft panel behind the text." checked={block.card} onChange={(card) => set({ card })} />
    </div>
  );
}

function ImageEditor({ block, doc, store }: EditorProps<ImageBlock>) {
  const set = useSet(block, store);
  return (
    <div className="space-y-4">
      <ImageField
        label="Image"
        role="content"
        shape="wide"
        asset={block.assetId ? doc.assets[block.assetId] : null}
        onPick={(asset) => store.withAsset(asset, (d, id) => ({ ...d, blocks: d.blocks.map((b) => (b.id === block.id ? { ...b, assetId: id } : b)) as Block[] }))}
        onClear={() => set({ assetId: null })}
        hint="Resized to at most 1280 pixels and stored inside the page."
      />
      <TextField label="Description for screen readers" value={block.alt} maxLength={200} onChange={(alt) => set({ alt }, "alt")} hint="Say what the picture shows." />
      <TextField label="Caption (optional)" value={block.caption} maxLength={200} onChange={(caption) => set({ caption }, "caption")} />
      <UrlField label="Link when clicked (optional)" optional value={block.url} onChange={(url) => set({ url }, "url")} />
      <Segmented
        label="Shape"
        value={block.ratio}
        onChange={(ratio) => set({ ratio })}
        options={[
          { value: "auto", label: "Original" },
          { value: "square", label: "Square" },
          { value: "wide", label: "Wide" },
          { value: "tall", label: "Tall" },
        ]}
      />
    </div>
  );
}

function GridEditor({ block, doc, store }: EditorProps<GridBlock>) {
  const set = useSet(block, store);
  const input = useRef<HTMLInputElement>(null);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    // Copy the list, then reset the field at once: after an early return the same file could not be picked again.
    const all = Array.from(files);
    if (input.current) input.current.value = "";
    const room = 24 - block.items.length;
    const picked = all.slice(0, Math.max(0, room));
    if (!picked.length) return toast.error("A grid holds up to 24 images.");
    const added: { assetId: string; name: string }[] = [];
    let current = doc;
    for (const file of picked) {
      try {
        const asset = await fileToAsset(file, "content");
        current = { ...current, assets: { ...current.assets, [asset.id]: asset } };
        added.push({ assetId: asset.id, name: file.name });
      } catch (e) {
        toast.error(`${file.name}: ${t(e instanceof ImageError ? e.message : "could not be added.")}`);
      }
    }
    if (!added.length) return;
    const assets = current.assets;
    store.update((d) => ({
      ...d,
      assets: { ...d.assets, ...Object.fromEntries(added.map((a) => [a.assetId, assets[a.assetId]])) },
      blocks: d.blocks.map((b) => (b.id === block.id && b.type === "grid" ? { ...b, items: [...b.items, ...added.map((a) => ({ id: uid("g"), assetId: a.assetId, alt: "", url: "" }))] } : b)),
    }));
    if (input.current) input.current.value = "";
  }

  const setItem = (id: string, patch: Partial<GridBlock["items"][number]>, key: string) => set({ items: block.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }, `${id}:${key}`);

  return (
    <div className="space-y-4">
      <Segmented
        label="Columns"
        value={String(block.columns) as "2" | "3"}
        onChange={(v) => set({ columns: v === "3" ? 3 : 2 })}
        options={[
          { value: "2", label: "Two" },
          { value: "3", label: "Three" },
        ]}
      />
      <ul className="space-y-2">
        {block.items.map((it, i) => {
          const asset = it.assetId ? doc.assets[it.assetId] : null;
          const check = it.url.trim() ? checkUrl(it.url) : null;
          return (
            <li key={it.id} className="flex gap-2 rounded-lg border p-2">
              <div className="bg-checker size-14 shrink-0 overflow-hidden rounded-md border">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL */}
                {asset ? <img src={asset.dataUrl} alt="" className="size-full object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <Input aria-label={t("Description of image {index}", { index: i + 1 })} placeholder="Describe the picture" value={it.alt} maxLength={200} onChange={(e) => setItem(it.id, { alt: e.target.value }, "alt")} />
                <Input aria-label={t("Link for image {index}", { index: i + 1 })} placeholder="Link (optional)" dir="ltr" spellCheck={false} value={it.url} aria-invalid={check && !check.ok ? true : undefined} onChange={(e) => setItem(it.id, { url: e.target.value }, "url")} />
                {check && !check.ok ? <p className="text-xs text-destructive">{check.message}</p> : null}
              </div>
              <RowTools index={i} count={block.items.length} what="Image" onMove={(to) => set({ items: move(block.items, i, to) })} onRemove={() => set({ items: block.items.filter((x) => x.id !== it.id) })} />
            </li>
          );
        })}
      </ul>
      <input ref={input} type="file" accept={ACCEPT} multiple className="sr-only" aria-label="Add images to the grid" onChange={(e) => void addFiles(e.target.files)} />
      <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
        <ImagePlus /> Add images
      </Button>
    </div>
  );
}

function DividerEditor({ block, store }: EditorProps<DividerBlock>) {
  const set = useSet(block, store);
  return (
    <Segmented
      label="Style"
      value={block.style}
      onChange={(style) => set({ style })}
      options={[
        { value: "line", label: "Line" },
        { value: "dots", label: "Dots" },
        { value: "wave", label: "Wave" },
        { value: "space", label: "Space" },
      ]}
    />
  );
}

function SocialEditor({ block, store }: EditorProps<SocialBlock>) {
  const set = useSet(block, store);
  const setItem = (id: string, patch: Partial<SocialBlock["items"][number]>, key?: string) => set({ items: block.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }, key ? `${id}:${key}` : undefined);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Segmented
          label="Style"
          value={block.style}
          onChange={(style) => set({ style })}
          options={[
            { value: "plain", label: "Plain" },
            { value: "filled", label: "Filled" },
            { value: "outline", label: "Ring" },
          ]}
        />
        <Segmented
          label="Size"
          value={block.size}
          onChange={(size) => set({ size })}
          options={[
            { value: "sm", label: "S" },
            { value: "md", label: "M" },
            { value: "lg", label: "L" },
          ]}
        />
      </div>
      <ul className="space-y-2">
        {block.items.map((it, i) => {
          const platform = getPlatform(it.platform);
          const check = it.url.trim() ? checkUrl(it.url) : null;
          return (
            <li key={it.id} className="rounded-lg border p-2">
              <div className="flex items-center gap-2">
                <Select value={it.platform} onValueChange={(p) => setItem(it.id, { platform: p })}>
                  <SelectTrigger size="sm" className="min-w-0 flex-1" aria-label={t("Destination of icon {index}", { index: i + 1 })}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORMS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <PageIcon name={p.icon} size={14} /> <bdi translate="no">{p.id === "medium" ? p.label : t(p.label)}</bdi>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <RowTools index={i} count={block.items.length} what={`${platform.label} icon`} onMove={(to) => set({ items: move(block.items, i, to) })} onRemove={() => set({ items: block.items.filter((x) => x.id !== it.id) })} />
              </div>
              <Input
                className="mt-2"
                aria-label={`${platform.label} link`}
                placeholder={platform.placeholder}
                dir="ltr"
                spellCheck={false}
                autoCapitalize="none"
                value={it.url}
                aria-invalid={check && !check.ok ? true : undefined}
                onChange={(e) => {
                  const url = e.target.value;
                  const r = checkUrl(url);
                  const guess = r.ok && it.platform === "website" ? detectPlatform(r.href) : null;
                  setItem(it.id, guess ? { url, platform: guess } : { url }, "url");
                }}
              />
              {check && !check.ok ? <p className="mt-1 text-xs text-destructive">{check.message}</p> : null}
            </li>
          );
        })}
      </ul>
      <Button type="button" variant="outline" size="sm" disabled={block.items.length >= 24} onClick={() => set({ items: [...block.items, { id: uid("s"), platform: "website", url: "" }] })}>
        <Plus /> Add icon
      </Button>
      <p className="text-xs text-muted-foreground">Icons are generic glyphs, not brand logos. Each one carries the name as its accessible label. Paste a link into a &quot;Website&quot; row and the destination is recognised for you.</p>
    </div>
  );
}

function VideoEditor({ block, doc, store }: EditorProps<VideoBlock>) {
  const set = useSet(block, store);
  const video = parseVideo(block.url);
  const base = block.url.trim() ? checkUrl(block.url, { webOnly: true }) : null;
  return (
    <div className="space-y-4">
      <Field
        label="YouTube or Vimeo link"
        error={block.url.trim() && !video ? (base && !base.ok ? base.message : "Only YouTube and Vimeo video links can be embedded.") : undefined}
        hint={video ? `${video.providerName} video recognised.` : "Paste the address of the video page."}
      >
        <Input aria-label="YouTube or Vimeo link" dir="ltr" spellCheck={false} placeholder="https://www.youtube.com/watch?v=…" value={block.url} aria-invalid={block.url.trim() && !video ? true : undefined} onChange={(e) => set({ url: e.target.value }, "url")} />
      </Field>
      <TextField label="Title" value={block.title} maxLength={120} onChange={(title) => set({ title }, "title")} />
      <ImageField
        label="Cover image (optional)"
        role="poster"
        shape="wide"
        asset={block.posterId ? doc.assets[block.posterId] : null}
        onPick={(asset) => store.withAsset(asset, (d, id) => ({ ...d, blocks: d.blocks.map((b) => (b.id === block.id ? { ...b, posterId: id } : b)) as Block[] }))}
        onClear={() => set({ posterId: null })}
      />
      <p className="text-xs text-muted-foreground">Privacy-friendly: the page shows only this cover and a play button. The player, and any request to the video site, starts when a visitor presses play. Without JavaScript the cover links to the video.</p>
    </div>
  );
}

const CONTACT_KINDS: { value: ContactKind; label: string; field: string; placeholder: string; message?: string }[] = [
  { value: "email", label: "Email", field: "Email address", placeholder: "you@example.com", message: "Subject (optional)" },
  { value: "phone", label: "Phone call", field: "Phone number", placeholder: "+1 555 123 4567" },
  { value: "sms", label: "Text message", field: "Phone number", placeholder: "+1 555 123 4567", message: "Prefilled message (optional)" },
  { value: "whatsapp", label: "WhatsApp", field: "Phone number with country code", placeholder: "+1 555 123 4567", message: "Prefilled message (optional)" },
  { value: "telegram", label: "Telegram", field: "User name", placeholder: "@mirasolano" },
  { value: "link", label: "Other messaging link", field: "Link", placeholder: "https://example.com/chat" },
];

function ContactEditor({ block, store }: EditorProps<ContactBlock>) {
  const set = useSet(block, store);
  const kind = CONTACT_KINDS.find((k) => k.value === block.kind) ?? CONTACT_KINDS[0];
  const href = contactHref(block);
  return (
    <div className="space-y-4">
      <SelectField label="Type" value={block.kind} onChange={(k) => set({ kind: k })} options={CONTACT_KINDS.map((k) => ({ value: k.value, label: k.label }))} />
      <TextField
        label={kind.field}
        value={block.value}
        placeholder={kind.placeholder}
        dir="ltr"
        inputMode={block.kind === "email" ? "email" : block.kind === "link" || block.kind === "telegram" ? "text" : "tel"}
        onChange={(value) => set({ value }, "value")}
        error={block.value.trim() && !href ? "This does not look right yet." : undefined}
        hint={href ? <span className="break-all">Opens {href.length > 60 ? `${href.slice(0, 60)}…` : href}</span> : undefined}
      />
      <TextField label="Button text" value={block.label} maxLength={120} onChange={(label) => set({ label }, "label")} />
      {kind.message ? <TextField label={kind.message} value={block.message} maxLength={300} onChange={(message) => set({ message }, "message")} /> : null}
    </div>
  );
}

function VCardEditor({ block, store }: EditorProps<VCardBlock>) {
  const set = useSet(block, store);
  const missing = ![block.firstName, block.lastName, block.org].some((s) => s.trim());
  return (
    <div className="space-y-4">
      <TextField label="Button text" value={block.label} maxLength={120} onChange={(label) => set({ label }, "label")} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="First name" value={block.firstName} maxLength={80} onChange={(firstName) => set({ firstName }, "first")} error={missing ? "Add a name or a company." : undefined} />
        <TextField label="Last name" value={block.lastName} maxLength={80} onChange={(lastName) => set({ lastName }, "last")} />
        <TextField label="Company" value={block.org} maxLength={120} onChange={(org) => set({ org }, "org")} />
        <TextField label="Job title" value={block.role} maxLength={120} onChange={(role) => set({ role }, "role")} />
        <TextField label="Phone" value={block.phone} maxLength={40} dir="ltr" inputMode="tel" onChange={(phone) => set({ phone }, "phone")} />
        <TextField label="Email" value={block.email} maxLength={160} dir="ltr" inputMode="email" onChange={(email) => set({ email }, "email")} />
      </div>
      <UrlField label="Website (optional)" optional webOnly value={block.website} onChange={(website) => set({ website }, "website")} />
      <TextField label="Address (optional)" value={block.address} maxLength={240} onChange={(address) => set({ address }, "address")} />
      <TextField label="Note (optional)" value={block.note} maxLength={300} onChange={(note) => set({ note }, "note")} />
      <p className="text-xs text-muted-foreground">Visitors download a vCard (.vcf) that opens in their address book. Everything you enter here is public on your page.</p>
    </div>
  );
}

function CountdownEditor({ block, store }: EditorProps<CountdownBlock>) {
  const set = useSet(block, store);
  return (
    <div className="space-y-4">
      <TextField label="Title" value={block.title} maxLength={120} onChange={(title) => set({ title }, "title")} />
      <DateTimeField label="Counts down to" value={block.target} onChange={(target) => target && set({ target })} hint="In this device's time zone. Visitors see the time left wherever they are." />
      <TextField label="Text when the time is up" value={block.doneText} maxLength={120} onChange={(doneText) => set({ doneText }, "done")} />
      <p className="text-xs text-muted-foreground">Without JavaScript the block shows the date instead of a ticking clock.</p>
    </div>
  );
}

function FaqEditor({ block, store }: EditorProps<FaqBlock>) {
  const set = useSet(block, store);
  const setItem = (id: string, patch: Partial<FaqBlock["items"][number]>, key: string) => set({ items: block.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }, `${id}:${key}`);
  return (
    <div className="space-y-4">
      <TextField label="Heading (optional)" value={block.title} maxLength={120} onChange={(title) => set({ title }, "title")} />
      <ul className="space-y-2">
        {block.items.map((it, i) => (
          <li key={it.id} className="space-y-1.5 rounded-lg border p-2">
            <div className="flex items-center gap-2">
              <Input aria-label={t("Question {index}", { index: i + 1 })} placeholder="Question" value={it.q} maxLength={200} dir="auto" onChange={(e) => setItem(it.id, { q: e.target.value }, "q")} />
              <RowTools index={i} count={block.items.length} what="Question" onMove={(to) => set({ items: move(block.items, i, to) })} onRemove={() => set({ items: block.items.filter((x) => x.id !== it.id) })} />
            </div>
            <Textarea aria-label={t("Answer {index}", { index: i + 1 })} placeholder="Answer" rows={2} value={it.a} maxLength={2000} dir="auto" className="min-h-0" onChange={(e) => setItem(it.id, { a: e.target.value }, "a")} />
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" size="sm" disabled={block.items.length >= 40} onClick={() => set({ items: [...block.items, { id: uid("q"), q: "", a: "" }] })}>
        <Plus /> Add question
      </Button>
      <p className="text-xs text-muted-foreground">Answers open on click with no JavaScript, using the browser&apos;s own disclosure element.</p>
    </div>
  );
}

export function BlockEditor({ block, doc, store }: EditorProps<Block>) {
  switch (block.type) {
    case "link":
      return <LinkEditor block={block} doc={doc} store={store} />;
    case "header":
      return <HeaderEditor block={block} doc={doc} store={store} />;
    case "text":
      return <TextEditor block={block} doc={doc} store={store} />;
    case "image":
      return <ImageEditor block={block} doc={doc} store={store} />;
    case "grid":
      return <GridEditor block={block} doc={doc} store={store} />;
    case "divider":
      return <DividerEditor block={block} doc={doc} store={store} />;
    case "social":
      return <SocialEditor block={block} doc={doc} store={store} />;
    case "video":
      return <VideoEditor block={block} doc={doc} store={store} />;
    case "contact":
      return <ContactEditor block={block} doc={doc} store={store} />;
    case "vcard":
      return <VCardEditor block={block} doc={doc} store={store} />;
    case "countdown":
      return <CountdownEditor block={block} doc={doc} store={store} />;
    case "faq":
      return <FaqEditor block={block} doc={doc} store={store} />;
  }
}
