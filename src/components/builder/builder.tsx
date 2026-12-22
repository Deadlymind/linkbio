"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, CloudAlert, Download, FolderOpen, Loader2, Monitor, Palette, Redo2, Rows3, Settings2, Smartphone, Tablet, Undo2 } from "lucide-react";
import { useLocale } from "@/use-locale";
import { t } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Issue } from "@/lib/bio/checks";
import { linkProblems } from "@/lib/bio/render";
import { cn } from "@/lib/utils";
import { BlockList } from "./block-list";
import { DesignPanel } from "./design-panel";
import { ExportDialog } from "./export-dialog";
import { PagesDialog } from "./pages-dialog";
import { DEVICES, Preview } from "./preview";
import type { Device } from "./preview";
import { ProfileEditor } from "./profile-editor";
import { SettingsPanel } from "./settings-panel";
import { useDocStore } from "./use-doc";

type Panel = "content" | "design" | "settings";

const DEVICE_ICON = { phone: Smartphone, tablet: Tablet, desktop: Monitor } as const;

function isMac(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
}

export function Builder() {
  const lang = useLocale();
  const store = useDocStore();
  const { doc } = store;
  const [panel, setPanel] = useState<Panel>("content");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>("phone");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [exportOpen, setExportOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [replay, setReplay] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const { undo, redo } = store;

  // Undo and redo work everywhere in the builder, including inside text fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (key === "y" && !e.shiftKey) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const problems = useMemo(() => {
    const map = new Map<string, string>();
    if (doc) for (const p of linkProblems(doc)) if (!map.has(p.blockId)) map.set(p.blockId, p.message);
    return map;
  }, [doc, lang]);

  const selectFromPreview = useCallback((id: string) => {
    setPanel("content");
    setView("edit");
    if (id === "profile") {
      setSelectedId(null);
      scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
    } else setSelectedId(id);
  }, []);

  const jump = useCallback((issue: Issue) => {
    setExportOpen(false);
    setView("edit");
    setPanel(issue.where ?? "content");
    if (issue.blockId) setSelectedId(issue.blockId);
  }, []);

  if (!doc) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" /> Opening your page…
      </div>
    );
  }

  const mod = isMac() ? "⌘" : "Ctrl";
  // A block that no longer exists (deleted, or undone away) cannot stay selected.
  const selected = selectedId && doc.blocks.some((b) => b.id === selectedId) ? selectedId : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:h-[calc(100dvh-3.5rem-1px)] lg:flex-none">
      <h1 className="sr-only">LinkBio builder</h1>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b bg-background px-3 py-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setPagesOpen(true)}>
          <FolderOpen /> Pages
        </Button>
        <Input
          aria-label="Page name"
          value={doc.name}
          maxLength={80}
          onChange={(e) => store.update((d) => ({ ...d, name: e.target.value }), "doc-name")}
          onBlur={() => !doc.name.trim() && store.update((d) => ({ ...d, name: t("Untitled page") }))}
          className="h-7 w-36 min-w-0 flex-1 border-transparent bg-transparent px-2 text-sm font-medium shadow-none hover:border-input focus-visible:border-ring sm:w-56 sm:flex-none"
        />
        <div className="flex items-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Undo" disabled={!store.canUndo} onClick={undo}>
                <Undo2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Undo ({mod}+Z)</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Redo" disabled={!store.canRedo} onClick={redo}>
                <Redo2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Redo ({mod}+Shift+Z)</TooltipContent>
          </Tooltip>
        </div>
        <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex" role="status" aria-live="polite">
          {store.saveState === "saved" ? (
            <>
              <Check className="size-3.5 text-emerald-600" /> Saved in this browser
            </>
          ) : store.saveState === "saving" ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Saving…
            </>
          ) : (
            <span className="flex items-center gap-1 text-destructive">
              <CloudAlert className="size-3.5" /> Could not save. Export a JSON backup.
            </span>
          )}
        </span>
        <div className="ms-auto flex items-center gap-2">
          <ToggleGroup type="single" size="sm" variant="outline" spacing={0} value={device} onValueChange={(v) => v && setDevice(v as Device)} aria-label="Preview size" className="hidden md:flex">
            {(Object.keys(DEVICES) as Device[]).map((d) => {
              const Icon = DEVICE_ICON[d];
              return (
                <ToggleGroupItem key={d} value={d} aria-label={`${DEVICES[d].label} preview`} title={`${DEVICES[d].label} (${DEVICES[d].w} px)`}>
                  <Icon />
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
          <Button type="button" size="sm" onClick={() => setExportOpen(true)} className="bg-brand text-brand-foreground hover:bg-brand/90">
            <Download /> Export
          </Button>
        </div>
      </div>

      {/* Small screens switch between the editor and the preview. */}
      <div className="flex border-b lg:hidden" role="tablist" aria-label="Builder view">
        {(["edit", "preview"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn("flex-1 border-b-2 py-2 text-sm font-medium focus-visible:bg-muted focus-visible:outline-none", view === v ? "border-brand text-foreground" : "border-transparent text-muted-foreground")}
          >
            {v === "edit" ? "Edit" : "Preview"}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Editing panel */}
        <div className={cn("min-h-0 w-full flex-col border-e lg:flex lg:w-[26.5rem] lg:shrink-0", view === "edit" ? "flex" : "hidden")}>
          <Tabs value={panel} onValueChange={(v) => setPanel(v as Panel)} className="min-h-0 flex-1 gap-0">
            <div className="border-b px-3 py-2">
              <TabsList className="w-full">
                <TabsTrigger value="content">
                  <Rows3 /> Content
                </TabsTrigger>
                <TabsTrigger value="design">
                  <Palette /> Design
                </TabsTrigger>
                <TabsTrigger value="settings">
                  <Settings2 /> Settings
                </TabsTrigger>
              </TabsList>
            </div>
            <div ref={scroller} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-muted/30 p-3 max-lg:min-h-[60dvh]">
              <TabsContent value="content" className="mt-0 space-y-4">
                <ProfileEditor doc={doc} store={store} />
                <BlockList doc={doc} store={store} selectedId={selected} onSelect={setSelectedId} problems={problems} />
              </TabsContent>
              <TabsContent value="design" className="mt-0">
                <DesignPanel doc={doc} store={store} onReplay={() => setReplay((n) => n + 1)} />
              </TabsContent>
              <TabsContent value="settings" className="mt-0">
                <SettingsPanel doc={doc} store={store} />
              </TabsContent>
            </div>
          </Tabs>
        </div>

        {/* Preview */}
        <div className={cn("min-h-0 min-w-0 flex-1 flex-col lg:flex", view === "preview" ? "flex max-lg:h-[calc(100dvh-10.5rem)]" : "hidden")}>
          <Preview key={store.session} doc={doc} device={device} selectedId={selected} onSelect={selectFromPreview} replay={replay} />
          <div className="flex items-center justify-between gap-3 border-t bg-background px-3 py-1.5 text-xs text-muted-foreground">
            <span translate="no">
              {t(device === "phone" ? "Mobile phone" : DEVICES[device].label)} · <bdi dir="ltr">{DEVICES[device].w} × {DEVICES[device].h}</bdi>
            </span>
            <span className="hidden truncate sm:inline">This is the exported page itself. Links are switched off here; click a block to edit it.</span>
            <ToggleGroup type="single" size="sm" variant="outline" spacing={0} value={device} onValueChange={(v) => v && setDevice(v as Device)} aria-label="Preview size" className="md:hidden">
              {(Object.keys(DEVICES) as Device[]).map((d) => {
                const Icon = DEVICE_ICON[d];
                return (
                  <ToggleGroupItem key={d} value={d} aria-label={`${DEVICES[d].label} preview`}>
                    <Icon />
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
          </div>
        </div>
      </div>

      {exportOpen ? <ExportDialog doc={doc} store={store} open onOpenChange={setExportOpen} onJump={jump} /> : null}
      {pagesOpen ? <PagesDialog doc={doc} store={store} open onOpenChange={setPagesOpen} /> : null}
    </div>
  );
}
