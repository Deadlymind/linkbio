"use client";

import { locale, plural, t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useEffect, useRef, useState } from "react";
import { Copy, FileDown, FilePlus2, FileUp, FolderOpen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createDoc, uid } from "@/lib/bio/defaults";
import { EXAMPLES } from "@/lib/bio/examples";
import { downloadBlob, slugify } from "@/lib/bio/export";
import { DocError, normalizeDoc } from "@/lib/bio/normalize";
import { deleteDoc, listDocs, loadDoc, pruned, saveDoc } from "@/lib/bio/storage";
import type { DocMeta, PageDoc } from "@/lib/bio/types";
import { cn } from "@/lib/utils";
import { ThemeSwatch } from "./design-panel";
import type { DocStore } from "./use-doc";

const MAX_IMPORT = 40 * 1024 * 1024;

function timeAgo(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return t("just now");
  if (locale() !== "en" && s < 86400) {
    const minutes = s < 3600;
    return new Intl.RelativeTimeFormat(locale(), { style: "short" }).format(-Math.floor(s / (minutes ? 60 : 3600)), minutes ? "minute" : "hour");
  }
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(ms).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
}

export function exportJson(doc: PageDoc): void {
  const clean = pruned(doc);
  downloadBlob(JSON.stringify({ app: "linkbio", ...clean }, null, 2), "application/json", `${slugify(doc.name)}.linkbio.json`);
}

export function PagesDialog({ doc, store, open, onOpenChange }: { doc: PageDoc; store: DocStore; open: boolean; onOpenChange: (open: boolean) => void }) {
  useLocale();
  const [pages, setPages] = useState<DocMeta[] | null>(null);
  const [removing, setRemoving] = useState<DocMeta | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const flush = store.flush;

  const [reload, setReload] = useState(0);
  const refresh = () => setReload((n) => n + 1);

  // Read the list of saved pages when the dialog opens and after every change to it.
  useEffect(() => {
    let cancelled = false;
    flush()
      .then(listDocs)
      .then((list) => {
        if (!cancelled) setPages(list);
      })
      .catch(() => {
        if (cancelled) return;
        setPages([]);
        toast.error("Saved pages could not be read from this browser's storage.");
      });
    return () => {
      cancelled = true;
    };
  }, [flush, reload]);

  const openDoc = (next: PageDoc) => {
    store.open(next);
    onOpenChange(false);
  };

  async function openSaved(id: string) {
    if (id === doc.id) return onOpenChange(false);
    const loaded = await loadDoc(id);
    if (!loaded) return toast.error("This page could not be opened.");
    openDoc(loaded);
  }

  async function duplicate(id: string) {
    const source = id === doc.id ? doc : await loadDoc(id);
    if (!source) return toast.error("This page could not be copied.");
    const now = Date.now();
    const copy: PageDoc = { ...source, id: uid("p"), name: t("{name} (copy)", { name: source.name }).slice(0, 80), createdAt: now, updatedAt: now };
    await saveDoc(copy);
    toast.success(t('Copied as "{name}".', { name: copy.name }));
    refresh();
  }

  async function remove(meta: DocMeta) {
    setRemoving(null);
    await deleteDoc(meta.id);
    if (meta.id === doc.id) {
      const rest = (await listDocs()).filter((p) => p.id !== meta.id);
      const next = rest.length ? await loadDoc(rest[0].id) : null;
      store.open(next ?? createDoc());
    }
    toast.success(t('Deleted "{name}".', { name: meta.name }));
    refresh();
  }

  async function importFile(f: File | undefined) {
    if (!f) return;
    try {
      if (f.size > MAX_IMPORT) throw new DocError("This file is too large to be a LinkBio page.");
      let data: unknown;
      try {
        data = JSON.parse(await f.text());
      } catch {
        throw new DocError("This file is not valid JSON.");
      }
      const imported = normalizeDoc(data, { newId: true });
      imported.updatedAt = Date.now();
      openDoc(imported);
      toast.success(t('Imported "{name}".', { name: imported.name }));
    } catch (e) {
      toast.error(e instanceof DocError ? e.message : "This file could not be imported.");
    } finally {
      if (file.current) file.current.value = "";
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Your pages</DialogTitle>
          <DialogDescription>Pages are saved in this browser only. Export a JSON backup to move one to another device.</DialogDescription>
        </DialogHeader>

        <section aria-labelledby="saved-heading">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 id="saved-heading" className="font-sans text-sm font-semibold">
              Saved in this browser
            </h3>
            <div className="flex gap-2">
              <input ref={file} type="file" accept="application/json,.json" className="sr-only" aria-label="Import a LinkBio JSON file" onChange={(e) => void importFile(e.target.files?.[0])} />
              <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()}>
                <FileUp /> Import JSON
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => exportJson(doc)}>
                <FileDown /> Export JSON
              </Button>
            </div>
          </div>
          <ul className="divide-y rounded-xl border">
            {pages === null ? (
              <li className="p-4 text-sm text-muted-foreground">Loading…</li>
            ) : pages.length === 0 ? (
              <li className="p-4 text-sm text-muted-foreground">Nothing saved yet.</li>
            ) : (
              pages.map((page) => {
                const p = page.id === doc.id ? { ...page, name: doc.name, blocks: doc.blocks.length } : page;
                return (
                  <li key={p.id} className={cn("flex items-center gap-3 p-2.5", p.id === doc.id && "bg-brand-soft/50")}>
                    <span className="size-3 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: p.accent }} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium">
                        <span className="max-w-full min-w-0 truncate" dir="auto" translate="no">{p.name}</span>
                        {p.id === doc.id ? <span className="shrink-0 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-medium text-brand-foreground">Open</span> : null}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {plural(p.blocks, "{count} block", "{count} blocks")} {t("· edited")} {timeAgo(p.updatedAt)}
                      </p>
                    </div>
                    {p.id !== doc.id ? (
                      <Button type="button" variant="outline" size="sm" onClick={() => void openSaved(p.id)}>
                        <FolderOpen /> Open
                      </Button>
                    ) : null}
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={t("Duplicate {name}", { name: p.name })} title="Duplicate" onClick={() => void duplicate(p.id)}>
                      <Copy />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={t("Delete {name}", { name: p.name })} title="Delete" onClick={() => setRemoving(p)}>
                      <Trash2 />
                    </Button>
                  </li>
                );
              })
            )}
          </ul>
        </section>

        <section aria-labelledby="new-heading">
          <h3 id="new-heading" className="mb-2 font-sans text-sm font-semibold">
            Start a new page
          </h3>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <li>
              <button
                type="button"
                onClick={() => openDoc(createDoc())}
                className="flex h-full w-full flex-col items-start gap-2 rounded-xl border border-dashed p-3 text-start hover:border-brand/60 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="grid size-10 place-items-center rounded-lg bg-muted">
                  <FilePlus2 className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium">Blank page</span>
                  <span className="block text-xs text-muted-foreground">Two links and a row of icons</span>
                </span>
              </button>
            </li>
            {EXAMPLES.map((ex) => (
              <li key={ex.id}>
                <ExampleCard
                  name={ex.name}
                  kind={ex.kind}
                  build={ex.build}
                  onPick={() => {
                    const built = ex.build();
                    const now = Date.now();
                    openDoc({ ...built, id: uid("p"), createdAt: now, updatedAt: now });
                  }}
                />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">The examples are fictional: made-up names, placeholder links and artwork drawn for LinkBio.</p>
        </section>

        <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle translate="no">{t('Delete "{name}"?', { name: removing?.name ?? "" })}</AlertDialogTitle>
              <AlertDialogDescription>The page and its images are removed from this browser. This cannot be undone, so export a JSON backup first if you might want it back.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => removing && void remove(removing)}>
                Delete page
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

function ExampleCard({ name, kind, build, onPick }: { name: string; kind: string; build: () => PageDoc; onPick: () => void }) {
  const [theme] = useState(() => build().theme);
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex h-full w-full flex-col items-start gap-2 rounded-xl border p-3 text-start hover:border-brand/60 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <ThemeSwatch theme={theme} className="aspect-auto h-10 w-10 gap-0.5 rounded-lg px-1.5 [&>span:nth-child(-n+2)]:hidden" />
      <span>
        <span className="block text-sm font-medium">{name}</span>
        <span className="block text-xs text-muted-foreground">{kind}</span>
      </span>
    </button>
  );
}
