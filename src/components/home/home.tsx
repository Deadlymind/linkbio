"use client";
import { RotateCcw, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { type Point, useCarry } from "@/components/page/carry";
import { Phone } from "@/components/page/phone";
import { type Cargo, drawCargo } from "@/components/page/cargo";
import { Stage, type StageHandle } from "@/components/page/stage";
import { StickerBar } from "@/components/page/sticker-bar";
import { useStickers } from "@/components/page/stickers";
import { useAddresses } from "@/components/page/urls";
import { readKey, toast, useCommands, useDraft, useHistory, writeKey } from "@/kit";
import { uid } from "@/lib/bio/defaults";
import { addLinks, dressAs, insertBlocks, lookOf, makeSticker, wearLook } from "@/lib/bio/edit";
import { getExample } from "@/lib/bio/examples";
import { normalizeDoc } from "@/lib/bio/normalize";
import { surprise } from "@/lib/bio/remix";
import { refreshStarter } from "@/lib/bio/starter";
import { listDocs, saveDoc, setCurrentId } from "@/lib/bio/storage";
import { getPreset, sameLook } from "@/lib/bio/themes";
import type { PageDoc } from "@/lib/bio/types";
import { HOME_DRAFT, HOME_PAGE } from "@/lib/kept";
import { useLocale } from "@/use-locale";
import { Care } from "./care";
import { Fan } from "./fan";
import { Paste } from "./paste";
import { Table } from "./table";
import { Title } from "./title";

const SAMPLE = "illustrator";
const sample = (): PageDoc => (getExample(SAMPLE) as NonNullable<ReturnType<typeof getExample>>).build();

/** A short sign for what is on a page. Two pages that differ in anything have different ones. */
function signOf(doc: PageDoc): string {
  // The parts in one order, however the page was made.
  const { profile, blocks, stickers, theme, settings } = normalizeDoc(doc);
  const text = JSON.stringify([profile, blocks, stickers, theme, settings]);
  let sum = 2166136261;
  for (let at = 0; at < text.length; at++) sum = Math.imul(sum ^ text.charCodeAt(at), 16777619);
  return `${text.length}-${sum >>> 0}`;
}

/** Stores the page of the home page and says under which name. Taken along again without a change, it is the page from last time. */
async function takeAlong(doc: PageDoc): Promise<string> {
  const sign = signOf(doc);
  const last = await readKey<{ id: string; sign: string }>(HOME_PAGE).catch(() => undefined);
  if (last?.sign === sign && (await listDocs()).some((one) => one.id === last.id)) return last.id;
  const now = Date.now();
  const id = uid("p");
  await saveDoc({ ...doc, id, name: doc.profile.name.trim() || t("Untitled page"), createdAt: now, updatedAt: now });
  await writeKey(HOME_PAGE, { id, sign }).catch(() => undefined);
  return id;
}

/** The home page: one real page, and everything around it changes it. */
export function Home() {
  const lang = useLocale();
  const router = useRouter();
  const { value: doc, set, amend, undo, redo, canUndo, canRedo, reset } = useHistory<PageDoc>(sample);
  const [kept, setKept] = useState(false);
  const stage = useRef<StageHandle>(null);
  const { picked, one, pick, change, peel, stick, said, say } = useStickers({ doc, set, amend, stage });
  const leaving = useRef(false);
  const addresses = useAddresses();
  const changed = canUndo || kept;

  useDraft<PageDoc>(HOME_DRAFT, changed ? doc : null, (stored) => {
    try {
      reset(normalizeDoc(stored));
      setKept(true);
    } catch {
      // Something else is stored under this name. The sample is a good start too.
    }
  });

  // The texts of the sample follow the language of the page until somebody changes them.
  useEffect(() => amend(refreshStarter), [lang, amend]);

  /** Nothing to undo, but a page from an earlier visit: then it can begin anew. That can be undone. */
  const again = kept && !canUndo;
  const back = again ? () => set(() => refreshStarter(sample())) : undo;

  const wearing = getPreset(doc.theme.preset);
  const preset = wearing && sameLook(doc.theme, wearing.theme) ? wearing.id : "";

  const putOn = (id: string) => {
    if (id === preset) return;
    set((now) => dressAs(now, id));
  };
  const remix = () => {
    const look = surprise(Math.floor(Math.random() * 2 ** 31), lookOf(doc));
    set((now) => wearLook(now, look));
    say(t("The page has a new look."));
  };

  const drop = (cargo: Cargo, at: Point | null, byKey: boolean) => {
    if (cargo.load === "theme") {
      putOn(cargo.id);
      return;
    }
    if (cargo.load === "sticker") {
      stick((spot, count) => makeSticker(cargo.art, spot, count), at, byKey);
      return;
    }
    const gap = at ? stage.current?.gap(at.x, at.y) : stage.current?.between();
    const block = cargo.make();
    set((now) => insertBlocks(now, [block], gap?.before ?? null));
    pick(null);
    requestAnimationFrame(() => requestAnimationFrame(() => stage.current?.reveal(block.id)));
  };
  const { held, handle, ghost } = useCarry<Cargo>({ stage, load: (cargo) => cargo.load, draw: drawCargo, onDrop: drop });

  const keep = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (!changed || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    // The second half of a double click changes nothing.
    if (leaving.current) return;
    leaving.current = true;
    try {
      setCurrentId(await takeAlong(doc));
      router.push("/builder/");
    } catch {
      toast.error(t("This browser does not let the page keep your work."), { description: t("Private windows often forbid it. You can download the page further down.") });
    }
    leaving.current = false;
  };
  const go = (className = "") => (
    <Link href={changed ? "/builder/" : `/builder/?example=${SAMPLE}`} className={`btn btn-main ${className}`} onClick={(event) => void keep(event)} prefetch={false}>
      Keep building this
    </Link>
  );

  useCommands([
    { id: "undo", title: t("Undo"), group: t("Page"), keys: "mod+z", run: undo, when: canUndo },
    { id: "redo", title: t("Redo"), group: t("Page"), keys: ["mod+shift+z", "mod+y"], run: redo, when: canRedo },
    { id: "remix", title: t("Remix"), group: t("Page"), also: "surprise look theme", run: remix },
  ]);

  const bar = (className: string) => (one ? <StickerBar one={one} className={className} onChange={(to) => change(one.id, to)} onRemove={() => peel(one.id)} onDone={() => pick(null)} /> : null);

  return (
    <>
      <section className="hero" aria-label={t("Dress up the phone")}>
        <div className="hero-words">
          <Title name={doc.profile.name} onName={(name) => set((now) => ({ ...now, profile: { ...now.profile, name } }), "name")} />
          <p className="lead">Stick things on it, change its clothes, then take the page home as one HTML file. Nothing is uploaded and nobody is tracked.</p>
          <div className="hero-do">
            {go()}
            <button type="button" className="btn" onClick={back} disabled={!canUndo && !again} title={canUndo || again ? undefined : t("Nothing to undo yet")}>
              {again ? <RotateCcw size={20} aria-hidden="true" /> : <Undo2 size={20} aria-hidden="true" />}
              {again ? t("Start again") : t("Undo")}
            </button>
          </div>
        </div>
        <div className="hero-phone">
          <Phone>
            <Stage ref={stage} doc={doc} addresses={addresses} title={t("The page on the phone")} picked={picked} onPick={pick} onSticker={change} onRemove={peel} />
          </Phone>
          {bar("bar-phone")}
        </div>
        <Table handle={handle} held={held} wearing={preset} onRemix={remix} onBack={back} canUndo={canUndo} again={again} go={go()} bar={bar("bar-tray")} />
        <p className="unseen" role="status">
          {said}
        </p>
      </section>
      <Fan
        doc={doc}
        addresses={addresses}
        wearing={preset}
        onWear={(id) => {
          putOn(id);
          toast.success(t("The page wears “{outfit}” now", { outfit: t(getPreset(id)?.name ?? "") }), { action: { label: t("Undo"), onClick: undo } });
        }}
      />
      <Paste
        doc={doc}
        onAdd={(entries, options) => {
          set((now) => addLinks(now, entries, options));
          toast.success(t("The links are on the page"), { action: { label: t("Undo"), onClick: undo } });
        }}
      />
      <Care doc={doc} go={go("btn-care")} />
      {ghost}
    </>
  );
}
