"use client";
import { type Announcements, closestCenter, DndContext, type DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowLeft, ArrowUp, ClipboardList, Copy, Ellipsis, Eye, EyeOff, GripVertical, Plus, Trash2 } from "lucide-react";
import { type MouseEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Cargo, Hand } from "@/components/page/cargo";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { BLOCK_INFO, BLOCK_ORDER, blockSummary } from "@/lib/bio/defaults";
import { blockRoom, changeBlock, copyBlock, moveBlock, newBlock, removeBlock } from "@/lib/bio/edit";
import { iconSvg } from "@/lib/bio/icons";
import { pageLinks } from "@/lib/bio/links";
import { MAX_BLOCKS } from "@/lib/bio/normalize";
import type { Asset, Block, PageDoc } from "@/lib/bio/types";
import { BlockFields } from "./block-fields";
import { ProfileFields } from "./profile";
import type { Desk } from "./store";

const Glyph = ({ icon, size = 20 }: { icon: string; size?: number }) => <span className="glyph" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg(icon, { size }) }} />;

export const sayFull = () => toast.error(t("This page is full."), { description: t("It holds {count} blocks. Delete one first.", { count: MAX_BLOCKS }) });

/** What can be done with a whole block, wherever it is asked for. */
export function useBlocks(desk: Desk, select: (id: string | null) => void) {
  const { doc, set, undo } = desk;
  const at = (id: string) => doc.blocks.findIndex((block) => block.id === id);
  return {
    hide: (id: string) => set((now) => changeBlock(now, id, (block) => ({ ...block, visible: !block.visible }))),
    move: (id: string, by: number) => {
      const from = at(id);
      const to = from + by;
      if (from >= 0 && to >= 0 && to < doc.blocks.length) set((now) => moveBlock(now, id, to));
    },
    copy: (id: string) => {
      if (!blockRoom(doc)) {
        sayFull();
        return;
      }
      const made = copyBlock(doc, id);
      if (!made) return;
      set(made.doc);
      select(made.copy.id);
    },
    remove: (id: string) => {
      const block = doc.blocks[at(id)];
      if (!block) return;
      set((now) => removeBlock(now, id));
      select(null);
      toast(t('Deleted "{name}".', { name: blockSummary(block) }), { id: "deleted", action: { label: t("Undo"), onClick: undo } });
    },
  };
}
type Tools = ReturnType<typeof useBlocks>;

/** Blocks with an address that does not work, and what is wrong with it. */
function useProblems(doc: PageDoc): Map<string, string> {
  return useMemo(() => {
    const found = new Map<string, string>();
    for (const link of pageLinks(doc)) if (link.problem && !found.has(link.blockId)) found.set(link.blockId, link.problem);
    return found;
  }, [doc]);
}

type RowProps = { block: Block; problem?: string; menu: string; onOpen: () => void; onHide: () => void; onMore: (event: MouseEvent<HTMLButtonElement>) => void };

function Row({ block, problem, menu, onOpen, onHide, onMore }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const info = BLOCK_INFO[block.type];
  const name = blockSummary(block);
  const timed = block.type === "link" && Boolean(block.schedule.from || block.schedule.until);
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={`row ${isDragging ? "is-held" : ""} ${block.visible ? "" : "is-hidden"}`}>
      <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} className="row-grip" aria-label={t("Reorder {type}: {name}. Press space to pick up, arrow keys to move.", { type: t(info.label), name })}>
        <GripVertical size={20} aria-hidden="true" />
      </button>
      <button type="button" className="row-main" onClick={onOpen} data-block={block.id}>
        <Glyph icon={info.icon} />
        <span>
          <strong dir="auto" translate="no" data-user-content="">
            {name}
          </strong>
          <small>
            <span>{info.label}</span>
            {block.visible ? null : <span className="row-mark">Hidden</span>}
            {timed ? <span className="row-mark">Scheduled</span> : null}
            {problem && block.visible ? <span className="row-mark is-bad">Needs a fix</span> : null}
          </small>
        </span>
      </button>
      <button type="button" className="icon-button" onClick={onHide} aria-label={block.visible ? t("Hide {name}", { name }) : t("Show {name}", { name })} title={block.visible ? t("Hide") : t("Show")}>
        {block.visible ? <Eye size={20} aria-hidden="true" /> : <EyeOff size={20} aria-hidden="true" />}
      </button>
      <button type="button" className="icon-button" popoverTarget={menu} onClick={onMore} aria-label={t("More actions for {name}", { name })} title={t("More")}>
        <Ellipsis size={20} aria-hidden="true" />
      </button>
    </li>
  );
}

function List({ desk, tools, onOpen }: { desk: Desk; tools: Tools; onOpen: (id: string) => void }) {
  const { doc, set } = desk;
  const problems = useProblems(doc);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [about, setAbout] = useState("");
  const index = doc.blocks.findIndex((block) => block.id === about);
  const total = doc.blocks.length;

  const nameOf = (id: string | number) => {
    const block = doc.blocks.find((one) => one.id === id);
    return block ? t("{name}: {what}", { name: t(BLOCK_INFO[block.type].label), what: blockSummary(block) }) : t("block");
  };
  const position = (id: string | number) => doc.blocks.findIndex((block) => block.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("Picked up {name}, position {position} of {total}.", { name: nameOf(active.id), position: position(active.id), total }),
    onDragOver: ({ active, over }) => (over ? t("{name} is over position {position} of {total}.", { name: nameOf(active.id), position: position(over.id), total }) : undefined),
    onDragEnd: ({ active, over }) => (over ? t("Dropped {name} at position {position} of {total}.", { name: nameOf(active.id), position: position(over.id), total }) : t("Dropped {name}.", { name: nameOf(active.id) })),
    onDragCancel: ({ active }) => t("Reordering cancelled. {name} is back at position {position}.", { name: nameOf(active.id), position: position(active.id) }),
  };
  const drop = ({ active, over }: DragEndEvent) => {
    if (!over || over.id === active.id) return;
    set((now) => moveBlock(now, String(active.id), now.blocks.findIndex((block) => block.id === over.id)));
  };

  /** One menu for all rows. It opens next to the button that was pressed. */
  const more = (event: MouseEvent<HTMLButtonElement>, id: string) => {
    const sheet = menu.current;
    if (!sheet) return;
    const box = event.currentTarget.getBoundingClientRect();
    const height = 200;
    sheet.style.top = `${box.bottom + height > window.innerHeight ? Math.max(8, box.top - height) : box.bottom + 4}px`;
    sheet.style.left = `${Math.max(8, Math.min(window.innerWidth - 216, box.right - 208))}px`;
    // Open already, for another row: it moves over instead of closing.
    if (about !== id && sheet.matches(":popover-open")) event.preventDefault();
    setAbout(id);
  };
  const act = (run: (id: string) => void) => () => {
    menu.current?.hidePopover();
    run(about);
  };

  return (
    <>
      <DndContext
        id="blocks"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={drop}
        accessibility={{ announcements, screenReaderInstructions: { draggable: t("To reorder a block, press space or enter on its handle, move it with the up and down arrow keys, then press space or enter again to drop it. Press escape to cancel.") } }}
      >
        <SortableContext items={doc.blocks.map((block) => block.id)} strategy={verticalListSortingStrategy}>
          <ul className="rows">
            {doc.blocks.map((block) => (
              <Row key={block.id} block={block} problem={problems.get(block.id)} menu={menuId} onOpen={() => onOpen(block.id)} onHide={() => tools.hide(block.id)} onMore={(event) => more(event, block.id)} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <div ref={menu} id={menuId} popover="auto" className="flyout row-menu" role="group" aria-label={index < 0 ? undefined : t("More actions for {name}", { name: blockSummary(doc.blocks[index]) })}>
        <button type="button" className="choice" disabled={index <= 0} onClick={act((id) => tools.move(id, -1))}>
          <ArrowUp size={20} aria-hidden="true" />
          Move up
        </button>
        <button type="button" className="choice" disabled={index === total - 1} onClick={act((id) => tools.move(id, 1))}>
          <ArrowDown size={20} aria-hidden="true" />
          Move down
        </button>
        <button type="button" className="choice" onClick={act(tools.copy)}>
          <Copy size={20} aria-hidden="true" />
          Duplicate
        </button>
        <button type="button" className="choice" onClick={act(tools.remove)}>
          <Trash2 size={20} aria-hidden="true" />
          Delete
        </button>
      </div>
    </>
  );
}

type PanelProps = {
  desk: Desk;
  tools: Tools;
  /** "profile", the id of a block, or nothing: then the list of all blocks. */
  selected: string | null;
  onSelect: (id: string | null) => void;
  adding: boolean;
  onAdding: (adding: boolean) => void;
  hand: Hand;
  onList: () => void;
  onPicture: (source: File | Asset) => void;
};

/** Everything on the page from top to bottom. A row opens its fields in the same place. */
export function BlocksPanel({ desk, tools, selected, onSelect, adding, onAdding, hand, onList, onPicture }: PanelProps) {
  const { doc } = desk;
  const block = selected ? doc.blocks.find((one) => one.id === selected) : undefined;
  const view = selected === "profile" ? "profile" : block ? block.id : adding ? "add" : "list";
  const before = useRef(view);
  const box = useRef<HTMLDivElement>(null);
  const since = useRef(0);

  // The button that was pressed is gone with its view. The focus goes on in the new one, and back on the list to the row that was open.
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (view === last) return;
    since.current = performance.now();
    if (document.activeElement && document.activeElement !== document.body) return;
    const back = box.current?.querySelector<HTMLElement>(".back");
    const row = box.current?.querySelector<HTMLElement>(`[data-block="${window.CSS.escape(last)}"]`);
    (back ?? row ?? box.current?.querySelector<HTMLElement>(".blocks-add button"))?.focus();
  }, [view]);

  /** The second half of a double click would press whatever has just come up in that place. */
  const guard = (event: MouseEvent) => {
    if (event.detail > 1 && performance.now() - since.current < 500) event.stopPropagation();
  };

  return (
    <div className="panel-in" ref={box} onClickCapture={guard}>
      {view === "add" ? (
        <Adding hand={hand} onBack={() => onAdding(false)} />
      ) : view === "profile" ? (
        <>
          <Back onBack={() => onSelect(null)} />
          <h2 className="panel-title">Profile</h2>
          <ProfileFields desk={desk} onPicture={onPicture} />
        </>
      ) : block ? (
        <Editor key={block.id} desk={desk} tools={tools} block={block} onBack={() => onSelect(null)} />
      ) : (
        <All desk={desk} tools={tools} onSelect={onSelect} onAdd={() => onAdding(true)} onList={onList} />
      )}
    </div>
  );
}

function All({ desk, tools, onSelect, onAdd, onList }: Pick<PanelProps, "desk" | "tools" | "onSelect" | "onList"> & { onAdd: () => void }) {
  const { doc } = desk;
  const { profile } = doc;
  const picture = profile.avatarId ? doc.assets[profile.avatarId] : null;
  return (
    <>
      <div className="blocks-add">
        <button type="button" className="btn btn-ink" onClick={onAdd}>
          <Plus size={20} aria-hidden="true" />
          Add a block
        </button>
        <button type="button" className="btn btn-line" onClick={onList}>
          <ClipboardList size={20} aria-hidden="true" />
          Links from a list
        </button>
      </div>
      <button type="button" className="row row-main row-profile" onClick={() => onSelect("profile")} data-block="profile">
        <span className="row-face">
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- a picture from this device
            <img src={picture.dataUrl} alt="" />
          ) : (
            <Glyph icon="user" />
          )}
        </span>
        <span>
          <strong dir="auto" translate="no" data-user-content="">
            {profile.name || t("No name yet")}
          </strong>
          <small>Picture, name and a few words</small>
        </span>
      </button>
      {doc.blocks.length ? <List desk={desk} tools={tools} onOpen={onSelect} /> : <p className="rows-none">No blocks yet. Add a link button to get started.</p>}
      <p className="note">Drag a handle to reorder, or focus it and use space and the arrow keys. Press a block on the page to edit it.</p>
    </>
  );
}

function Adding({ hand, onBack }: { hand: Hand; onBack: () => void }) {
  return (
    <>
      <Back onBack={onBack} />
      <h2 className="panel-title">Add a block</h2>
      <p className="note">Press one, or drag it to its place on the page.</p>
      <ul className="pieces-all">
        {BLOCK_ORDER.map((type) => {
          const cargo: Cargo = { load: "block", type, make: () => newBlock(type) };
          return (
            <li key={type}>
              <button type="button" className={`piece ${hand.held?.load === "block" && hand.held.type === type ? "is-away" : ""}`} {...hand.handle(cargo)}>
                <Glyph icon={BLOCK_INFO[type].icon} size={22} />
                <span>
                  <b>{BLOCK_INFO[type].label}</b>
                  <small>{BLOCK_INFO[type].hint}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Back({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="text-button back" onClick={onBack}>
      <ArrowLeft className="flips" size={20} aria-hidden="true" />
      <span>All blocks</span>
    </button>
  );
}

function Editor({ desk, tools, block, onBack }: { desk: Desk; tools: Tools; block: Block; onBack: () => void }) {
  const { doc } = desk;
  const index = doc.blocks.findIndex((one) => one.id === block.id);
  const name = blockSummary(block);
  const actions = [
    { name: block.visible ? t("Hide {name}", { name }) : t("Show {name}", { name }), title: block.visible ? t("Hide") : t("Show"), Icon: block.visible ? Eye : EyeOff, run: () => tools.hide(block.id), off: false },
    { name: t("Move {name} up", { name }), title: t("Move up"), Icon: ArrowUp, run: () => tools.move(block.id, -1), off: index === 0 },
    { name: t("Move {name} down", { name }), title: t("Move down"), Icon: ArrowDown, run: () => tools.move(block.id, 1), off: index === doc.blocks.length - 1 },
    { name: t("Duplicate {name}", { name }), title: t("Duplicate"), Icon: Copy, run: () => tools.copy(block.id), off: false },
    { name: t("Delete {name}", { name }), title: t("Delete"), Icon: Trash2, run: () => tools.remove(block.id), off: false },
  ];
  return (
    <>
      <div className="editor-head">
        <Back onBack={onBack} />
        <div className="editor-tools">
          {actions.map(({ name: label, title, Icon, run, off }) => (
            <button key={title} type="button" className="icon-button" aria-label={label} title={title} onClick={run} disabled={off}>
              <Icon size={20} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <h2 className="panel-title">{BLOCK_INFO[block.type].label}</h2>
      {block.visible ? null : <p className="note">This block is hidden. It is not on the page and not in the file.</p>}
      <BlockFields block={block} desk={desk} />
    </>
  );
}
