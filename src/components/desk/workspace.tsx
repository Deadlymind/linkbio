"use client";
import dynamic from "next/dynamic";
import { Check, CloudAlert, Eye, Files, LayoutList, Loader, Monitor, Paintbrush, Play, Redo2, Settings2, Smartphone, Sticker as StickerIcon, Tablet, Undo2 } from "lucide-react";
import { type ReactNode, startTransition, useEffect, useRef, useState } from "react";
import { type Cargo, drawCargo } from "@/components/page/cargo";
import { type Point, useCarry } from "@/components/page/carry";
import { Phone } from "@/components/page/phone";
import { Stage, type StageHandle } from "@/components/page/stage";
import { StickerBar } from "@/components/page/sticker-bar";
import { useStickers } from "@/components/page/stickers";
import { useAddresses } from "@/components/page/urls";
import { Flyout } from "@/components/site/flyout";
import { plural, t } from "@/i18n";
import { type How, toast, useCommands, useIntake } from "@/kit";
import type { Issue } from "@/lib/bio/checks";
import { addAsset, addLinks, blockRoom, dressAs, insertBlocks, makeSticker, pictureBlocks, pictureSticker } from "@/lib/bio/edit";
import { ImageError } from "@/lib/bio/images";
import { DocError } from "@/lib/bio/normalize";
import { saveDoc } from "@/lib/bio/storage";
import type { Asset, Block } from "@/lib/bio/types";
import { useMedia } from "@/lib/hooks";
import { useLocale } from "@/use-locale";
import { BlocksPanel, sayFull, useBlocks } from "./blocks";
import type { Cropping } from "./crop";
import type { ExportTab } from "./export";
import { readPictures } from "./fields";
import { readBackup, readList } from "./files";
import { useLooks } from "./looks";
import { PagePanel } from "./page-settings";
import type { PictureUse } from "./picture-choice";
import { StickersPanel } from "./stickers";
import { type Keeping, useDesk } from "./store";
import { StylePanel } from "./style";
import { type Tab, tabId, Tabs } from "./tabs";

type Left = "blocks" | "page";
type Right = "style" | "stickers";
type Size = "phone" | "tablet" | "desktop";
type Open = { window: "pages" } | { window: "export"; tab: ExportTab } | { window: "links"; text: string } | { window: "pictures"; files: File[] } | { window: "crop"; source: Cropping };

/** The windows come when somebody opens one, or a moment after the page is there. */
const WINDOWS = {
  pages: () => import("./pages"),
  export: () => import("./export"),
  links: () => import("./links"),
  pictures: () => import("./picture-choice"),
  crop: () => import("./crop"),
} satisfies Record<Open["window"], () => Promise<unknown>>;
const PagesWindow = dynamic(() => import("./pages").then((part) => part.PagesWindow));
const ExportWindow = dynamic(() => import("./export").then((part) => part.ExportWindow));
const LinksWindow = dynamic(() => import("./links").then((part) => part.LinksWindow));
const PictureChoice = dynamic(() => import("./picture-choice").then((part) => part.PictureChoice));
const Crop = dynamic(() => import("./crop").then((part) => part.Crop));

const SIZES: readonly { size: Size; name: string; Icon: typeof Tablet }[] = [
  { size: "phone", name: "Phone", Icon: Smartphone },
  { size: "tablet", name: "Tablet", Icon: Tablet },
  { size: "desktop", name: "Desktop", Icon: Monitor },
];
const LISTS = /\.(csv|tsv|txt|md|html?)$/i;
const ACCEPTED = ".png,.jpg,.jpeg,.webp,.gif,.svg,.avif,.json,.csv,.tsv,.txt,.md,.html,.htm,image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif";

function Kept({ keeping }: { keeping: Keeping }) {
  const [text, Icon] = {
    opening: ["Opening your page…", Loader],
    untouched: ["An example, yours from the first change on", null],
    saving: ["Saving…", Loader],
    saved: ["Saved in this browser", Check],
    refused: ["Not saved. Download a backup.", CloudAlert],
  }[keeping] as [string, typeof Check | null];
  return (
    <p className="bar-kept" data-state={keeping} role="status">
      {Icon ? <Icon size={18} aria-hidden="true" /> : null}
      <span>{text}</span>
    </p>
  );
}

export function Workspace() {
  useLocale();
  const desk = useDesk();
  const { doc, keeping, set, amend, undo, redo, canUndo, canRedo } = desk;
  const [left, setLeft] = useState<Left>("blocks");
  const [right, setRight] = useState<Right>("style");
  /** Where there is room for one panel only: which one it is. On a phone there may be none. */
  const [open, setOpen] = useState<"left" | "right" | null>(null);
  const [tall, setTall] = useState(false);
  const [size, setSize] = useState<Size>("phone");
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [front, setFront] = useState<Open | null>(null);
  const stage = useRef<StageHandle>(null);
  /** The block somebody worked on last. New ones go below it. */
  const near = useRef<string | null>(null);
  const addresses = useAddresses();
  const wide = useMedia("(min-width: 1100px)");
  const phone = useMedia("(max-width: 719px)");
  const stickers = useStickers({ doc, set, amend, stage });
  const looks = useLooks(desk);
  const close = () => setFront(null);
  /** As a transition the page stays as it is until the window can be drawn, and the window does not wait behind an empty place. */
  const raise = (next: Open) => startTransition(() => setFront(next));
  const bring = async (next: Open) => {
    try {
      await WINDOWS[next.window]();
      raise(next);
    } catch {
      toast.error(t("This window could not be loaded."), { description: t("Check the connection and try again.") });
    }
  };
  /** A sticker that is touched on the page brings up what can be done with it, where there is room next to the blocks. */
  const pick = (id: string | null) => {
    stickers.pick(id);
    if (id && wide) setRight("stickers");
  };

  const reveal = (id: string) => requestAnimationFrame(() => requestAnimationFrame(() => stage.current?.reveal(id)));
  const select = (id: string | null) => {
    setSelected(id);
    setAdding(false);
    if (!id) return;
    near.current = id === "profile" ? null : id;
    stickers.pick(null);
    setLeft("blocks");
    setOpen("left");
    reveal(id);
  };
  const tools = useBlocks(desk, select);
  /** A press on the page itself. On a phone one beside every block puts the sheet away. */
  const press = (id: string | null) => {
    select(id);
    if (!id && phone) setOpen(null);
  };

  // A page that was opened starts at its beginning. Nothing of the one before is still picked.
  const { id } = doc;
  const [shown, setShown] = useState(id);
  if (shown !== id) {
    setShown(id);
    setSelected(null);
    setAdding(false);
    stickers.pick(null);
  }
  // Something that was undone, or removed in another window, cannot stay open.
  if (selected && selected !== "profile" && !doc.blocks.some((block) => block.id === selected)) setSelected(null);

  const put = (block: Block, at: Point | null) => {
    if (!blockRoom(doc)) {
      sayFull();
      return;
    }
    const gap = at ? stage.current?.gap(at.x, at.y) : null;
    const below = near.current ? doc.blocks.findIndex((one) => one.id === near.current) : -1;
    const before = gap ? gap.before : below >= 0 ? (doc.blocks[below + 1]?.id ?? null) : null;
    set((now) => insertBlocks(now, [block], before));
    select(block.id);
  };
  const drop = (cargo: Cargo, at: Point | null, byKey: boolean) => {
    if (cargo.load === "sticker") stickers.stick((spot, count) => makeSticker(cargo.art, spot, count), at, byKey);
    else if (cargo.load === "theme") set((now) => dressAs(now, cargo.id));
    else put(cargo.make(), at);
  };
  const { held, handle, ghost } = useCarry<Cargo>({ stage, load: (cargo) => cargo.load, draw: drawCargo, onDrop: drop });
  const hand = { held, handle };

  const portrait = async (source: File | Asset) => {
    try {
      const { cropping } = await WINDOWS.crop();
      raise({ window: "crop", source: await cropping(source) });
    } catch (error) {
      toast.error(t(error instanceof ImageError ? error.message : "The picture could not be opened."));
    }
  };
  const face = (asset: Asset) => set((now) => ({ ...addAsset(now, asset), profile: { ...now.profile, avatarId: asset.id } }));
  const back = { label: t("Undo"), onClick: undo };

  const place = async (files: File[], use: PictureUse) => {
    close();
    if (use === "profile") {
      await portrait(files[0]);
      return;
    }
    const pictures = await readPictures(files, use === "sticker" ? "sticker" : use === "background" ? "background" : "content");
    if (!pictures.length) return;
    if (use === "sticker") for (const one of pictures) stickers.stick((spot) => pictureSticker(one, spot), null, false, (now) => addAsset(now, one));
    else if (use === "background") set((now) => ({ ...addAsset(now, pictures[0]), theme: { ...now.theme, background: { ...now.theme.background, type: "image", imageId: pictures[0].id } } }));
    else {
      const blocks = pictureBlocks(pictures);
      if (blockRoom(doc) < blocks.length) {
        sayFull();
        return;
      }
      set((now) => insertBlocks(pictures.reduce(addAsset, now), blocks));
      select(blocks[0].id);
    }
  };

  const take = async (files: File[], how: How) => {
    const [file] = files;
    const pictures = files.filter((one) => one.type.startsWith("image/"));
    const others = files.length - (pictures.length || 1);
    if (others) toast.warning(plural(others, "{count} file was left out.", "{count} files were left out."), { description: t("Several pictures can come at once. A list of links and a backup are opened one at a time.") });
    if (front?.window === "links" && LISTS.test(file.name)) {
      try {
        const more = await readList(file);
        setFront((now) => (now?.window === "links" ? { ...now, text: now.text.trim() ? `${now.text.trimEnd()}\n${more}` : more } : now));
      } catch (error) {
        toast.error(t(error instanceof Error ? error.message : "This file could not be read."));
      }
      return;
    }
    if (how === "sent" && pictures.length === 1) {
      // Sent by another app, which said what it is for.
      const [asset] = await readPictures(pictures, "avatar");
      if (!asset) return;
      face(asset);
      toast.success(t("The picture is on your page."), { action: back });
      return;
    }
    if (pictures.length) {
      await bring({ window: "pictures", files: pictures });
      return;
    }
    try {
      if (LISTS.test(file.name)) {
        await bring({ window: "links", text: await readList(file) });
        return;
      }
      const page = await readBackup(file);
      await saveDoc(page);
      if (!(await desk.open(page, false))) return;
      close();
      toast.success(t('Imported "{name}".', { name: page.name }));
    } catch (error) {
      toast.error(t(error instanceof DocError || (error instanceof Error && error.message.startsWith("This file")) ? error.message : "This file could not be imported."));
    }
  };
  const ready = keeping !== "opening";
  /** Files that were here before the page was. */
  const early = useRef<{ files: File[]; how: How } | null>(null);
  const intake = useIntake({
    accept: ACCEPTED,
    multiple: true,
    dropText: t("Drop a picture, a list of links or a backup"),
    onFiles: (files, how) => {
      if (ready) void take(files, how);
      else early.current = { files, how };
    },
  });
  const taking = useRef(take);
  useEffect(() => {
    taking.current = take;
  });
  useEffect(() => {
    if (!ready || !early.current) return;
    const { files, how } = early.current;
    early.current = null;
    queueMicrotask(() => void taking.current(files, how));
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      for (const load of Object.values(WINDOWS)) load().catch(() => undefined);
    }, 1500);
    return () => clearTimeout(timer);
  }, [ready]);

  const show = ({ where, blockId }: Pick<Issue, "where" | "blockId">) => {
    close();
    if (blockId) select(blockId);
    else if (where === "blocks") {
      setSelected(null);
      setLeft("blocks");
      setOpen("left");
    } else if (where === "style") {
      setRight("style");
      setOpen("right");
    } else {
      setLeft("page");
      setOpen("left");
    }
  };

  const turnTo = (side: "left" | "right") => (tab: Left | Right) => {
    const on = side === "left" ? left : right;
    // On a phone a second press puts the sheet away, and the page is there in full.
    if (phone && open === side && on === tab) {
      setOpen(null);
      return;
    }
    if (side === "left") setLeft(tab as Left);
    else setRight(tab as Right);
    setOpen(side);
    // The bar of the picked sticker would stand in front of a page that somebody now dresses in another way.
    if (!wide && tab !== "stickers") stickers.pick(null);
  };
  const block = selected ? doc.blocks.find((one) => one.id === selected) : undefined;
  const add = () => {
    select(null);
    setAdding(true);
    setLeft("blocks");
    setOpen("left");
  };

  useCommands([
    { id: "undo", title: t("Undo"), group: t("Page"), keys: "mod+z", run: undo, when: canUndo },
    { id: "redo", title: t("Redo"), group: t("Page"), keys: ["mod+shift+z", "mod+y"], run: redo, when: canRedo },
    { id: "export", title: t("Export"), group: t("Page"), keys: "mod+s", also: "download save html zip", run: () => void bring({ window: "export", tab: "page" }), when: ready },
    { id: "pages", title: t("Your pages"), group: t("Page"), keys: "mod+o", also: "open new backup json", run: () => void bring({ window: "pages" }), when: ready },
    { id: "qr", title: t("QR code"), group: t("Page"), run: () => void bring({ window: "export", tab: "qr" }), when: ready },
    { id: "card", title: t("Share card"), group: t("Page"), run: () => void bring({ window: "export", tab: "card" }), when: ready },
    { id: "remix", title: t("Remix"), group: t("Look"), keys: "m", also: "surprise look theme", run: looks.remix, when: ready },
    { id: "replay", title: t("Replay in preview"), group: t("Look"), run: () => stage.current?.replay() },
    { id: "list", title: t("Links from a list"), group: t("Blocks"), keys: "l", also: "csv import paste", run: () => void bring({ window: "links", text: "" }), when: ready },
    { id: "add", title: t("Add a block"), group: t("Blocks"), keys: "a", run: add, when: ready },
    { id: "copy", title: t("Duplicate"), group: t("Blocks"), keys: "mod+d", run: () => block && tools.copy(block.id), when: Boolean(block) },
    { id: "up", title: t("Move up"), group: t("Blocks"), keys: "alt+up", run: () => block && tools.move(block.id, -1), when: Boolean(block) },
    { id: "down", title: t("Move down"), group: t("Blocks"), keys: "alt+down", run: () => block && tools.move(block.id, 1), when: Boolean(block) },
    { id: "remove", title: t("Delete"), group: t("Blocks"), keys: ["delete", "backspace"], run: () => block && tools.remove(block.id), when: Boolean(block) },
    { id: "all", title: t("All blocks"), group: t("Blocks"), keys: "escape", run: () => (document.querySelector("[popover=auto]:popover-open") ? undefined : select(null)), when: Boolean(selected || adding) },
  ]);

  const LEFT: readonly Tab<Left>[] = [
    { value: "blocks", name: t("Blocks"), icon: <LayoutList size={22} aria-hidden="true" /> },
    { value: "page", name: t("Page"), icon: <Settings2 size={22} aria-hidden="true" /> },
  ];
  const RIGHT: readonly Tab<Right>[] = [
    { value: "style", name: t("Style"), icon: <Paintbrush size={22} aria-hidden="true" /> },
    { value: "stickers", name: t("Stickers"), icon: <StickerIcon size={22} aria-hidden="true" /> },
  ];
  /** Without room for both, the side that is not open has no open tab. */
  const lit = (side: "left" | "right") => wide || (open ?? (phone ? null : "left")) === side;
  /** The panel shows all there is to set for the picked sticker. A bar on the page would only say it twice. */
  const dressing = right === "stickers" && lit("right");

  const sizes: ReactNode = SIZES.map(({ size: value, name, Icon }) => (
    <button key={value} type="button" className="icon-button" aria-pressed={size === value} aria-label={t(name)} title={t(name)} onClick={() => setSize(value)}>
      <Icon size={21} aria-hidden="true" />
    </button>
  ));
  const replay = (
    <button type="button" className="icon-button" onClick={() => stage.current?.replay()} aria-label={t("Replay in preview")} title={t("Replay in preview")}>
      <Play size={20} aria-hidden="true" />
    </button>
  );

  return (
    <div className="desk" data-open={open ?? undefined} data-size={size} data-tall={tall || undefined} data-ready={ready || undefined}>
      <h1 className="unseen">Page builder</h1>
      <div className="bar">
        <button type="button" className="btn btn-small bar-pages" onClick={() => void bring({ window: "pages" })} disabled={!ready} aria-label={t("Your pages")}>
          <Files size={20} aria-hidden="true" />
          <span>Pages</span>
        </button>
        <input
          className="input bar-name"
          aria-label={t("Page name")}
          title={t("Page name")}
          value={doc.name}
          maxLength={80}
          dir="auto"
          translate="no"
          onChange={(event) => set((now) => ({ ...now, name: event.target.value }), "page name")}
          onBlur={() => {
            if (!doc.name.trim()) set((now) => ({ ...now, name: t("Untitled page") }), "page name");
          }}
        />
        <Kept keeping={keeping} />
        <div className="bar-steps">
          <button type="button" className="icon-button" onClick={undo} disabled={!canUndo} aria-label={t("Undo")} title={canUndo ? t("Undo") : t("Nothing to undo yet")}>
            <Undo2 size={22} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" onClick={redo} disabled={!canRedo} aria-label={t("Redo")} title={canRedo ? t("Redo") : t("Nothing to redo")}>
            <Redo2 size={22} aria-hidden="true" />
          </button>
        </div>
        <div className="bar-sizes" role="group" aria-label={t("Preview size")}>
          {sizes}
          {replay}
        </div>
        <Flyout className="icon-button bar-view" label={t("Preview size")} title={t("Preview size")} button={<Eye size={22} aria-hidden="true" />} sheetClass="view-sheet">
          {sizes}
          {replay}
        </Flyout>
        <button type="button" className="btn btn-main bar-export" onClick={() => void bring({ window: "export", tab: "page" })} disabled={!ready}>
          Export
        </button>
      </div>

      <div className="middle">
        <div className="middle-in">
          <Phone className={size === "desktop" ? "is-screen" : ""}>
            <Stage ref={stage} doc={doc} addresses={addresses} title={t("Your page")} selected={selected} onSelect={press} picked={stickers.picked} onPick={pick} onSticker={stickers.change} onRemove={stickers.peel} />
          </Phone>
          {ready ? null : <p className="middle-wait">Opening your page…</p>}
        </div>
        {stickers.one && !dressing ? (
          <StickerBar one={stickers.one} className="middle-bar" onChange={(change) => stickers.one && stickers.change(stickers.one.id, change)} onRemove={() => stickers.one && stickers.peel(stickers.one.id)} onDone={() => stickers.pick(null)} />
        ) : null}
      </div>

      <button type="button" className="sheet-grip" onClick={() => setTall((now) => !now)} aria-expanded={tall} aria-label={tall ? t("Make the sheet smaller") : t("Make the sheet larger")} />
      <Tabs label={t("What is on the page")} className="tabs-left" panel="panel-left" tabs={LEFT} value={lit("left") ? left : null} last={left} onChange={turnTo("left")} />
      <div className="panel panel-left" id="panel-left" role="tabpanel" aria-labelledby={tabId("panel-left", left)}>
        {left === "blocks" ? (
          <BlocksPanel desk={desk} tools={tools} selected={selected} onSelect={select} adding={adding} onAdding={setAdding} hand={hand} onList={() => void bring({ window: "links", text: "" })} onPicture={(source) => void portrait(source)} />
        ) : (
          <PagePanel desk={desk} onShow={select} />
        )}
      </div>
      <Tabs label={t("How it looks")} className="tabs-right" panel="panel-right" tabs={RIGHT} value={lit("right") ? right : null} last={right} onChange={turnTo("right")} />
      <div className="panel panel-right" id="panel-right" role="tabpanel" aria-labelledby={tabId("panel-right", right)}>
        {right === "style" ? <StylePanel desk={desk} looks={looks} hand={hand} /> : <StickersPanel desk={desk} stickers={stickers} hand={hand} />}
      </div>

      <p className="unseen" role="status">
        {stickers.said}
      </p>
      {front?.window === "pages" ? <PagesWindow desk={desk} onClose={close} /> : null}
      {front?.window === "export" ? <ExportWindow desk={desk} start={front.tab} onShow={show} onClose={close} /> : null}
      {front?.window === "links" ? (
        <LinksWindow
          doc={doc}
          text={front.text}
          onText={(text) => setFront({ window: "links", text })}
          onClose={close}
          onAdd={(entries, options) => {
            close();
            const count = entries.filter((one) => !("heading" in one)).length;
            const next = addLinks(doc, entries, options);
            const [first] = next.blocks.slice(doc.blocks.length);
            set(next);
            setSelected(null);
            setLeft("blocks");
            if (first) reveal(first.id);
            toast.success(plural(count, "{count} link is on the page.", "{count} links are on the page."), { action: back });
          }}
        />
      ) : null}
      {front?.window === "pictures" ? <PictureChoice files={front.files} onClose={close} onUse={(use) => void place(front.files, use)} /> : null}
      {front?.window === "crop" ? (
        <Crop
          source={front.source}
          shape={doc.profile.avatarShape}
          onClose={close}
          onApply={(asset) => {
            face(asset);
            close();
          }}
        />
      ) : null}
      {intake.field}
      {ghost}
    </div>
  );
}
