/** Files that come into the workspace, and the backup that goes out of it. */
import { locale } from "@/i18n";
import { fileName, save } from "@/kit";
import { textFrom } from "@/lib/bio/links";
import { DocError, normalizeDoc } from "@/lib/bio/normalize";
import { pruned } from "@/lib/bio/storage";
import type { PageDoc } from "@/lib/bio/types";

const LARGEST_PAGE = 40 * 1024 * 1024;
const LARGEST_LIST = 2 * 1024 * 1024;

/** A page from a backup file. It arrives as a page of its own, next to what is there. */
export async function readBackup(file: File): Promise<PageDoc> {
  if (file.size > LARGEST_PAGE) throw new DocError("This file is too large to be a LinkBio page.");
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new DocError("This file is not valid JSON.");
  }
  return normalizeDoc(data, { newId: true });
}

export function saveBackup(doc: PageDoc): void {
  save(new Blob([JSON.stringify({ app: "linkbio", ...pruned(doc) }, null, 2)], { type: "application/json" }), fileName(doc.name, "linkbio.json", "page"));
}

export async function readList(file: File): Promise<string> {
  if (file.size > LARGEST_LIST) throw new Error("This file is too large to be a list of links.");
  return textFrom(new Uint8Array(await file.arrayBuffer()), locale());
}
