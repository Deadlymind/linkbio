"use client";
import { Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { type Point, useCarry } from "@/components/page/carry";
import { Phone } from "@/components/page/phone";
import { type Phase, Stage, type StageHandle, type StickerChange, stickerName } from "@/components/page/stage";
import { StickerBar } from "@/components/page/sticker-bar";
import { useAddresses } from "@/components/page/urls";
import { toast, useCommands, useDraft, useHistory } from "@/kit";
import { uid } from "@/lib/bio/defaults";
import { addLinks, addSticker, changeSticker, dress, dressAs, hasRoom, insertBlocks, makeSticker, removeSticker } from "@/lib/bio/edit";
import { getExample } from "@/lib/bio/examples";
import { normalizeDoc } from "@/lib/bio/normalize";
import { surprise } from "@/lib/bio/remix";
import { refreshStarter } from "@/lib/bio/starter";
import { saveDoc, setCurrentId } from "@/lib/bio/storage";
import { getPreset, sameLook } from "@/lib/bio/themes";
import type { PageDoc } from "@/lib/bio/types";
import { HOME_DRAFT } from "@/lib/kept";
import { useLocale } from "@/use-locale";
import { Care } from "./care";
import { Fan } from "./fan";
import { Paste } from "./paste";
import { type Cargo, drawCargo, Table } from "./table";
import { Title } from "./title";

const SAMPLE = "illustrator";
const sample = (): PageDoc => (getExample(SAMPLE) as NonNullable<ReturnType<typeof getExample>>).build();

/** The home page: one real page, and everything around it changes it. */
export function Home() {
  const lang = useLocale();
  const router = useRouter();
  const { value: doc, set, amend, undo, redo, canUndo, canRedo, reset } = useHistory<PageDoc>(sample);
  const [kept, setKept] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const stage = useRef<StageHandle>(null);
  const added = useRef(0);
  const saved = useRef<{ of: PageDoc; id: string } | null>(null);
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

  const one = picked ? doc.stickers.find((sticker) => sticker.id === picked) : undefined;
  const wearing = getPreset(doc.theme.preset);
  const preset = wearing && sameLook(doc.theme, wearing.theme) ? wearing.id : "";

  const change = useCallback(
    (id: string, to: StickerChange, phase: Phase = "once") => {
      if (phase === "go") amend((now) => changeSticker(now, id, to));
      else set((now) => changeSticker(now, id, to), phase === "once" ? `sticker ${id}` : undefined);
    },
    [set, amend],
  );
  const peel = useCallback(
    (id: string) => {
      set((now) => removeSticker(now, id));
      setPicked(null);
      setSaid(t("The sticker is off."));
    },
    [set],
  );

  const putOn = (id: string) => {
    if (id === preset) return;
    set((now) => dressAs(now, id));
  };
  const remix = () => {
    const look = surprise(Math.floor(Math.random() * 2 ** 31), { theme: doc.theme, avatarShape: doc.profile.avatarShape });
    set((now) => ({ ...dress(now, look.theme), profile: { ...now.profile, avatarShape: look.avatarShape } }));
    setSaid(t("The page has a new look."));
  };

  const drop = (cargo: Cargo, at: Point | null, byKey: boolean) => {
    if (cargo.load === "theme") {
      putOn(cargo.id);
      return;
    }
    if (cargo.load === "sticker") {
      const spot = at ? stage.current?.spot(at.x, at.y) : stage.current?.middle(added.current);
      if (!spot) return;
      if (!hasRoom(doc)) {
        toast(t("The page is full: it holds 60 stickers. Peel one off first."));
        return;
      }
      const fresh = makeSticker(cargo.art, spot, added.current);
      added.current += 1;
      set((now) => addSticker(now, fresh));
      setPicked(fresh.id);
      setSaid(t("{sticker} is on the page. Arrow keys move it, plus and minus change its size, R turns it, Delete peels it off.", { sticker: stickerName(fresh) }));
      if (byKey) requestAnimationFrame(() => requestAnimationFrame(() => stage.current?.focusSticker(fresh.id)));
      return;
    }
    const gap = at ? stage.current?.gap(at.x, at.y) : stage.current?.between();
    const block = cargo.make();
    set((now) => insertBlocks(now, [block], gap?.before ?? null));
    setPicked(null);
    requestAnimationFrame(() => requestAnimationFrame(() => stage.current?.reveal(block.id)));
  };
  const { held, handle, ghost } = useCarry<Cargo>({ stage, load: (cargo) => cargo.load, draw: drawCargo, onDrop: drop });

  const keep = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (!changed || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    // Pressed again without a change in between: the page is there already.
    if (saved.current?.of !== doc) {
      const now = Date.now();
      const id = uid("p");
      try {
        await saveDoc({ ...doc, id, name: doc.profile.name.trim() || t("Untitled page"), createdAt: now, updatedAt: now });
        saved.current = { of: doc, id };
      } catch {
        toast.error(t("This browser does not let the page keep your work."), { description: t("Private windows often forbid it. You can download the page further down.") });
        return;
      }
    }
    setCurrentId(saved.current.id);
    router.push("/builder/");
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

  const bar = (className: string) => (one ? <StickerBar one={one} className={className} onChange={(to) => change(one.id, to)} onRemove={() => peel(one.id)} /> : null);

  return (
    <>
      <section className="hero" aria-label={t("Dress up the phone")}>
        <div className="hero-words">
          <Title name={doc.profile.name} onName={(name) => set((now) => ({ ...now, profile: { ...now.profile, name } }), "name")} />
          <p className="lead">Stick things on it, change its clothes, then take the page home as one HTML file. Nothing is uploaded and nobody is tracked.</p>
          <div className="hero-do">
            {go()}
            <button type="button" className="btn" onClick={undo} disabled={!canUndo} title={canUndo ? undefined : t("Nothing to undo yet")}>
              <Undo2 size={20} aria-hidden="true" />
              Undo
            </button>
          </div>
        </div>
        <div className="hero-phone">
          <Phone>
            <Stage ref={stage} doc={doc} addresses={addresses} title={t("The page on the phone")} picked={picked} onPick={setPicked} onSticker={change} onRemove={peel} />
          </Phone>
          {bar("bar-phone")}
        </div>
        <Table handle={handle} held={held} wearing={preset} onRemix={remix} onUndo={undo} canUndo={canUndo} go={go()} bar={bar("bar-tray")} />
        <p className="unseen" role="status">
          {said}
        </p>
      </section>
      <Fan
        doc={doc}
        addresses={addresses}
        onWear={(id) => {
          putOn(id);
          toast.success(t("The page wears “{outfit}” now", { outfit: t(getPreset(id)?.name ?? "") }), { action: { label: t("Undo"), onClick: undo } });
        }}
      />
      <Paste
        doc={doc}
        onAdd={(entries) => {
          set((now) => addLinks(now, entries, { row: true, icons: true }));
          toast.success(t("The links are on the page"), { action: { label: t("Undo"), onClick: undo } });
        }}
      />
      <Care doc={doc} go={go("btn-care")} />
      {ghost}
    </>
  );
}
