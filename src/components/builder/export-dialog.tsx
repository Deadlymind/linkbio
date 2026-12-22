"use client";

import { plural, t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, CircleAlert, ClipboardCopy, Download, FileCode2, FolderArchive, Info, QrCode, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { reviewDoc } from "@/lib/bio/checks";
import type { Issue } from "@/lib/bio/checks";
import { contrast, fixContrast, luminance } from "@/lib/bio/color";
import { downloadBlob, exportSingle, exportZip, FontReadError, formatBytes, slugify } from "@/lib/bio/export";
import type { SingleExport, ZipExport } from "@/lib/bio/export";
import { makeQr, qrToPng } from "@/lib/bio/qr";
import type { QrOptions } from "@/lib/bio/qr";
import type { PageDoc } from "@/lib/bio/types";
import { checkUrl } from "@/lib/bio/url";
import { cn } from "@/lib/utils";
import { ColorField, Segmented, UrlField } from "./fields";
import type { DocStore } from "./use-doc";

const LEVEL_ICON = { error: AlertCircle, warning: CircleAlert, info: Info } as const;
const LEVEL_CLASS = { error: "text-destructive", warning: "text-amber-700 dark:text-amber-400", info: "text-muted-foreground" } as const;

function Review({ issues, onJump }: { issues: Issue[]; onJump: (issue: Issue) => void }) {
  if (!issues.length) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-500/10 p-3 text-sm">
        <Check className="size-4 text-emerald-700 dark:text-emerald-400" /> Everything checks out. The page is ready to publish.
      </p>
    );
  }
  const order = { error: 0, warning: 1, info: 2 } as const;
  const sorted = [...issues].sort((a, b) => order[a.level] - order[b.level]);
  return (
    <ul className="max-h-48 divide-y overflow-y-auto rounded-lg border text-sm" aria-label="Things to check before publishing">
      {sorted.map((issue, i) => {
        const Icon = LEVEL_ICON[issue.level];
        return (
          <li key={i} className="flex items-start gap-2 px-3 py-2">
            <Icon className={cn("mt-0.5 size-4 shrink-0", LEVEL_CLASS[issue.level])} aria-hidden="true" />
            <span className="min-w-0 flex-1" translate="no">
              <span className="sr-only">{t(issue.level)}: </span>
              {issue.message}
            </span>
            {issue.where ? (
              <Button type="button" variant="ghost" size="xs" onClick={() => onJump(issue)}>
                Show
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function DownloadTab({ doc, onJump }: { doc: PageDoc; onJump: (issue: Issue) => void }) {
  const lang = useLocale();
  const issues = useMemo(() => reviewDoc(doc), [doc, lang]);
  const [single, setSingle] = useState<{ doc: PageDoc; lang: string; result: SingleExport } | null>(null);
  const [zip, setZip] = useState<{ doc: PageDoc; lang: string; result: ZipExport } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([exportSingle(doc), exportZip(doc)])
      .then(([s, z]) => {
        if (cancelled) return;
        setSingle({ doc, lang, result: s });
        setZip({ doc, lang, result: z });
        setFailed(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setFailed(e instanceof FontReadError ? e.message : t("The export could not be created."));
      });
    return () => {
      cancelled = true;
    };
  }, [doc, lang]);

  const ready = single?.doc === doc && zip?.doc === doc && single.lang === lang && zip.lang === lang;
  const s = single?.result;
  const z = zip?.result;
  const errors = issues.filter((i) => i.level === "error").length;
  const scriptBytes = s ? new TextEncoder().encode(s.rendered.script).length : 0;

  async function copy() {
    if (!s) return;
    try {
      await navigator.clipboard.writeText(s.html);
      toast.success("HTML copied to the clipboard.");
    } catch {
      toast.error("Copying was blocked by the browser. Download the file instead.");
    }
  }

  return (
    <div className="space-y-4">
      <Review issues={issues} onJump={onJump} />
      {errors ? <p className="text-xs text-muted-foreground">You can still export. A link that fails its check is written as plain text, never as a link, so nothing unsafe reaches the page.</p> : null}
      {failed ? (
        <p className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          <AlertCircle className="size-4" /> {failed}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col rounded-xl border p-4">
          <div className="flex items-center gap-2 font-medium">
            <FolderArchive className="size-4 text-brand" /> ZIP folder
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">Best for hosting</span>
          </div>
          <p className="mt-1 flex-1 text-sm text-muted-foreground">
            <code className="text-xs">index.html</code> with your pictures and fonts beside it, plus a short README on hosting it. Works with share previews.
          </p>
          <p className="tabular mt-2 text-xs text-muted-foreground">{z && ready ? plural(z.files.length, "{count} file · {size} zipped", "{count} files · {size} zipped", { size: formatBytes(z.zip.length) }) : "Preparing…"}</p>
          <Button type="button" className="mt-3" disabled={!ready} onClick={() => z && downloadBlob(z.zip, "application/zip", z.fileName)}>
            <Download /> Download ZIP
          </Button>
        </div>
        <div className="flex flex-col rounded-xl border p-4">
          <div className="flex items-center gap-2 font-medium">
            <FileCode2 className="size-4 text-brand" /> Single HTML file
          </div>
          <p className="mt-1 flex-1 text-sm text-muted-foreground">Everything inside one file: styles, pictures and fonts. Paste it anywhere that accepts HTML.</p>
          <p className="tabular mt-2 text-xs text-muted-foreground">{s && ready ? `index.html · ${formatBytes(s.bytes)}` : "Preparing…"}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="h-auto min-h-9 flex-auto" disabled={!ready} onClick={() => s && downloadBlob(s.html, "text/html;charset=utf-8", "index.html")}>
              <Download /> Download
            </Button>
            <Button type="button" variant="outline" className="h-auto min-h-9 flex-auto" disabled={!ready} onClick={() => void copy()}>
              <ClipboardCopy /> Copy HTML
            </Button>
          </div>
        </div>
      </div>
      <ul className="grid gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
        <li className="flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-brand" /> No trackers, cookies or outside requests
        </li>
        <li className="flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-brand" /> {s && ready ? (scriptBytes ? t("{size} of inline JavaScript, optional", { size: formatBytes(scriptBytes) }) : "No JavaScript at all") : "Checking scripts…"}
        </li>
        <li className="flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-brand" /> A strict Content-Security-Policy is built in
        </li>
        <li className="flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-brand" /> All text is escaped; only safe link types are kept
        </li>
      </ul>
      {z && ready ? (
        <details className="rounded-lg border text-xs">
          <summary className="cursor-pointer px-3 py-2 font-medium">Files in the ZIP</summary>
          <ul className="tabular max-h-40 overflow-y-auto border-t px-3 py-2 font-mono">
            {z.files.map((f) => (
              <li key={f.path} className="flex justify-between gap-4">
                <span className="truncate" dir="ltr" translate="no">{f.path}</span>
                <span className="shrink-0 text-muted-foreground">{formatBytes(f.bytes)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function QrTab({ doc, store }: { doc: PageDoc; store: DocStore }) {
  useLocale();
  const [fg, setFg] = useState("#111111");
  const [bg, setBg] = useState("#ffffff");
  const [dots, setDots] = useState<QrOptions["dots"]>("square");
  const [level, setLevel] = useState<QrOptions["level"]>("M");
  const check = doc.settings.url.trim() ? checkUrl(doc.settings.url, { webOnly: true }) : null;
  const href = check?.ok ? check.href : "";
  const qr = useMemo(() => (href ? makeQr(href, { fg, bg, dots, level }) : null), [href, fg, bg, dots, level]);
  const ratio = contrast(fg, bg);
  const inverted = luminance(fg) > luminance(bg);
  const name = slugify(doc.name, "page");

  async function png() {
    if (!qr) return;
    try {
      downloadBlob(await qrToPng(qr.svg, (qr.modules + 8) * Math.max(8, Math.round(1024 / (qr.modules + 8)))), "image/png", `${name}-qr.png`);
    } catch {
      toast.error("The PNG could not be created. Try the SVG instead.");
    }
  }

  return (
    <div className="grid gap-5 sm:grid-cols-[14rem_1fr]">
      <div>
        <div className="bg-checker grid aspect-square w-full place-items-center overflow-hidden rounded-xl border p-2">
          {qr ? (
            <div role="img" translate="no" aria-label={t("QR code for {href}", { href })} className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr.svg }} />
          ) : (
            <div className="p-4 text-center text-xs text-muted-foreground">
              <QrCode className="mx-auto mb-2 size-8" aria-hidden="true" />
              {href ? "This address is too long for a QR code." : "Enter the page address to create its QR code."}
            </div>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <Button type="button" size="sm" className="flex-1" disabled={!qr} onClick={() => void png()}>
            <Download /> PNG
          </Button>
          <Button type="button" size="sm" variant="outline" className="flex-1" disabled={!qr} onClick={() => qr && downloadBlob(qr.svg, "image/svg+xml", `${name}-qr.svg`)}>
            <Download /> SVG
          </Button>
        </div>
      </div>
      <div className="space-y-4">
        <UrlField
          label="Page address"
          webOnly
          optional
          value={doc.settings.url}
          placeholder="https://yourname.example.com"
          onChange={(url) => store.setSettings({ url }, "url")}
          hint="The address people will reach after you upload the page. It is saved with the page settings."
        />
        <div className="grid grid-cols-2 gap-3">
          <ColorField label="Code colour" value={fg} onChange={setFg} />
          <ColorField label="Background" value={bg} onChange={setBg} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="xs" onClick={() => (setFg("#111111"), setBg("#ffffff"))}>
            Black on white
          </Button>
          <Button type="button" variant="outline" size="xs" onClick={() => (setFg(fixContrast(doc.theme.colors.accent, "#ffffff", 5)), setBg("#ffffff"))}>
            Theme colour
          </Button>
        </div>
        {ratio < 4 || inverted ? (
          <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400" role="status">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
            {inverted ? "Light codes on dark backgrounds fail in many scanner apps. Use a dark code on a light background." : "These colours are too close. Scanners need strong contrast."}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <Segmented
            label="Dots"
            value={dots}
            onChange={setDots}
            options={[
              { value: "square", label: "Square" },
              { value: "round", label: "Round" },
            ]}
          />
          <Segmented
            label="Error correction"
            value={level}
            onChange={setLevel}
            options={[
              { value: "L", label: "L", title: "Low: smallest code" },
              { value: "M", label: "M", title: "Medium" },
              { value: "Q", label: "Q", title: "High" },
              { value: "H", label: "H", title: "Highest: survives damage and stickers" },
            ]}
          />
        </div>
        <p className="text-xs text-muted-foreground">The code is drawn in your browser and holds only the address. Test it with your phone before printing.</p>
      </div>
    </div>
  );
}

export function ExportDialog({ doc, store, open, onOpenChange, onJump }: {
  doc: PageDoc;
  store: DocStore;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onJump: (issue: Issue) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Export your page</DialogTitle>
          <DialogDescription>Files are created on this device. Upload them to any static host and the page is live.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="download">
          <TabsList className="w-full">
            <TabsTrigger value="download">
              <Download /> Download
            </TabsTrigger>
            <TabsTrigger value="qr">
              <QrCode /> QR code
            </TabsTrigger>
          </TabsList>
          <TabsContent value="download" className="pt-3">
            <DownloadTab doc={doc} onJump={onJump} />
          </TabsContent>
          <TabsContent value="qr" className="pt-3">
            <QrTab doc={doc} store={store} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
