"use client";
import { CircleCheck, CircleX, Copy, Download, FileArchive, Image as ImageIcon, Info, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CareLabel, makeFile, type Made } from "@/components/page/care-label";
import { plural, t } from "@/i18n";
import { copy, fileName, picture, readableSize, save, SendMenu, toast } from "@/kit";
import { CARD_HEIGHT, CARD_WIDTH, shareCard } from "@/lib/bio/card";
import { type Issue, reviewDoc } from "@/lib/bio/checks";
import { contrast, fixContrast, luminance } from "@/lib/bio/color";
import { uid } from "@/lib/bio/defaults";
import { addAsset } from "@/lib/bio/edit";
import { exportZip, reasonOf, type ZipExport } from "@/lib/bio/export";
import { makeQr, type QrOptions, qrToPng } from "@/lib/bio/qr";
import type { PageDoc } from "@/lib/bio/types";
import { prettyUrl, safeUrl } from "@/lib/bio/url";
import { useOnce } from "@/lib/hooks";
import { useLocale } from "@/use-locale";
import { Choice, ColourField, LinkField } from "./fields";
import { saveBackup } from "./files";
import type { Desk } from "./store";
import { Tabs, tabId } from "./tabs";
import { Window } from "./window";

export type ExportTab = "page" | "qr" | "card";
type Show = (issue: Pick<Issue, "where" | "blockId">) => void;

const sorry = (error: unknown) => toast.error(t("The export could not be created."), { description: reasonOf(error) });

const ICONS = { error: CircleX, warning: TriangleAlert, info: Info };

function Issues({ list, onShow }: { list: readonly Issue[]; onShow: Show }) {
  return (
    <ul className="issues">
      {list.map((issue, index) => {
        const Icon = ICONS[issue.level];
        return (
          <li key={`${index} ${issue.message}`} data-level={issue.level}>
            <Icon size={20} aria-hidden="true" />
            <span data-user-content="">{issue.message}</span>
            <button type="button" className="text-button" onClick={() => onShow(issue)}>
              Show
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function PageFile({ doc, onShow }: { doc: PageDoc; onShow: Show }) {
  const [made, setMade] = useState<Made | null>(null);
  const [zip, setZip] = useState<(ZipExport & { of: PageDoc }) | null>(null);
  const [failed, setFailed] = useState("");
  const { busy, once } = useOnce(sorry);
  const issues = useMemo(() => reviewDoc(doc), [doc]);
  const serious = issues.filter((one) => one.level !== "info");
  const notes = issues.filter((one) => one.level === "info");

  useEffect(() => {
    let active = true;
    Promise.all([makeFile(doc), exportZip(doc)]).then(
      ([file, folder]) => {
        if (!active) return;
        setMade(file);
        setZip({ ...folder, of: doc });
        setFailed("");
      },
      (error) => {
        if (!active) return;
        setMade(null);
        setZip(null);
        setFailed(reasonOf(error));
      },
    );
    return () => {
      active = false;
    };
  }, [doc]);

  /** Whatever is pressed gets the page as it is now, also when the file is not ready yet. */
  const file = async () => (made?.of === doc ? made : makeFile(doc));

  return (
    <div className="export-page">
      <div className="export-do">
        {serious.length ? (
          <>
            <Issues list={serious} onShow={onShow} />
            <p className="note">You can still export. A link that fails its check is written as plain text, never as a link, so nothing unsafe reaches the page.</p>
          </>
        ) : (
          <p className="export-good">
            <CircleCheck size={24} aria-hidden="true" />
            <span>Every link has a valid address, every text has enough contrast, and every picture has a description.</span>
          </p>
        )}
        <div className="export-main">
          <button type="button" className="btn btn-main" aria-disabled={busy} onClick={() => void once(async () => save(new Blob([(await file()).html], { type: "text/html" }), "index.html"))}>
            <Download size={22} aria-hidden="true" />
            Download index.html
          </button>
          <button type="button" className="btn btn-line" aria-disabled={busy} onClick={() => void once(async () => copy((await file()).html, t("HTML copied to the clipboard.")))}>
            <Copy size={20} aria-hidden="true" />
            Copy HTML
          </button>
        </div>
        <p className="note">Everything is inside this one file: styles, pictures, stickers and fonts. Upload it to any web space and the page is live.</p>
        <div className="export-more">
          <div>
            <h3>As a folder</h3>
            <p className="note">The page with its pictures and fonts next to it, the licences and a short guide to hosting. Take this one if the page has a social preview image.</p>
            <button type="button" className="btn btn-line" aria-disabled={busy} onClick={() => void once(async () => save(new Blob([(zip?.of === doc ? zip : await exportZip(doc)).zip as BlobPart], { type: "application/zip" }), fileName(doc.name, "zip", "page")))}>
              <FileArchive size={20} aria-hidden="true" />
              Download ZIP
            </button>
            {zip ? (
              <details className="more is-small">
                <summary>{plural(zip.files.length, "{count} file, {size}", "{count} files, {size}", { size: readableSize(zip.zip.length) })}</summary>
                <ul className="zip-files" translate="no" dir="ltr">
                  {zip.files.map((one) => (
                    <li key={one.path}>
                      <span>{one.path}</span>
                      <span>{readableSize(one.bytes)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
          <div>
            <h3>To go on later</h3>
            <p className="note">A backup that opens here again, in this browser or in another one. It is not for visitors.</p>
            <button type="button" className="btn btn-line" aria-disabled={busy} onClick={() => void once(() => saveBackup(doc))}>
              <Download size={20} aria-hidden="true" />
              Download a backup
            </button>
          </div>
        </div>
        {notes.length ? (
          <details className="more is-small">
            <summary>{plural(notes.length, "{count} thing that is good to know", "{count} things that are good to know")}</summary>
            <Issues list={notes} onShow={onShow} />
          </details>
        ) : null}
      </div>
      <CareLabel made={made} failed={failed} className="is-loose" />
    </div>
  );
}

const LEVELS: readonly { value: QrOptions["level"]; name: string }[] = [
  { value: "L", name: "Low: smallest code" },
  { value: "M", name: "Medium" },
  { value: "Q", name: "High" },
  { value: "H", name: "Highest: survives damage and stickers" },
];

function QrCode({ desk }: { desk: Desk }) {
  const { doc, set } = desk;
  const { url } = doc.settings;
  const { accent } = doc.theme.colors;
  const [look, setLook] = useState<QrOptions>({ fg: "#111111", bg: "#ffffff", dots: "square", level: "M" });
  const change = (more: Partial<QrOptions>) => setLook((now) => ({ ...now, ...more }));
  const href = safeUrl(url, { webOnly: true });
  const code = useMemo(() => (href ? makeQr(href, look) : null), [href, look]);
  const ratio = contrast(look.fg, look.bg);
  const inverted = luminance(look.fg) > luminance(look.bg);
  const png = () => {
    if (!code) throw new Error("no code");
    const side = code.modules + 8;
    return qrToPng(code.svg, side * Math.max(8, Math.round(1024 / side)));
  };
  const { busy, once } = useOnce(() => toast.error(t("The PNG could not be created. Try the SVG instead.")));
  return (
    <div className="export-qr">
      <div className="qr-code">
        {code ? (
          <>
            <div role="img" aria-label={t("QR code for {href}", { href: prettyUrl(href) || href })} className="qr-in" dangerouslySetInnerHTML={{ __html: code.svg }} />
            <p dir="ltr" translate="no" data-user-content="">
              {prettyUrl(href) || href}
            </p>
          </>
        ) : (
          <p className="note">{href ? "This address is too long for a QR code." : "Enter the page address to create its QR code."}</p>
        )}
        {code && code.level !== look.level ? <p className="note note-bad">This address is long. The code only fits with a lower error correction than you chose, so test it before you print it.</p> : null}
      </div>
      <div className="fields">
        <LinkField label="Page address" web value={url} hint="The address people will reach after you upload the page. It is saved with the page settings." onChange={(next) => set((now) => ({ ...now, settings: { ...now.settings, url: next } }), "settings url")} />
        <div className="qr-looks">
          <button type="button" className="btn btn-line" onClick={() => change({ fg: "#111111", bg: "#ffffff" })}>
            Black on white
          </button>
          <button type="button" className="btn btn-line" onClick={() => change({ fg: fixContrast(accent, "#ffffff", 5), bg: "#ffffff" })}>
            Colour of the page
          </button>
        </div>
        <div className="pair">
          <ColourField label="Code colour" value={look.fg} onChange={(fg) => change({ fg })} />
          <ColourField label="Background" value={look.bg} onChange={(bg) => change({ bg })} />
        </div>
        {ratio < 4 ? <p className="note note-bad">These colours are too close. Scanners need strong contrast.</p> : inverted ? <p className="note note-bad">Light codes on dark backgrounds fail in many scanner apps. Use a dark code on a light background.</p> : null}
        <Choice
          label="Dots"
          value={look.dots}
          onChange={(dots) => change({ dots })}
          options={[
            { value: "square", name: "Square" },
            { value: "round", name: "Round" },
          ]}
        />
        <Choice label="Error correction" className="is-list" value={look.level} onChange={(level) => change({ level })} options={LEVELS} />
        <p className="note">The code is drawn in your browser and holds only the address. Test it with your phone before printing.</p>
        <div className="export-main">
          <button type="button" className="btn btn-main" disabled={!code} aria-disabled={busy} onClick={() => void once(async () => save(await png(), fileName(`${doc.name}-qr`, "png")))}>
            <Download size={22} aria-hidden="true" />
            Download PNG
          </button>
          <button type="button" className="btn btn-line" disabled={!code} aria-disabled={busy} onClick={() => void once(() => code && save(new Blob([code.svg], { type: "image/svg+xml" }), fileName(`${doc.name}-qr`, "svg")))}>
            Download SVG
          </button>
          <button type="button" className="btn btn-line" disabled={!code} onClick={() => void copy(png(), t("The code is on the clipboard."))}>
            <Copy size={20} aria-hidden="true" />
            Copy
          </button>
          {code ? <SendMenu className="btn btn-line" iconSize={20} like={{ name: "qr.png", type: "image/png" }} make={async () => [new File([await png()], fileName(`${doc.name}-qr`, "png"), { type: "image/png" })]} /> : null}
        </div>
      </div>
    </div>
  );
}

function ShareCard({ desk }: { desk: Desk }) {
  const { doc, set } = desk;
  const [card, setCard] = useState<{ canvas: HTMLCanvasElement; jpeg: string } | null>(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let active = true;
    shareCard(doc).then(
      (canvas) => {
        if (!active) return;
        setCard({ canvas, jpeg: canvas.toDataURL("image/jpeg", 0.9) });
        setFailed("");
      },
      (error) => {
        if (!active) return;
        setCard(null);
        setFailed(reasonOf(error));
      },
    );
    return () => {
      active = false;
    };
  }, [doc]);
  const { busy, once } = useOnce(sorry);
  const used = Boolean(card && doc.settings.socialImageId && doc.assets[doc.settings.socialImageId]?.dataUrl === card.jpeg);
  const png = async () => {
    if (!card) throw new Error("no card");
    return picture(card.canvas, "image/png");
  };
  const use = () => {
    if (!card) return;
    const asset = { id: uid("a"), mime: "image/jpeg" as const, dataUrl: card.jpeg, width: CARD_WIDTH, height: CARD_HEIGHT, name: "share-card.jpg" };
    set((now) => ({ ...addAsset(now, asset), settings: { ...now.settings, socialImageId: asset.id } }));
    toast.success(t("The card is the social preview image now."), { description: t("It is written into the ZIP, and needs the page address to work.") });
  };
  return (
    <div className="export-card">
      <div className="card-in" style={{ aspectRatio: `${CARD_WIDTH} / ${CARD_HEIGHT}` }}>
        {card ? (
          // eslint-disable-next-line @next/next/no-img-element -- drawn on this device a moment ago
          <img src={card.jpeg} width={CARD_WIDTH} height={CARD_HEIGHT} alt={t("Share card with the name, the first lines and the stickers of the page")} />
        ) : (
          <p className="note">
            <span>{failed ? "The card could not be drawn." : "Drawing the card…"}</span> <span data-user-content="">{failed}</span>
          </p>
        )}
      </div>
      <p className="note">1200 × 630 pixels, the size that messengers and networks show with a link. It wears what your page wears.</p>
      <div className="export-main">
        <button type="button" className="btn btn-main" disabled={!card} aria-disabled={busy} onClick={() => void once(async () => save(await png(), fileName(`${doc.name}-card`, "png")))}>
          <Download size={22} aria-hidden="true" />
          Download PNG
        </button>
        <button type="button" className="btn btn-line" disabled={!card} onClick={() => void copy(png(), t("The card is on the clipboard."))}>
          <Copy size={20} aria-hidden="true" />
          Copy
        </button>
        <button type="button" className="btn btn-line" disabled={!card || used} onClick={use}>
          <ImageIcon size={20} aria-hidden="true" />
          {used ? "It is the social preview image" : "Use as social preview image"}
        </button>
        {card ? <SendMenu className="btn btn-line" iconSize={20} like={{ name: "card.png", type: "image/png" }} make={async () => [new File([await png()], fileName(`${doc.name}-card`, "png"), { type: "image/png" })]} /> : null}
      </div>
    </div>
  );
}

export function ExportWindow({ desk, start, onShow, onClose }: { desk: Desk; start: ExportTab; onShow: Show; onClose: () => void }) {
  useLocale();
  const [tab, setTab] = useState<ExportTab>(start);
  const panel = "export-panel";
  return (
    <Window title={t("Take your page with you")} onClose={onClose} className="window-export">
      <Tabs
        label={t("What to take with you")}
        panel={panel}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "page", name: t("The page") },
          { value: "qr", name: t("QR code") },
          { value: "card", name: t("Share card") },
        ]}
      />
      <div role="tabpanel" id={panel} aria-labelledby={tabId(panel, tab)} className="export-panel">
        {tab === "page" ? <PageFile doc={desk.doc} onShow={onShow} /> : tab === "qr" ? <QrCode desk={desk} /> : <ShareCard desk={desk} />}
      </div>
    </Window>
  );
}
