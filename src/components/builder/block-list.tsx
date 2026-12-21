"use client";

import { useEffect, useRef, useState } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { Announcements, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertCircle, ArrowDown, ArrowUp, ChevronDown, Clock, Copy, Eye, EyeOff, GripVertical, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { t } from "@/i18n";
import { starterBlock } from "@/lib/bio/starter";
import { BLOCK_INFO, BLOCK_ORDER, blockSummary, createBlock } from "@/lib/bio/defaults";
import type { Block, BlockType, PageDoc } from "@/lib/bio/types";
import { cn } from "@/lib/utils";
import { BlockEditor } from "./block-editors";
import { PageIcon } from "./fields";
import type { DocStore } from "./use-doc";

export function AddBlockMenu({ onAdd, children }: { onAdd: (type: BlockType) => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-2">
        <p className="px-2 pt-1 pb-2 text-xs font-medium text-muted-foreground">Add a block</p>
        <div className="grid grid-cols-2 gap-1">
          {BLOCK_ORDER.map((type) => {
            const info = BLOCK_INFO[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onAdd(type);
                }}
                className="flex items-center gap-2.5 rounded-lg p-2 text-start hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-soft text-brand">
                  <PageIcon name={info.icon} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{info.label}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{info.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Row({ block, index, count, doc, store, open, onToggle, problem }: {
  block: Block;
  index: number;
  count: number;
  doc: PageDoc;
  store: DocStore;
  open: boolean;
  onToggle: () => void;
  problem?: string;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const info = BLOCK_INFO[block.type];
  const summary = blockSummary(block);
  const scheduled = block.type === "link" && Boolean(block.schedule.from || block.schedule.until);
  const row = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    if (open) row.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);

  return (
    <li
      ref={(node) => {
        setNodeRef(node);
        row.current = node;
      }}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("rounded-xl border bg-card", isDragging && "relative z-10 shadow-lg ring-2 ring-brand/40", open && "border-brand/50", !block.visible && "opacity-70")}
    >
      <div className="flex items-center gap-1 p-1.5">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={t("Reorder {type}: {name}. Press space to pick up, arrow keys to move.", { type: t(info.label), name: summary })}
          className="grid h-8 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1 py-1 text-start focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", open ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground")}>
            <PageIcon name={info.icon} size={15} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium" dir="auto" translate="no">{summary}</span>
            <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {info.label}
              {!block.visible ? <span className="rounded bg-muted px-1">Hidden</span> : null}
              {scheduled ? (
                <span className="flex items-center gap-0.5 rounded bg-muted px-1">
                  <Clock className="size-2.5" /> Scheduled
                </span>
              ) : null}
              {problem && block.visible ? (
                <span className="flex items-center gap-0.5 text-destructive">
                  <AlertCircle className="size-3" /> Needs a fix
                </span>
              ) : null}
            </span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={block.visible ? t("Hide {name}", { name: summary }) : t("Show {name}", { name: summary })} aria-pressed={!block.visible} onClick={() => store.setBlock(block.id, { visible: !block.visible })}>
          {block.visible ? <Eye /> : <EyeOff />}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t("More actions for {name}", { name: summary })}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem disabled={index === 0} onSelect={() => store.moveBlock(block.id, index - 1)}>
              <ArrowUp /> Move up
            </DropdownMenuItem>
            <DropdownMenuItem disabled={index === count - 1} onSelect={() => store.moveBlock(block.id, index + 1)}>
              <ArrowDown /> Move down
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => store.duplicateBlock(block.id)}>
              <Copy /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => store.removeBlock(block.id)}>
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {open ? (
        <div className="border-t p-3">
          {problem && block.visible ? (
            <p translate="no" className="mb-3 flex items-start gap-1.5 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> {problem}
            </p>
          ) : null}
          <BlockEditor block={block} doc={doc} store={store} />
        </div>
      ) : null}
    </li>
  );
}

export function BlockList({ doc, store, selectedId, onSelect, problems }: {
  doc: PageDoc;
  store: DocStore;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  problems: Map<string, string>;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const label = (id: string | number) => {
    const b = doc.blocks.find((x) => x.id === id);
    return b ? `${t(BLOCK_INFO[b.type].label)} "${blockSummary(b)}"` : t("block");
  };
  const position = (id: string | number) => doc.blocks.findIndex((b) => b.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("Picked up {name}, position {position} of {total}.", { name: label(active.id), position: position(active.id), total: doc.blocks.length }),
    onDragOver: ({ active, over }) => (over ? t("{name} is over position {position} of {total}.", { name: label(active.id), position: position(over.id), total: doc.blocks.length }) : undefined),
    onDragEnd: ({ active, over }) => (over ? t("Dropped {name} at position {position} of {total}.", { name: label(active.id), position: position(over.id), total: doc.blocks.length }) : t("Dropped {name}.", { name: label(active.id) })),
    onDragCancel: ({ active }) => t("Reordering cancelled. {name} is back at position {position}.", { name: label(active.id), position: position(active.id) }),
  };

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const to = doc.blocks.findIndex((b) => b.id === e.over!.id);
    if (to >= 0) store.moveBlock(String(e.active.id), to);
  }

  const add = (type: BlockType) => {
    const block = starterBlock(createBlock(type));
    store.addBlock(block, selectedId && doc.blocks.some((b) => b.id === selectedId) ? selectedId : null);
    onSelect(block.id);
  };

  return (
    <section aria-labelledby="blocks-heading">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="blocks-heading" className="font-sans text-sm font-semibold">
          Blocks <span className="font-normal text-muted-foreground">({doc.blocks.length})</span>
        </h2>
        <AddBlockMenu onAdd={add}>
          <Button type="button" size="sm">
            <Plus /> Add block
          </Button>
        </AddBlockMenu>
      </div>
      {doc.blocks.length === 0 ? (
        <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No blocks yet. Add a link button to get started.
        </div>
      ) : (
        <DndContext
          id="blocks-dnd"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{
            announcements,
            screenReaderInstructions: { draggable: t("To reorder a block, press space or enter on its handle, move it with the up and down arrow keys, then press space or enter again to drop it. Press escape to cancel.") },
          }}
        >
          <SortableContext items={doc.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {doc.blocks.map((block, i) => (
                <Row
                  key={block.id}
                  block={block}
                  index={i}
                  count={doc.blocks.length}
                  doc={doc}
                  store={store}
                  open={selectedId === block.id}
                  onToggle={() => onSelect(selectedId === block.id ? null : block.id)}
                  problem={problems.get(block.id)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Drag a handle to reorder, or focus it and use space and the arrow keys. Click a block in the preview to edit it.</p>
    </section>
  );
}
